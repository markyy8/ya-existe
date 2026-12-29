import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, test } from 'vitest';
import { escapeMarkdown, extractIdea, formatComment, MARKER, safeUrl, shouldProcessEvent } from '../github-action/format.mjs';
import { run } from '../github-action/index.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const tempDirs = [];

function writeEvent(payload) {
  const dir = mkdtempSync(join(tmpdir(), 'ya-existe-action-'));
  tempDirs.push(dir);
  const file = join(dir, 'event.json');
  writeFileSync(file, JSON.stringify(payload), 'utf8');
  return file;
}

afterEach(() => {
  while (tempDirs.length) rmSync(tempDirs.pop(), { recursive: true, force: true });
});

describe('GitHub Action metadata and workflow', () => {
  test('uses node24 entrypoint and minimal workflow permissions without shell interpolation', () => {
    const action = readFileSync(resolve(ROOT, 'integrations/github-action/action.yml'), 'utf8');
    const workflow = readFileSync(resolve(ROOT, 'integrations/github-action/example-workflow.yml'), 'utf8');
    expect(action).toContain("using: 'node24'");
    expect(action).toContain("main: 'index.mjs'");
    expect(workflow).toContain('issues: write');
    expect(workflow).not.toContain('run:');
    expect(workflow).not.toContain('github.event.issue.title');
    expect(workflow).not.toContain('github.event.issue.body');
  });
});

describe('GitHub Action event filtering and formatting', () => {
  test('filters events by target label and ignores pull requests', () => {
    expect(shouldProcessEvent({ action: 'opened', issue: { labels: [{ name: 'Idea' }] } }, 'idea')).toBe(true);
    expect(shouldProcessEvent({ action: 'opened', issue: { labels: [{ name: 'bug' }] } }, 'idea')).toBe(false);
    expect(shouldProcessEvent({ action: 'labeled', label: { name: 'idea' }, issue: { labels: [{ name: 'idea' }] } }, 'idea')).toBe(true);
    expect(shouldProcessEvent({ action: 'labeled', label: { name: 'help' }, issue: { labels: [{ name: 'idea' }] } }, 'idea')).toBe(false);
    expect(shouldProcessEvent({ action: 'opened', issue: { pull_request: {}, labels: [{ name: 'idea' }] } }, 'idea')).toBe(false);
  });

  test('extractIdea strips prefixes, enforces length bounds and truncates on word boundaries', () => {
    expect(extractIdea({ title: '[Idea] App para dividir gastos' })).toBe('App para dividir gastos');
    expect(extractIdea({ title: 'Idea:   reservar   billetes' })).toBe('reservar billetes');
    expect(extractIdea({ title: 'ab' })).toBeNull();
    const longTitle = 'una idea muy larga '.repeat(15);
    const extracted = extractIdea({ title: longTitle });
    expect(extracted.length).toBeLessThanOrEqual(200);
    expect(extracted.endsWith(' ')).toBe(false);
  });

  test('escapes untrusted Markdown, neutralizes @mentions and rejects unsafe URLs', () => {
    expect(escapeMarkdown('(@user) @org/team')).toBe('\\(`@user`\\) `@org/team`');
    const escaped = escapeMarkdown('Hola @admin_1 [clic](https://evil.test) <script> `cmd`');
    expect(escaped).toContain('`@admin_1`');
    expect(escaped).not.toContain('[clic](');
    expect(escaped).not.toContain('<script>');
    expect(safeUrl('https://github.com/a/b_(c)')).toBe('https://github.com/a/b_%28c%29');
    expect(safeUrl('javascript:alert(1)')).toBeNull();
    expect(safeUrl('data:text/html,hi')).toBeNull();
  });

  test('formatComment includes marker, evidence, and respects maxResults', () => {
    const md = formatComment(
      {
        idea: 'dividir gastos entre amigos',
        matches: [
          {
            name: 'spliit-app/spliit',
            url: 'https://github.com/spliit-app/spliit',
            description: 'Alternative to Splitwise by @someone',
            kind: 'repo',
            close: true,
            stars: 3164,
            lastActivity: '2026-12-01T00:00:00Z',
            license: 'MIT',
          },
          {
            name: 'splitwise-mcp',
            url: 'https://www.npmjs.com/package/splitwise-mcp',
            description: 'MCP server',
            kind: 'mcp',
            close: false,
            weeklyDownloads: 1700,
          },
        ],
        incomplete: ['pypi'],
      },
      'https://yaexiste.markyy.dev',
      1,
    );
    expect(md).toContain(MARKER);
    expect(md).toContain('spliit\\-app/spliit');
    expect(md).toContain('`@someone`');
    expect(md).toContain('1 resultado');
    expect(md).toContain('pypi');
    expect(md).toContain('https://yaexiste.markyy.dev/?idea=dividir%20gastos%20entre%20amigos');
  });
});

