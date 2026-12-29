import type { FetchJson } from '../core/http.ts';
import type { Kind, RawCandidate } from '../core/types.ts';

export type Adapter = (query: string, fetchJson: FetchJson) => Promise<RawCandidate[]>;

/** Works out what something is from its own words. `fallback` applies when nothing says otherwise. */
export function inferKinds(text: string, fallback: Kind): Kind[] {
  const kinds: Kind[] = [];
  if (/\bmcp\b|model context protocol/i.test(text)) kinds.push('mcp');
  if (/\b(agent|claude|codex)[ -]skills?\b|\bskills? for\b|SKILL\.md/i.test(text)) kinds.push('skill');
  if (/\bcli\b|command[- ]line|\bterminal\b|\btui\b/i.test(text)) kinds.push('cli');
  if (!kinds.includes(fallback)) kinds.push(fallback);
  return kinds;
}

/** Normalises any git URL form to https://host/owner/repo. */
export function repoUrl(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const m = raw.match(/(github\.com|gitlab\.com|codeberg\.org|bitbucket\.org)[/:]([\w.-]+)\/([\w.-]+)/i);
  return m ? `https://${m[1]}/${m[2]}/${m[3]!.replace(/\.git$/, '')}`.toLowerCase() : undefined;
}

export const isPackageName = (s: unknown): s is string =>
  typeof s === 'string' && s.length < 215 && /^(@[a-z0-9][\w.-]*\/)?[a-z0-9][\w.-]*$/i.test(s);

export const httpUrl = (s: unknown): string | undefined =>
  typeof s === 'string' && /^https?:\/\/[^\s"'`<>\\$;|&]+$/.test(s) ? s : undefined;

export const rec = (v: unknown): Record<string, any> => (v && typeof v === 'object' ? (v as Record<string, any>) : {});
export const list = (v: unknown): any[] => (Array.isArray(v) ? v : []);
export const str = (v: unknown): string | undefined => (typeof v === 'string' && v ? v : undefined);
export const num = (v: unknown): number | undefined => (typeof v === 'number' ? v : undefined);

const INSTALLERS = [
  'npx', 'npm', 'pnpm', 'bunx', 'deno', 'uvx', 'uv', 'pip', 'pipx', 'cargo', 'go', 'gem', 'brew', 'scoop', 'winget',
  'composer', 'dotnet', 'docker', 'git clone', 'claude', 'codex', '/plugin',
];
/** One command of a known installer. People paste it in a terminal, so nothing that could chain a second one. */
export const COMMAND = new RegExp(`^(${INSTALLERS.join('|')}) [\\w@./:=+ -]+$`);
