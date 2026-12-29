import { type Adapter, list, num, rec } from './shared.ts';

/** skills.sh search, the same directory `npx skills find` uses. It returns names and installs, not descriptions. */
export const skills: Adapter = async (query, fetchJson) => {
  const data = rec(await fetchJson(`https://skills.sh/api/search?q=${encodeURIComponent(query)}&limit=10`));
  return list(data.skills)
    .filter((s) => /^[\w./-]+$/.test(`${s.id}${s.source}${s.skillId}`))
    .map((s) => {
      const onGithub = /^[\w.-]+\/[\w.-]+$/.test(s.source);
      return {
        kinds: ['skill' as const],
        name: s.skillId,
        url: `https://skills.sh/${s.id}`,
        source: 'skills' as const,
        description: `Agent skill from ${s.source}`,
        repoUrl: onGithub ? `https://github.com/${s.source}`.toLowerCase() : undefined,
        install: onGithub ? `npx skills add ${s.source} --skill ${s.skillId}` : undefined,
        evidence: { installs: num(s.installs) },
      };
    });
};
