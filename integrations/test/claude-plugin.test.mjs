import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, test } from 'vitest';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const readJson = (rel) => JSON.parse(readFileSync(resolve(ROOT, rel), 'utf8'));

function pngSize(rel) {
  const buf = readFileSync(resolve(ROOT, rel));
  expect(buf.subarray(0, 8)).toEqual(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}

describe('Claude Code plugin and marketplace', () => {
  test('marketplace points to the Claude Code plugin directory', () => {
    const market = readJson('.claude-plugin/marketplace.json');
    expect(market.name).toBe('ya-existe');
    expect(market.plugins).toHaveLength(1);
    const entry = market.plugins[0];
    expect(entry.name).toBe('ya-existe');
    expect(entry.source).toBe('./integrations/claude-code');
    expect(existsSync(resolve(ROOT, entry.source, '.claude-plugin/plugin.json'))).toBe(true);
  });

  test('plugin manifest, MCP config, command, skill and icon are consistent', () => {
    const plugin = readJson('integrations/claude-code/.claude-plugin/plugin.json');
    const mcp = readJson('integrations/claude-code/.mcp.json');
    expect(plugin.name).toBe('ya-existe');
    expect(plugin.license).toBe('MIT');
    expect(mcp.mcpServers['prior-art']).toEqual({
      command: 'npx',
      args: ['-y', 'prior-art-check', 'mcp'],
    });
    expect(readFileSync(resolve(ROOT, 'integrations/claude-code/commands/ya-existe.md'), 'utf8')).toContain('$ARGUMENTS');
    expect(readFileSync(resolve(ROOT, 'integrations/claude-code/skills/prior-art-check/SKILL.md'), 'utf8')).toContain('name: prior-art-check');
    expect(pngSize('integrations/claude-code/.claude-plugin/icon.png')).toEqual({ width: 512, height: 512 });
  });
});

describe('One-step install links in integrations/README.md', () => {
  const readme = readFileSync(resolve(ROOT, 'integrations/README.md'), 'utf8');

  test('Cursor install links decode to the prior-art MCP server config', () => {
    const webMatch = readme.match(/https:\/\/cursor\.com\/en\/install-mcp\?name=prior-art&config=([A-Za-z0-9%+/=_-]+)/);
    const uriMatch = readme.match(/cursor:\/\/anysphere\.cursor-deeplink\/mcp\/install\?name=prior-art&config=([A-Za-z0-9%+/=_-]+)/);
    expect(webMatch).not.toBeNull();
    expect(uriMatch).not.toBeNull();
    expect(webMatch[1]).toBe(uriMatch[1]);
    const decoded = JSON.parse(Buffer.from(decodeURIComponent(webMatch[1]), 'base64').toString('utf8'));
    expect(decoded).toEqual({ command: 'npx', args: ['-y', 'prior-art-check', 'mcp'] });
  });

  test('VS Code redirect link decodes to the prior-art MCP server config', () => {
    const match = readme.match(/https:\/\/vscode\.dev\/redirect\?url=([^\s)]+)/);
    expect(match).not.toBeNull();
    const target = decodeURIComponent(match[1]);
    expect(target.startsWith('vscode:mcp/install?')).toBe(true);
    const decoded = JSON.parse(target.slice('vscode:mcp/install?'.length));
    expect(decoded).toEqual({
      name: 'prior-art',
      type: 'stdio',
      command: 'npx',
      args: ['-y', 'prior-art-check', 'mcp'],
    });
  });

  test('Codex and Gemini CLI one-step commands are present', () => {
    expect(readme).toContain('codex mcp add prior-art -- npx -y prior-art-check mcp');
    expect(readme).toContain('gemini mcp add --scope user prior-art npx -y prior-art-check mcp');
  });
});
