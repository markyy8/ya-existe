import { purchaseBonus } from './purchase.ts';
import { type Term, terms, tokens } from './text.ts';
import type { Candidate, Evidence, RawCandidate, Way } from './types.ts';

export const WEIGHTS = { relevance: 0.6, quality: 0.25, freshness: 0.15 };
const GENERIC_WEIGHT = 0.3;
const PROPER_WEIGHT = 2;

const weight = (t: Term) => (t.generic ? GENERIC_WEIGHT : t.proper ? PROPER_WEIGHT : 1);

/** Share of a phrase's meaning found in the candidate. Words in the name count in full, elsewhere a bit less. */
function coverage(phrase: Term[], name: Set<string>, nameText: string, body: Set<string>): number {
  let hit = 0;
  let total = 0;
  for (const t of phrase) {
    const w = weight(t);
    total += w;
    if (name.has(t.stem) || (t.stem.length > 4 && nameText.includes(t.stem))) hit += w;
    else if (body.has(t.stem)) hit += w * 0.85;
  }
  // Nobody's description repeats every word of a long brief, so past 4 words ask for a share of it.
  const needed = Math.max(Math.min(total, 4), total * 0.6);
  return total ? Math.min(1, hit / needed) : 0;
}

export function relevance(c: RawCandidate, phrases: Term[][]): number {
  const nameTokens = tokens(c.name);
  const name = new Set(nameTokens);
  const body = new Set([...tokens(c.description), ...(c.keywords ?? []).flatMap(tokens), ...c.kinds]);
  const each = phrases.map((p) => coverage(p, name, nameTokens.join(''), body));
  if (!each.length) return 0;
  // Matching one short phrasing is easy, so agreement across all of them counts too.
  const mean = each.reduce((a, b) => a + b, 0) / each.length;
  return 0.6 * Math.max(...each) + 0.4 * mean;
}

/** Log-scaled popularity. Each measure has its own "as good as it gets" value. */
export function quality(e: Evidence): number {
  const scale = (n: number | undefined, full: number) =>
    n === undefined ? 0 : Math.min(1, Math.log10(n + 1) / Math.log10(full));
  const popularity = Math.max(scale(e.stars, 10_000), scale(e.weeklyDownloads, 100_000), scale(e.installs, 100_000));
  return Math.min(1, 0.8 * popularity + (e.license ? 0.1 : 0) + (e.official ? 0.1 : 0)) * (e.archived ? 0.3 : 1);
}

const DAY = 86_400_000;
export function freshness(e: Evidence, now = Date.now()): number {
  if (!e.lastActivity) return 0.5; // unknown is not the same as abandoned
  const days = (now - Date.parse(e.lastActivity)) / DAY;
  if (!(days > 90)) return 1;
  return Math.max(0.2, 1 - (0.8 * (days - 90)) / (730 - 90));
}

const slug = (s: string) => s.toLowerCase().replace(/^.*\//, '').replace(/[^a-z0-9]/g, '');

/** The same project often appears as a repo, a package and a registry entry. Fold those into one. */
export function dedupe(raw: RawCandidate[]): (RawCandidate & { alsoAt: string[] })[] {
  const byKey = new Map<string, RawCandidate & { alsoAt: string[] }>();
  const ordered = raw.toSorted((a, b) => (b.evidence.installs ?? 0) - (a.evidence.installs ?? 0));
  for (const c of ordered) {
    // A monorepo holds many separate packages, so the names have to agree as well.
    const repo = c.repoUrl && slug(c.repoUrl);
    const name = slug(c.name);
    const same = repo && name.length > 2 && (repo.includes(name) || name.includes(repo));
    // skills.sh lists copies of a skill under other owners. The most installed one comes first.
    const copy = c.source === 'skills' ? `skill:${name}` : c.url.toLowerCase();
    const key = same ? c.repoUrl! : copy;
    const old = byKey.get(key);
    if (!old) {
      byKey.set(key, { ...c, evidence: { ...c.evidence }, alsoAt: [] });
      continue;
    }
    if (c.url !== old.url && !old.alsoAt.includes(c.url)) old.alsoAt.push(c.url);
    old.kinds = [...new Set([...old.kinds, ...c.kinds])];
    old.install ??= c.install;
    old.homepage ??= c.homepage;
    old.keywords = [...new Set([...(old.keywords ?? []), ...(c.keywords ?? [])])];
    if (c.description.length > old.description.length) old.description = c.description;
    const latest = [old.evidence.lastActivity, c.evidence.lastActivity].filter(Boolean).sort().at(-1);
    old.evidence = { ...c.evidence, ...stripUndefined(old.evidence), ...(latest && { lastActivity: latest }) };
  }
  return [...byKey.values()];
}

const stripUndefined = (e: Evidence) => Object.fromEntries(Object.entries(e).filter(([, v]) => v !== undefined));

const OPEN = /^(MIT|ISC|0?BSD|Apache|A?GPL|LGPL|MPL|EUPL|Unlicense|CC0|Zlib|BSL-1\.0|GNU|Mozilla|The Unlicense)/i;

type Facts = Pick<RawCandidate, 'evidence' | 'install' | 'homepage' | 'kinds' | 'repoUrl'>;

/** Copying or adapting code needs a licence that allows it. Without one, all rights are reserved. */
export function waysFor(c: Facts): Way[] {
  const open = OPEN.test(c.evidence.license ?? '');
  const ways: Way[] = [];
  const ready = c.install || c.homepage || c.kinds.includes('app') || c.kinds.includes('api');
  if (ready && !c.evidence.archived) ways.push('use');
  if (open) ways.push('part');
  if (open && c.repoUrl) ways.push('fork');
  return ways;
}

const ORDER = ['mcp', 'skill', 'cli', 'app', 'api', 'library', 'repo'];
const round = (n: number) => Math.round(n * 100) / 100;

/** An empty repo that hardly anyone starred gives a reader nothing to judge or learn from. */
const saysSomething = (c: RawCandidate) => c.description !== '' || c.source !== 'github' || (c.evidence.stars ?? 0) > 1;

export function rank(raw: RawCandidate[], brief: string, phrasings: string[] = [], minRelevance = 0.3): Candidate[] {
  const said = [brief, ...phrasings];
  const phrases = said.map(terms).filter((p) => p.length);
  return dedupe(raw.filter(saysSomething))
    .map((c) => {
      const r = relevance(c, phrases);
      const q = quality(c.evidence);
      const f = freshness(c.evidence);
      const kinds = c.kinds.toSorted((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b));
      return {
        ...c,
        kinds,
        kind: kinds[0]!,
        ways: waysFor(c),
        relevance: round(r),
        quality: round(q),
        freshness: round(f),
        score: round(
          WEIGHTS.relevance * r + WEIGHTS.quality * q + WEIGHTS.freshness * f + purchaseBonus(said, c),
        ),
      };
    })
    .filter((c) => c.relevance >= minRelevance)
    .sort((a, b) => b.score - a.score || b.relevance - a.relevance);
}
