# ¿Ya existe? (npm: prior-art-check) — agent instructions

Checks what already exists before someone builds, from a CLI, an MCP server and a website in Spanish. It queries existing catalogues; it is not another registry. Read `docs/arquitectura.md` before changing the core.

Before finishing a change run `npm test`, `npm run typecheck` and `npm run lint`.

## Rules

- **No LLM calls inside the tool.** It gathers and scores candidates; the calling agent does the reasoning.
- **Every candidate carries evidence**: URL, source, stars or downloads, last activity, licence.
- **Respect source limits**: official APIs where they exist, 24 h cache, back off on 429s, clear User-Agent.
- Code is tidy and easy to review: one responsibility per file, no dead or repeated code, comments only for the why.
- Mark unverified API endpoints as such.
- Tests run offline with `fixtures/responses.json`. `npm run record` refreshes it.
- User-facing text on the website is in Spanish.
