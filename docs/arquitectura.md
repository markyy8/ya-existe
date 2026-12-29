# Architecture

```mermaid
flowchart LR
  A[Agent in T3 Code / Claude Code / Codex] -->|skill says: check first| T[MCP server: prior_art_check]
  U[You in a terminal] --> C[CLI: ya-existe check]
  H[Any MCP client, by URL] --> W[Worker: /mcp and /api/idea]
  W --> CORE
  T --> CORE[core: query plan · adapters · scoring · cache]
  C --> CORE
  CORE --> S1[MCP Registry adapter]
  CORE --> S2[GitHub adapter]
  CORE --> S3[npm adapter]
  CORE --> S4[PyPI adapter]
  CORE --> S5[Skills adapter<br/>skills.sh search]
  CORE --> S6[Community list<br/>community/tools.json]
  CORE --> S7[Reto X projects<br/>elretox.com]
  CORE --> L[(Block library<br/>SQLite + local embeddings)]
  CORE --> K[(HTTP cache<br/>SQLite, 24 h)]
  CORE -->|structured candidates| T
  T -->|agent writes report| R[docs/prior-art.md in the new project]
```

## A search, step by step

1. `web/idea.ts`, `mcp/server.ts` or `cli/index.ts` reads the idea and checks its length.
2. If it is in Spanish, it is translated (`web/translate.ts`). `?en=` skips this step.
3. `core/plan.ts` turns it into a few queries per source. `core/text.ts` tells names from ordinary words, `ecosystem.ts` leaves out catalogues that cannot have it and `rival.ts` spots "a clone of X".
4. `core/check.ts` asks every adapter in `sources/` at once, and Reto X apart.
5. `core/score.ts` merges duplicates, scores them and says what can be done with each.
6. On the site, `web/order.ts` sorts them again by meaning. The terminal and the MCP keep the order of step 5.

## Stack

| Part | Choice | Why |
| --- | --- | --- |
| Language | TypeScript on Node 22.13+ | Same ecosystem as MCP's main SDK and `npx` distribution |
| MCP | Official TypeScript MCP SDK, stdio transport on your machine, stateless Streamable HTTP in the Worker | The same `createServer`. Without a library it offers only `prior_art_check` and `find_tool` |
| CLI | `commander` (or `citty`) | Small, familiar |
| Storage | SQLite (built-in `node:sqlite`) in `~/.prior-art/` | Zero setup; cache + library in one file |
| Embeddings | Local model via `@huggingface/transformers` (small multilingual sentence model), compared in memory | No API key; library stays private |
| Tests | Vitest + recorded HTTP fixtures | Adapters testable offline |

## Package layout

```
src/
  core/
    plan.ts       brief → queries per source (keywords, phrasings, kinds)
    text.ts  fold.ts  places.ts  words of an idea: which are names, which are filler
    ecosystem.ts  the programming language asked for
    rival.ts      "a clone of X", "like X"
    purchase.ts   who buys or books, and not only looks up
    score.ts      relevance × quality × freshness → score
    types.ts      Candidate, Evidence, Block, CheckResult
    lang.ts       is this text Spanish or English?
    report.ts     terminal text, in both languages
    cache.ts      SQLite HTTP cache
  sources/
    mcpRegistry.ts  github.ts  npm.ts  pypi.ts  skills.ts
    community.ts  community/tools.json: schema, checks, adapter
    retoX.ts      reads elretox.com and picks similar projects
  library/
    index.ts      read AGENTS.md / README / docs / manifests → Block
    scan.ts  embed.ts
  mcp/server.ts   tool definitions
  http/server.ts  local read-only JSON API
  cli/index.ts    commands
integrations/claude-code/skills/ya-existe/SKILL.md  what the agent follows
web/              site in Spanish, on the same core. server.ts runs it with local models; worker.ts on Cloudflare with Workers AI (m2m100, bge-m3)
                  mcp.ts is the remote MCP, translate.ts the way ideas are translated
community/        tools.json, the list anyone can add to
scripts/measure.ts  scores the results for the ideas in fixtures/ideas.json
fixtures/         recorded API responses
```

## Data model

```ts
type Candidate = {
  kind: 'mcp' | 'skill' | 'cli' | 'library' | 'repo' | 'app' | 'api';
  ways: ('use' | 'part' | 'fork')[];
  name: string; url: string; source: string; description: string;
  evidence: { stars?: number; weeklyDownloads?: number; lastActivity?: string; license?: string; official?: boolean; checked?: string };
  relevance: number; quality: number; score: number;
};
type Block = { id: string; path: string; name: string; summary: string; modules: { name: string; path: string; summary: string }[]; tags: string[]; updatedAt: string };
type RetoXProject = { name: string; user: string; url: string; summary: string; post: string; repo?: string; license?: string; install?: string; agent?: boolean; status?: string; ways?: Way[] };
type CheckResult = { brief: string; queries: Record<string, string[]>; candidates: Candidate[]; retoX?: RetoXProject[]; ownBlocks: Block[]; incomplete: string[]; warnings: string[] };
```

