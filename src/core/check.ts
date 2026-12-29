import type { Library } from '../library/index.ts';
import { adapters } from '../sources/index.ts';
import type { FetchJson } from './http.ts';
import { planQueries } from './plan.ts';
import { rank } from './score.ts';
import { type Candidate, type CheckResult, type Kind, type RawCandidate, SOURCES, type SourceName } from './types.ts';

export type CheckOptions = {
  phrasings?: string[];
  kinds?: Kind[];
  limit?: number;
  /** Text queries per source. Fewer means less of the GitHub rate limit used. */
  perSource?: number;
};
export type Deps = { fetchJson: FetchJson; library?: Library };

/** Runs one source over its queries. A failing source becomes a warning, never a failed check. */
async function runSource(source: SourceName, queries: string[], fetchJson: FetchJson, warnings: Set<string>) {
  const settled = await Promise.allSettled(queries.map((q) => adapters[source](q, fetchJson)));
  return settled.flatMap((r) => {
    if (r.status === 'fulfilled') return r.value;
    warnings.add(`${source}: results are incomplete (${(r.reason as Error).message})`);
    return [];
  });
}

/** GitHub results written in Python may be installable from PyPI under the repo's name. */
async function pypiFor(found: RawCandidate[], fetchJson: FetchJson, warnings: Set<string>) {
  const names = [...new Set(found.filter((c) => c.source === 'github').map((c) => c.name.split('/')[1]!.toLowerCase()))];
  const hits = await runSource('pypi', names.slice(0, 12), fetchJson, warnings);
  // A shared name alone proves nothing: the package has to point back at the repo.
  return hits.filter((h) => found.some((c) => c.source === 'github' && c.repoUrl === h.repoUrl));
}

export async function check(brief: string, options: CheckOptions, deps: Deps): Promise<CheckResult> {
  const { phrasings = [], kinds = [], limit = 15, perSource } = options;
  const warnings = new Set<string>();
  const queries = planQueries(brief, phrasings, kinds, perSource);
  const lists = await Promise.all(SOURCES.map((s) => runSource(s, queries[s], deps.fetchJson, warnings)));
  const found = lists.flat();
  const ranked = rank([...found, ...(await pypiFor(rankedGithub(found, brief, phrasings), deps.fetchJson, warnings))], brief, phrasings);
  const wanted = kinds.length ? ranked.filter((c) => c.kinds.some((k) => kinds.includes(k))) : ranked;

  let ownBlocks: CheckResult['ownBlocks'] = [];
  if (deps.library) {
    const own = await deps.library.search([brief, ...phrasings].join('. '), 5);
    ownBlocks = own.matches;
    if (own.warning) warnings.add(own.warning);
  }
  if (!kinds.length || kinds.includes('app')) {
    warnings.add('Apps and SaaS are not covered by these sources: also run a web search before deciding.');
  }
  return { brief, queries, candidates: wanted.slice(0, limit), ownBlocks, warnings: [...warnings] };
}

const rankedGithub = (found: RawCandidate[], brief: string, phrasings: string[]) =>
  rank(found.filter((c) => c.source === 'github'), brief, phrasings);

/** "I need something that does X now": only things an agent can run or connect to. */
export async function findTool(task: string, options: CheckOptions, deps: Deps) {
  const kinds: Kind[] = options.kinds?.length ? options.kinds : ['mcp', 'cli', 'skill'];
  const result = await check(task, { limit: 8, ...options, kinds }, { fetchJson: deps.fetchJson });
  return { task, tools: result.candidates, queries: result.queries, warnings: result.warnings };
}

export async function searchSource(source: SourceName, query: string, deps: Deps): Promise<Candidate[]> {
  return rank(await adapters[source](query, deps.fetchJson), query, [], 0);
}
