import { clean } from '../core/text.ts';
import { type Adapter, inferKinds, isPackageName, list, rec, repoUrl, str } from './shared.ts';

/** PyPI has no search API, so `query` is an exact package name to look up. */
export const pypi: Adapter = async (query, fetchJson) => {
  if (!isPackageName(query) || query.startsWith('@')) return [];
  const data = rec(await fetchJson(`https://pypi.org/pypi/${query}/json`));
  const info = rec(data.info);
  if (!isPackageName(info.name)) return [];
  const keywords = String(info.keywords ?? '').split(/[,\s]+/).filter(Boolean).slice(0, 20);
  const classifiers = list(info.classifiers).join(' ');
  const kinds = inferKinds(
    [info.name, info.summary, ...keywords, /Environment :: Console/.test(classifiers) ? 'cli' : ''].join(' '),
    'library',
  );
  const links = [info.home_page, ...Object.values(rec(info.project_urls))];
  const licence = str(info.license_expression) ?? classifiers.match(/OSI Approved :: ([\w .()-]+?) License/)?.[1];
  return [
    {
      kinds,
      name: info.name,
      url: `https://pypi.org/project/${info.name}/`,
      source: 'pypi',
      description: clean(info.summary),
      keywords,
      repoUrl: links.map(repoUrl).find(Boolean),
      install: kinds[0] === 'library' ? `pip install ${info.name}` : `uvx ${info.name}`,
      evidence: { lastActivity: str(list(data.urls)[0]?.upload_time_iso_8601), license: licence },
    },
  ];
};
