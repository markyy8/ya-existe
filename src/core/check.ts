import type { Library } from '../library/index.ts';
import { adapters } from '../sources/index.ts';
import { retoXEntries } from '../sources/retoX.ts';
import type { FetchJson } from './http.ts';
import { inTime } from './inTime.ts';
import { planQueries } from './plan.ts';
import { rank } from './score.ts';
import { type Meaning, similarProjects } from './similarProjects.ts';
import {
  type Candidate, type CheckResult, type Kind, type RawCandidate, type RetoXProject, SOURCES, type SourceName,
} from './types.ts';

export type CheckOptions = {
  phrasings?: string[];
  kinds?: Kind[];
  limit?: number;
  /** Text queries per source. Fewer means less of the GitHub rate limit used. */
  perSource?: number;
  /** Look for similar Reto X projects too. On unless turned off. */
  retoX?: boolean;
};
export type Deps = {
  fetchJson: FetchJson;
  library?: Library;
  /** Used only for Reto X. Without it, those projects are matched by words. */
  meaning?: () => Promise<Meaning | undefined>;
  /** An English version of a brief in another language, to search with. */
  translate?: (brief: string) => Promise<string | undefined>;
  /** Longest wait for one query, in milliseconds. */
  patience?: number;
};
/** Without a token GitHub allows ten searches a minute, so three checks and not two. */
const queriesPerSource = () => (process.env.GITHUB_TOKEN ? 5 : 3);

/** What failed, by source. */
type Trouble = Map<string, string>;

/** Runs one source over its queries. A failing source becomes a note, never a failed check. */
async function runSource(source: SourceName, queries: string[], deps: Deps, trouble: Trouble) {
  const settled = await Promise.allSettled(
    queries.map((q) => inTime(adapters[source](q, deps.fetchJson), deps.patience)),
  );
  return settled.flatMap((r) => {
    if (r.status === 'fulfilled') return r.value;
    trouble.set(source, (r.reason as Error).message);
    return [];
  });
}

/** GitHub results written in Python may be installable from PyPI under the repo's name. */
async function pypiFor(found: RawCandidate[], deps: Deps, trouble: Trouble) {
  const inPython = found.filter((c) => c.evidence.language === 'Python');
  const names = [...new Set(inPython.map((c) => c.name.split('/').at(-1)!.toLowerCase()))];
  const hits = await runSource('pypi', names.slice(0, 6), deps, trouble);
  // A shared name alone proves nothing: the package has to point back at the repo.
  return hits.filter((h) => found.some((c) => c.repoUrl === h.repoUrl));
}

/** Undefined means the page could not be read; an empty list, that nobody there is on it. */
export async function findRetoX(
  phrasings: string[],
  deps: Deps,
  trouble: Trouble = new Map(),
): Promise<RetoXProject[] | undefined> {
  const model = deps.meaning?.().catch(() => undefined);
  try {
    const projects = await retoXEntries(deps.fetchJson, deps.patience);
    return await similarProjects(phrasings, projects, await model);
  } catch (e) {
    trouble.set('reto-x', (e as Error).message);
    return undefined;
  }
}

export async function check(brief: string, options: CheckOptions, deps: Deps): Promise<CheckResult> {
  const { kinds = [], limit = 15, perSource, retoX = true } = options;
  const english = await deps.translate?.(brief).catch(() => undefined);
  const phrasings = [...(english ? [english] : []), ...(options.phrasings ?? [])].slice(0, 5);
  const trouble: Trouble = new Map();
  const warnings = new Set<string>();
  const queries = planQueries(brief, phrasings, kinds, perSource ?? queriesPerSource());
  // PyPI is asked again as soon as GitHub answers, without waiting for the slowest catalogue.
  const onGithub = async () => {
    const repos = await runSource('github', queries.github, deps, trouble);
    return queries.pypi.length ? [...repos, ...(await pypiFor(rank(repos, brief, phrasings), deps, trouble))] : repos;
  };
  const [similar, ...lists] = await Promise.all([
    retoX ? findRetoX([brief, ...phrasings], deps, trouble) : undefined,
    ...SOURCES.map((s) => (s === 'github' ? onGithub() : runSource(s, queries[s], deps, trouble))),
  ]);
  const ranked = rank(lists.flat(), brief, phrasings);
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
  const missing = [...trouble].map(([source, why]) => `${source}: results are incomplete (${why})`);
  return {
    brief,
    queries,
    candidates: wanted.slice(0, limit),
    ...(similar && { retoX: similar }),
    ownBlocks,
    incomplete: [...trouble.keys()],
    warnings: [...missing, ...warnings],
  };
}

/** "I need something that does X now": only things an agent can run or connect to. */
export async function findTool(task: string, options: CheckOptions, deps: Deps) {
  const kinds: Kind[] = options.kinds?.length ? options.kinds : ['mcp', 'cli', 'skill'];
  const result = await check(task, { limit: 8, ...options, kinds, retoX: false }, { ...deps, library: undefined });
  const { candidates: tools, queries, incomplete, warnings } = result;
  return { task, tools, queries, incomplete, warnings };
}

export async function searchSource(source: SourceName, query: string, deps: Deps): Promise<Candidate[]> {
  // Our own list comes whole, so here it has to match.
  return rank(await adapters[source](query, deps.fetchJson), query, [], source === 'community' ? 0.3 : 0);
}
