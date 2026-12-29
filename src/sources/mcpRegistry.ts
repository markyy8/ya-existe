import { clean } from '../core/text.ts';
import { type Adapter, httpUrl, isPackageName, list, rec, repoUrl, str } from './shared.ts';

/** The registry matches a substring of the server name only, so `query` should be a single word. */
export const mcpRegistry: Adapter = async (query, fetchJson) => {
  const q = encodeURIComponent(query);
  const data = rec(
    await fetchJson(`https://registry.modelcontextprotocol.io/v0.1/servers?search=${q}&limit=30&version=latest`),
  );
  return list(data.servers).flatMap((entry) => {
    const s = rec(entry.server);
    const meta = rec(rec(entry._meta)['io.modelcontextprotocol.registry/official']);
    if (!str(s.name) || meta.status === 'deleted') return [];
    const repo = repoUrl(s.repository?.url);
    return [
      {
        kinds: ['mcp' as const],
        name: clean(s.name, 200),
        url: repo ?? httpUrl(s.websiteUrl) ?? `https://registry.modelcontextprotocol.io/v0.1/servers?search=${encodeURIComponent(s.name)}`,
        source: 'mcp-registry' as const,
        description: clean([s.title, s.description].filter(Boolean).join(': ')),
        repoUrl: repo,
        install: installOf(s),
        evidence: { lastActivity: str(meta.updatedAt), archived: meta.status === 'deprecated' || undefined },
      },
    ];
  });
};

function installOf(server: Record<string, any>): string | undefined {
  for (const p of list(server.packages)) {
    if (!isPackageName(p.identifier)) continue;
    if (p.registryType === 'npm') return `npx -y ${p.identifier}`;
    if (p.registryType === 'pypi') return `uvx ${p.identifier}`;
  }
  const remote = list(server.remotes).map((r) => httpUrl(r.url)).find(Boolean);
  return remote ? `remote MCP: ${remote}` : undefined;
}