describe('GitHub Action end-to-end run (offline)', () => {
  test('posts a comment and treats shell-like issue text purely as data', async () => {
    const eventPath = writeEvent({
      action: 'opened',
      issue: {
        number: 42,
        title: 'App $(rm -rf /) ; echo pwned para dividir gastos',
        labels: [{ name: 'idea' }],
      },
    });

    const calls = [];
    const mockFetch = async (url, init = {}) => {
      calls.push({ url, method: init.method || 'GET', body: init.body });
      if (url.includes('/issues/42/comments?')) {
        return new Response(JSON.stringify([]), { status: 200 });
      }
      if (url.includes('/api/idea?q=')) {
        return new Response(
          JSON.stringify({
            idea: 'App $(rm -rf /) ; echo pwned para dividir gastos',
            matches: [
              {
                name: 'HorusGoul/trizum',
                url: 'https://github.com/HorusGoul/trizum',
                description: 'Dividir gastos',
                kind: 'repo',
                close: true,
                stars: 11,
                license: 'MIT',
              },
            ],
            incomplete: [],
          }),
          { status: 200 },
        );
      }
      if (url.endsWith('/issues/42/comments') && init.method === 'POST') {
        return new Response(JSON.stringify({ id: 1 }), { status: 201 });
      }
      return new Response('unexpected', { status: 500 });
    };

    const result = await run(
      {
        GITHUB_EVENT_PATH: eventPath,
        GITHUB_REPOSITORY: 'markyy8/ya-existe',
        'INPUT_GITHUB-TOKEN': 'ghs_test',
        INPUT_LABEL: 'idea',
        'INPUT_API-URL': 'https://yaexiste.markyy.dev',
      },
      mockFetch,
    );

    expect(result).toEqual({ status: 'commented', issueNumber: 42, matches: 1 });
    expect(calls).toHaveLength(3);
    expect(calls[1].url).toContain(encodeURIComponent('App $(rm -rf /) ; echo pwned para dividir gastos'));
    const posted = JSON.parse(calls[2].body);
    expect(posted.body).toContain(MARKER);
    expect(posted.body).toContain('HorusGoul/trizum');
  });

  test('skips API call when the issue already has a ¿Ya existe? comment', async () => {
    const eventPath = writeEvent({
      action: 'labeled',
      label: { name: 'idea' },
      issue: { number: 7, title: 'App para regar plantas', labels: [{ name: 'idea' }] },
    });

    const calls = [];
    const mockFetch = async (url) => {
      calls.push(url);
      return new Response(JSON.stringify([{ body: `${MARKER}\nYa comentado` }]), { status: 200 });
    };

    const result = await run(
      {
        GITHUB_EVENT_PATH: eventPath,
        GITHUB_REPOSITORY: 'markyy8/ya-existe',
        'INPUT_GITHUB-TOKEN': 'ghs_test',
      },
      mockFetch,
    );

    expect(result).toEqual({ status: 'skipped', reason: 'already-commented' });
    expect(calls).toHaveLength(1);
  });

  test('backs off gracefully without throwing when the public API returns 429', async () => {
    const eventPath = writeEvent({
      action: 'opened',
      issue: { number: 9, title: 'App para estudiar', labels: [{ name: 'idea' }] },
    });

    const mockFetch = async (url) => {
      if (url.includes('/comments?')) return new Response(JSON.stringify([]), { status: 200 });
      return new Response(JSON.stringify({ error: 'too-many' }), { status: 429 });
    };

    const result = await run(
      {
        GITHUB_EVENT_PATH: eventPath,
        GITHUB_REPOSITORY: 'markyy8/ya-existe',
        'INPUT_GITHUB-TOKEN': 'ghs_test',
      },
      mockFetch,
    );

    expect(result).toEqual({ status: 'skipped', reason: 'rate-limited' });
  });
});
