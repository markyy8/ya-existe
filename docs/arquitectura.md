# Architecture

```mermaid
flowchart LR
  A[Agent in T3 Code / Claude Code / Codex] -->|skill says: check first| T[MCP server: prior_art_check]
  U[You in a terminal] --> C[CLI: prior-art check]
  T --> CORE[core: query plan · adapters · scoring · cache]
  C --> CORE
  CORE --> S1[MCP Registry adapter]
  CORE --> S2[GitHub adapter]
  CORE --> S3[npm adapter]
  CORE --> S4[PyPI adapter]
  CORE --> S5[Skills adapter<br/>skills.sh search]
  CORE --> L[(Block library<br/>SQLite + local embeddings)]
  CORE --> K[(HTTP cache<br/>SQLite, 24 h)]
  CORE -->|structured candidates| T
  T -->|agent writes report| R[docs/prior-art.md in the new project]
```

## Stack

| Part | Choice | Why |
| --- | --- | --- |
| Language | TypeScript on Node 22.13+ | Same ecosystem as MCP's main SDK and `npx` distribution |
| MCP | Official TypeScript MCP SDK, stdio transport | Works in every MCP client; remote HTTP later |
| CLI | `commander` (or `citty`) | Small, familiar |
| Storage | SQLite (built-in `node:sqlite`) in `~/.prior-art/` | Zero setup; cache + library in one file |
| Embeddings | Local model via `@huggingface/transformers` (small multilingual sentence model), compared in memory | No API key; library stays private |
| Tests | Vitest + recorded HTTP fixtures | Adapters testable offline |

## Package layout

```
src/
  core/
    plan.ts       brief → queries per source (keywords, phrasings, kinds)
    score.ts      relevance × quality × freshness → score
    types.ts      Candidate, Evidence, Block, CheckResult
    cache.ts      SQLite HTTP cache
  sources/
    mcpRegistry.ts  github.ts  npm.ts  pypi.ts  skills.ts
  library/
    index.ts      read AGENTS.md / README / docs / manifests → Block
    scan.ts  embed.ts
  mcp/server.ts   tool definitions
  http/server.ts  local read-only JSON API
  cli/index.ts    commands
skill/prior-art-check/SKILL.md
web/              site in Spanish, on the same core. server.ts runs it with local models; worker.ts on Cloudflare with Workers AI (m2m100, bge-m3)
fixtures/         recorded API responses
```

## Data model

```ts
type Candidate = {
  kind: 'mcp' | 'skill' | 'cli' | 'library' | 'repo' | 'app';
  name: string; url: string; source: string; description: string;
  evidence: { stars?: number; weeklyDownloads?: number; lastActivity?: string; license?: string; official?: boolean };
  relevance: number; quality: number; score: number;
};
type Block = { id: string; path: string; name: string; summary: string; modules: { name: string; path: string; summary: string }[]; tags: string[]; updatedAt: string };
type CheckResult = { brief: string; queries: Record<string, string[]>; candidates: Candidate[]; ownBlocks: Block[]; warnings: string[] };
```

## Scoring

- **Relevance** (0–1): keyword overlap between brief terms and name/description/topics, boosted for exact capability words (e.g. "mercadona", "mcp").
- **Quality** (0–1): log-scaled stars or weekly downloads, licence present, official/verified namespace.
- **Freshness** (0–1): 1.0 if active in the last 90 days, decaying to 0.2 at 2 years.
- **Score** = 0.6 × relevance + 0.25 × quality + 0.15 × freshness.

## Sources (verified 2026-12-26)

| Source | Endpoint | Notes |
| --- | --- | --- |
| Official MCP Registry | `GET https://registry.modelcontextprotocol.io/v0.1/servers?search=<word>&version=latest` | Matches a substring of the server **name** only, so multi-word queries return nothing. We ask word by word |
| GitHub repos | `GET https://api.github.com/search/repositories?q=<q> is:public` | Every word must match. `is:public` keeps a token from surfacing private repos |
| Skills | `GET https://skills.sh/api/search?q=<q>` | Undocumented, no token. Names and installs only, no descriptions |
| npm | `GET https://registry.npmjs.org/-/v1/search?text=<q>` | Includes weekly downloads. Bursts trigger 429s, so 3 queries per check, 2 at a time |
| PyPI | `GET https://pypi.org/pypi/<pkg>/json` | No search. We try likely names, plus GitHub repo names when the package links back to the repo |

## Where the reasoning happens

The tool returns structured candidates; **the calling agent writes the verdict**, guided by the skill. This keeps the tool free of API keys and model costs, and lets the agent combine results with its own web search (important for apps and SaaS that aren't on GitHub or npm).
