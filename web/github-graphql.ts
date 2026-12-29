/**
 * GitHub's search allows 30 questions a minute, about six ideas. Its GraphQL API gives the same results and has its own,
 * much higher limit, but takes longer to answer. So it is only asked when the first one says no.
 */
export const GITHUB_SEARCH = 'https://api.github.com/search/repositories?';

const QUERY = `query($q: String!) {
  search(query: $q, type: REPOSITORY, first: 40) {
    nodes { ... on Repository {
      name nameWithOwner url homepageUrl description stargazerCount pushedAt isArchived
      licenseInfo { spdxId } primaryLanguage { name } issues(states: OPEN) { totalCount }
      repositoryTopics(first: 20) { nodes { topic { name } } }
    } }
  }
}`;

type Repo = {
  name: string;
  nameWithOwner: string;
  url: string;
  homepageUrl: string | null;
  description: string | null;
  stargazerCount: number;
  pushedAt: string | null;
  isArchived: boolean;
  licenseInfo: { spdxId: string | null } | null;
  primaryLanguage: { name: string } | null;
  issues: { totalCount: number };
  repositoryTopics: { nodes: { topic: { name: string } }[] };
};

/** In the shape of the normal search, so the GitHub adapter reads both the same way. */
const asSearchItem = (r: Repo) => ({
  name: r.name,
  full_name: r.nameWithOwner,
  html_url: r.url,
  homepage: r.homepageUrl,
  description: r.description,
  stargazers_count: r.stargazerCount,
  pushed_at: r.pushedAt,
  archived: r.isArchived,
  license: r.licenseInfo && { spdx_id: r.licenseInfo.spdxId },
  language: r.primaryLanguage?.name ?? null,
  open_issues_count: r.issues.totalCount,
  topics: r.repositoryTopics.nodes.map((n) => n.topic.name),
});

/** Answers a normal search address through GraphQL. Undefined without a token, or if GitHub refuses this one too. */
export async function searchByGraphQL(url: string, init: RequestInit = {}, doFetch = fetch): Promise<Response | undefined> {
  const headers = new Headers(init.headers);
  const q = new URL(url).searchParams.get('q');
  if (!q || !headers.has('authorization')) return undefined;
  const body = JSON.stringify({ query: QUERY, variables: { q } });
  const res = await doFetch('https://api.github.com/graphql', { method: 'POST', headers, body, signal: init.signal ?? null });
  if (!res.ok) return undefined;
  const nodes = ((await res.json()) as { data?: { search?: { nodes?: (Repo | null)[] } } }).data?.search?.nodes;
  return nodes && Response.json({ items: nodes.filter((r) => r !== null).map(asSearchItem) });
}
