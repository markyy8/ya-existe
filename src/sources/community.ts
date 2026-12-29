import { z } from 'zod';
import { clean } from '../core/text.ts';
import type { RawCandidate } from '../core/types.ts';
import { ownFile } from './ownFile.ts';
import { type Adapter, COMMAND, httpUrl, repoUrl } from './shared.ts';

export const TOOLS_FILE = 'community/tools.json';

const isLink = (s: string) => s.startsWith('https://') && httpUrl(s) !== undefined;
const link = z.string().max(300).refine(isLink, 'has to be a plain https:// link');
const isPlain = (s: string) => clean(s, Infinity) === s;
const line = (max: number) => z.string().trim().min(1).max(max).refine(isPlain, 'has to be one line of plain text');

export const Tool = z.strictObject({
  name: line(80),
  url: link,
  repo: link.optional(),
  summary: line(160),
  summaryEn: line(160),
  kind: z.enum(['cli', 'mcp', 'skill', 'app', 'library', 'api']),
  // People paste this in a terminal, so no way to chain a second command.
  install: z.string().max(200)
    .regex(COMMAND, 'has to be a single command, such as "npx -y name", without ; | & $ or quotes').optional(),
  author: z.string().regex(/^@?[\w-]{1,39}$/, 'has to be a public username on X or GitHub').optional(),
  license: line(40).optional(),
  tags: z.array(line(40)).max(15),
  checked: z.iso.date(),
});
export type Tool = z.infer<typeof Tool>;

/** The valid entries, and what is wrong with the others in words their author can act on. */
export function readTools(data: unknown): { tools: Tool[]; problems: string[] } {
  if (!Array.isArray(data)) return { tools: [], problems: ['The file has to be a list: [ { … }, { … } ]'] };
  const tools: Tool[] = [];
  const problems: string[] = [];
  const seen = new Set<string>();
  data.forEach((entry, i) => {
    const where = `Entry ${i + 1} (${clean(entry?.name, 80) || 'no name'})`;
    const r = Tool.safeParse(entry);
    if (!r.success) {
      problems.push(...r.error.issues.map((e) => `${where}: ${e.path.join('.') || 'entry'} ${e.message}`));
    } else if (seen.has(r.data.url.toLowerCase())) {
      problems.push(`${where}: its url is already in the list`);
    } else {
      seen.add(r.data.url.toLowerCase());
      tools.push(r.data);
    }
  });
  return { tools, problems };
}

/** Tools people added by hand because searches do not find them. Reads the whole list and lets scoring choose. */
export const community: Adapter = async (_query, fetchJson) => {
  return readTools(await ownFile(TOOLS_FILE, fetchJson)).tools.map((t): RawCandidate => ({
    kinds: [t.kind],
    name: t.name,
    url: t.url,
    source: 'community',
    description: t.summary,
    keywords: [...t.tags, t.summaryEn],
    repoUrl: repoUrl(t.repo ?? t.url),
    homepage: t.repo && t.repo !== t.url ? t.url : undefined,
    install: t.install,
    evidence: { checked: t.checked, license: t.license },
  }));
};
