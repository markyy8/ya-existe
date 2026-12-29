import { clean } from '../core/text.ts';
import { type Adapter, inferKinds, isPackageName, list, num, rec, repoUrl, str } from './shared.ts';

export const npm: Adapter = async (query, fetchJson) => {
  const data = rec(await fetchJson(`https://registry.npmjs.org/-/v1/search?text=${encodeURIComponent(query)}&size=15`));
  return list(data.objects)
    .filter((o) => isPackageName(o.package?.name))
    .map((o) => {
      const p = o.package;
      const keywords = list(p.keywords).filter((k) => typeof k === 'string').slice(0, 20);
      const kinds = inferKinds([p.name, p.description, ...keywords].join(' '), 'library');
      return {
        kinds,
        name: p.name,
        url: `https://www.npmjs.com/package/${p.name}`,
        source: 'npm' as const,
        description: clean(p.description),
        keywords,
        repoUrl: repoUrl(p.links?.repository),
        install: kinds[0] === 'mcp' || kinds[0] === 'cli' ? `npx -y ${p.name}` : `npm install ${p.name}`,
        evidence: {
          weeklyDownloads: num(o.downloads?.weekly),
          lastActivity: str(p.date),
          license: str(p.license),
        },
      };
    });
};
