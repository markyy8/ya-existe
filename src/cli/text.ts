/** How the terminal lays out results. The sentences are in words.ts. */
import type { Lang } from '../core/lang.ts';
import { clean } from '../core/text.ts';
import type { BlockMatch, Candidate, CheckResult, RetoXProject, Way } from '../core/types.ts';
import { WORDS } from './words.ts';

const SOURCE_NAMES: Record<string, string> = {
  github: 'GitHub', pypi: 'PyPI', skills: 'skills.sh', 'mcp-registry': 'MCP Registry', 'reto-x': 'elretox.com',
};

const compact = (n: number, lang: Lang) => Intl.NumberFormat(lang, { notation: 'compact' }).format(n);
const lines = (...parts: (string | false | undefined)[]) => parts.filter(Boolean).join('\n');
const sections = (...parts: (string | false | undefined)[]) => parts.filter(Boolean).join('\n\n');
const waysText = (ways: Way[], lang: Lang) => ways.map((way) => WORDS[lang].ways[way]).join(', ');

function evidenceText({ evidence: e }: Candidate, lang: Lang): string {
  const w = WORDS[lang];
  return [
    e.stars !== undefined && `${compact(e.stars, lang)} ${w.stars}`,
    e.weeklyDownloads !== undefined && `${compact(e.weeklyDownloads, lang)} ${w.downloads}`,
    e.installs !== undefined && `${compact(e.installs, lang)} ${w.installs}`,
    e.lastActivity && `${w.active} ${e.lastActivity.slice(0, 10)}`,
    e.checked && `${w.checked} ${e.checked}`,
    e.license ?? w.noLicence,
    e.archived && w.archived,
  ].filter(Boolean).join(' · ');
}

const candidateText = (c: Candidate, place: number, lang: Lang) =>
  lines(
    `${String(place).padStart(2)}. ${c.name} [${c.kind}] → ${waysText(c.ways, lang) || WORDS[lang].learn}`,
    c.description && `    ${clean(c.description, 140)}`,
    `    ${evidenceText(c, lang)}`,
    `    ${c.url}`,
    c.install && `    ${c.install.startsWith('remote MCP') ? '' : '$ '}${c.install}`,
  );

export const candidatesText = (candidates: Candidate[], lang: Lang = 'en') =>
  sections(...candidates.map((c, i) => candidateText(c, i + 1, lang)));

export const blocksText = (blocks: BlockMatch[]) =>
  lines(...blocks.map((b) => `  ${b.block}${b.module ? ` / ${b.module}` : ''}  (${b.path})\n    ${b.summary}`));

function projectText(p: RetoXProject, lang: Lang): string {
  const state = p.status && WORDS[lang].status[p.status];
  const ways = waysText(p.ways ?? [], lang);
  return lines(
    `  ${p.name}, @${p.user}${state ? ` (${state})` : ''}${ways ? ` → ${ways}` : ''}`,
    `    ${p.summary}`,
    `    ${[...new Set([p.url, p.repo, p.post])].filter(Boolean).join('  ')}`,
    p.install && `    $ ${p.install}`,
  );
}

type Asked = { lang: Lang; /** The user already gave other phrasings. */ rephrased: boolean };
type Notes = Asked & { incomplete: string[]; found: number; apps: boolean };

function notesText({ incomplete, found, apps, lang, rephrased }: Notes): string {
  const w = WORDS[lang];
  const missing = incomplete.map((source) => SOURCE_NAMES[source] ?? source).join(', ');
  const notes = [
    missing && w.missing(missing),
    incomplete.includes('github') && !process.env.GITHUB_TOKEN && w.token,
    // A Spanish idea only finds Spanish projects here, however many there are.
    (found < 4 || lang === 'es') && !rephrased && w.rephrase,
    found > 0 && w.unchecked,
    apps && w.apps,
  ];
  return lines(...notes.map((note) => note && `- ${note}`));
}

export function checkText(r: CheckResult, { lang, rephrased }: Asked): string {
  const w = WORDS[lang];
  const people = r.retoX?.map((p) => projectText(p, lang)) ?? [];
  return sections(
    r.candidates.length ? `${w.found}:\n\n${candidatesText(r.candidates, lang)}` : w.nothing,
    people.length > 0 && `${w.retoX}:\n\n${lines(...people)}`,
    r.ownBlocks.length > 0 && `${w.own}:\n\n${blocksText(r.ownBlocks)}`,
    r.candidates.length + r.ownBlocks.length > 0 && w.next,
    notesText({ incomplete: r.incomplete, found: r.candidates.length, apps: true, lang, rephrased }),
  );
}

export function findText(r: { tools: Candidate[]; incomplete: string[] }, { lang, rephrased }: Asked): string {
  return sections(
    candidatesText(r.tools, lang) || WORDS[lang].noTool,
    notesText({ incomplete: r.incomplete, found: r.tools.length, apps: false, lang, rephrased }),
  );
}
