import { clean } from '../core/text.ts';
import { type Adapter, httpUrl, inferKinds, list, num, rec, repoUrl, str } from './shared.ts';

export const github: Adapter = async (query, fetchJson) => {
  const token = process.env.GITHUB_TOKEN;
  const q = encodeURIComponent(`${query} is:public`); // a token would otherwise surface the user's private repos
  const data = rec(
    await fetchJson(
      `https://api.github.com/search/repositories?q=${q}&per_page=40`,
      token ? { authorization: `Bearer ${token}` } : {},
    ),
  );
  return list(data.items).map((r) => {
    const topics = list(r.topics).filter((t) => typeof t === 'string').slice(0, 20);
    const licence = str(r.license?.spdx_id);
    return {
      kinds: inferKinds([r.name, r.description, ...topics].join(' '), 'repo'),
      name: r.full_name,
      url: r.html_url,
      source: 'github' as const,
      description: clean(r.description),
      keywords: topics,
      repoUrl: repoUrl(r.html_url),
      homepage: httpUrl(r.homepage),
      evidence: {
        stars: num(r.stargazers_count),
        lastActivity: str(r.pushed_at),
        license: licence === 'NOASSERTION' ? 'custom (check it)' : licence,
        licenseIdentified: licence === 'NOASSERTION' ? false : undefined,
        language: str(r.language),
        openIssues: num(r.open_issues_count),
        archived: r.archived === true || undefined,
      },
    };
  });
};