## Scoring

- **Relevance** (0–1): keyword overlap between brief terms and name/description/topics, boosted for exact capability words (e.g. "mercadona", "mcp").
- **Quality** (0–1): log-scaled stars or weekly downloads, licence present, official/verified namespace.
- **Freshness** (0–1): 1.0 if active in the last 90 days, decaying to 0.2 at 2 years.
- **Score** = 0.6 × relevance + 0.25 × quality + 0.15 × freshness, plus 0.15 if the idea is to buy or book and the tool says it does. "No compra billetes" does not count.

The site can compare meanings, so `web/order.ts` has its own formula. Popularity counts there only as far as the result fits. `close` also needs a project that is alive.

## Ways forward

A check ends in one of four: use it as it is, reuse a part, fork and adapt it, or build only what is missing. `waysFor` in `score.ts` works out the first three from facts: `use` needs something to install or open and a project that is not archived; `part` and `fork` need an open licence. An empty list means "learn from it". It is a hint, and the agent still judges.

## Ideas in Spanish

Most catalogues are in English, so the site and the remote MCP translate first. Three rules, none of them a list of terms:

- **Translate inside a sentence.** The models guess with loose words: "repetición espaciada" alone gives "spatial repetition". `translateIdea` sends "Quiero una aplicación para repetición espaciada." and takes the frame off afterwards.
- **Search in Spanish too, without the verb.** Catalogues want every word to match and no project says "encontrar". This also saves words the translation gets wrong, such as "pádel".
- **Skip empty repos.** No description and at most one star leaves nothing to judge.

`npm run measure` runs the ideas in `fixtures/ideas.json` and says how many of the first five results are on topic. Add a URL to measure a running site: `npm run measure -- http://127.0.0.1:8787`. The word lists are a rough check, so read the results as well.

## Reto X

`retoX.ts` reads the JSON inside elretox.com/participantes once a day and keeps name, user, summary and links. Those are people to talk to, so they travel in their own `retoX` field and never among the candidates. `community/retox.json` adds what we found out about each one: code, licence, install command and `status`. Its entries win, and the page adds newer projects. Only what is `disponible` can be offered for use. If both fail, the field is missing, `incomplete` says `reto-x` and nothing else is affected.

A project's score is the similarity of meaning plus 0.4 × the share of the idea's words it contains. Rare words count more, and actions count half. Meaning alone is not enough: right answers score as low as unrelated ones. Cutoffs differ by model, and without a model only words count. The CLI uses the local model only if it is already downloaded.

## Community list

`community/tools.json` holds tools that searches miss. `readTools` checks each entry and `npm test` fails if one is wrong; see [community/README.md](../community/README.md). Installed copies read it from GitHub with the 24 h cache, and fall back to the copy in the package.

## GitHub limits

Without a token GitHub allows 10 searches a minute, so each check makes 3; with `GITHUB_TOKEN`, 5. The second one is short and asks for `stars:>10`, because GitHub's own order buries projects in use.

## When a source fails

Each query has 8 seconds. After that the rest goes out, and `incomplete` lists the sources that are missing. In the Worker, what the catalogues answer stays in Cloudflare's cache for a day.

## Sources (verified 2026-12-26)

| Source | Endpoint | Notes |
| --- | --- | --- |
| Official MCP Registry | `GET https://registry.modelcontextprotocol.io/v0.1/servers?search=<word>&version=latest` | Matches a substring of the server **name** only, so multi-word queries return nothing. We ask word by word |
| GitHub repos | `GET https://api.github.com/search/repositories?q=<q> is:public` | Every word must match. `is:public` keeps a token from surfacing private repos |
| Skills | `GET https://skills.sh/api/search?q=<q>` | Undocumented, no token. Names and installs only, no descriptions |
| npm | `GET https://registry.npmjs.org/-/v1/search?text=<q>` | Includes weekly downloads. Bursts trigger 429s, so 3 queries per check, 2 at a time |
| PyPI | `GET https://pypi.org/pypi/<pkg>/json` | No search. We try likely names, plus GitHub repo names when the package links back to the repo |
| Reto X | `GET https://elretox.com/participantes` | A page, not an API: its JSON may change without notice. Quotes of posts (`x-<number>`) are left out |
| Community list | `GET https://raw.githubusercontent.com/markyy8/ya-existe/main/community/tools.json` | Ours. Read whole |

## Where the reasoning happens

The tool returns structured candidates; **the calling agent writes the verdict**, guided by the skill. This keeps the tool free of API keys and model costs, and lets the agent combine results with its own web search (important for apps and SaaS that aren't on GitHub or npm).
