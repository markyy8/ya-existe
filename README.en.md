<div align="center">

<a href="https://yaexiste.markyy.dev">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/img/hero-en-dark.png">
    <source media="(prefers-color-scheme: light)" srcset="docs/img/hero-en-light.png">
    <img alt="¿Ya existe? Check what already exists before you build from scratch." src="docs/img/hero-en-light.png" width="100%">
  </picture>
</a>

**[Try it at yaexiste.markyy.dev](https://yaexiste.markyy.dev)** · [With your agent](#with-your-agent) · [Four outcomes](#four-outcomes) · [How it works](#how-it-works) · [Contributing](CONTRIBUTING.md) · [Español](README.md)

</div>

**Let's stop reinventing the wheel separately; we get further together.**

**¿Ya existe?** (“Does it already exist?”) queries GitHub, npm, PyPI, skills.sh, the official MCP Registry, projects from [Reto X](https://elretox.com) (a Spanish building contest) and a [community list](community/README.md) from one place so you or your coding agent can check what already exists before building. Free and open source.

### Try it in 10 seconds

- **On the web** (Spanish UI, no install): [yaexiste.markyy.dev](https://yaexiste.markyy.dev)
- **With Claude Code** (nothing else to install):
  ```bash
  claude mcp add --scope user --transport http ya-existe https://yaexiste.markyy.dev/mcp
  ```
- **In your terminal** (Node 22.13+):
  ```bash
  npx ya-existe "app to split expenses with friends"
  ```

<div align="center">
  <img src="docs/img/demo.gif" alt="An agent asked to build an expense-splitting app queries five catalogues, shows existing open-source matches, and offers to build on Trizum instead of starting from scratch" width="680">
</div>

## With your agent

Two ways to connect, both free and without an account:

- **Remote MCP**, `https://yaexiste.markyy.dev/mcp`: nothing to install. Searches go through our server.
- **Local MCP**, the [`ya-existe`](https://www.npmjs.com/package/ya-existe) package: runs on your computer (requires [Node.js](https://nodejs.org) 22.13+) and also searches your own projects.

### Claude Code

```bash
claude mcp add --scope user ya-existe -- npx -y ya-existe mcp
```

<details>
<summary>Remote MCP</summary>

```bash
claude mcp add --transport http --scope user ya-existe https://yaexiste.markyy.dev/mcp
```

</details>

### Codex

```bash
codex mcp add ya-existe -- npx -y ya-existe mcp
```

Codex stores this in `~/.codex/config.toml` under `[mcp_servers.ya-existe]` and shares it across the CLI and IDE extensions.

<details>
<summary>Remote MCP</summary>

```bash
codex mcp add ya-existe --url https://yaexiste.markyy.dev/mcp
```

</details>

### Cursor

Add this to `~/.cursor/mcp.json` (global) or `.cursor/mcp.json` (current project):

```json
{
  "mcpServers": {
    "ya-existe": {
      "command": "npx",
      "args": ["-y", "ya-existe", "mcp"]
    }
  }
}
```

<details>
<summary>Remote MCP</summary>

```json
{
  "mcpServers": {
    "ya-existe": {
      "url": "https://yaexiste.markyy.dev/mcp"
    }
  }
}
```

</details>

### Gemini CLI

```bash
gemini mcp add -s user ya-existe npx -- -y ya-existe mcp
```

Or add the `mcpServers` entry directly in `~/.gemini/settings.json`.

<details>
<summary>Remote MCP</summary>

```bash
gemini mcp add --transport http --scope user ya-existe https://yaexiste.markyy.dev/mcp
```

</details>

<details>
<summary>VS Code (GitHub Copilot), Claude Desktop, and other MCP clients</summary>

**VS Code** (`.vscode/mcp.json`):

```json
{
  "servers": {
    "ya-existe": {
      "type": "stdio",
      "command": "npx",
      "args": ["-y", "ya-existe", "mcp"]
    }
  }
}
```

Remote MCP in `.vscode/mcp.json`:

```json
{
  "servers": {
    "ya-existe": {
      "type": "http",
      "url": "https://yaexiste.markyy.dev/mcp"
    }
  }
}
```

**Claude Desktop** (`claude_desktop_config.json`, via *Settings → Developer → Edit Config*):

```json
{
  "mcpServers": {
    "ya-existe": {
      "command": "npx",
      "args": ["-y", "ya-existe", "mcp"]
    }
  }
}
```

**Any other MCP client:** run `npx -y ya-existe mcp` over `stdio`.

</details>

### Make your agent check automatically (skill)

Run `npx skills add markyy8/ya-existe` to install [the skill](integrations/claude-code/skills/ya-existe/SKILL.md). Your agent then checks before writing code, presents evidence, and writes a report to `docs/prior-art.md` (see [docs/ejemplo-informe.md](docs/ejemplo-informe.md)).

### More integrations

[`integrations/`](integrations/README.md) has the Claude Code plugin, install links for Cursor and VS Code, a browser extension and a GitHub Action that comments on idea issues with what already exists.

### Terminal and JSON API

```bash
# Check what exists before starting a new project
npx ya-existe "app to split expenses with friends"

# Find an existing tool to do a task right now
npx ya-existe find "book a Renfe train"

# Index your own local projects to reuse modules
npx ya-existe library add ./path-to-your-project

# Start a read-only local JSON API on http://127.0.0.1:4177
npx ya-existe serve
```

The local API serves `GET /check?q=`, `GET /find?q=`, and `GET /blocks?q=` on `127.0.0.1` only. There is also a public API: see [docs/api.md](docs/api.md).

## Four outcomes

<div align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/img/four-outcomes-dark.png">
    <source media="(prefers-color-scheme: light)" srcset="docs/img/four-outcomes-light.png">
    <img alt="Four ways forward after a check: use it as is, take a piece, fork and adapt it, or build only the gap." src="docs/img/four-outcomes-light.png" width="100%">
  </picture>
</div>

1. **Use it as is.** When an active tool already solves the problem, install it and save weeks.
2. **Take a piece.** Reuse a package, MCP server, skill, or one of your own indexed modules (`library add`).
3. **Fork and adapt it.** When a close project is missing one feature or needs a local tweak, start from there.
4. **Build only the gap.** When nothing fits, save the report (`docs/prior-art.md`, see [docs/ejemplo-informe.md](docs/ejemplo-informe.md)) and build only the missing piece.

## How it works

<div align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/img/flow-en-dark.png">
    <source media="(prefers-color-scheme: light)" srcset="docs/img/flow-en-light.png">
    <img alt="Architecture overview: input from web, MCP, CLI, or local API goes to the no-LLM core, which queries GitHub, npm, PyPI, skills.sh, MCP Registry, Reto X, the community list, and your own local library in parallel, returning ranked candidates with evidence." src="docs/img/flow-en-light.png" width="100%">
  </picture>
</div>

- **No LLM calls inside the core.** `ya-existe` generates queries per source, queries catalogues in parallel, caches responses locally for 24 hours, and ranks candidates by relevance, usage, freshness, and licence. The calling agent (or you) does the reasoning.
- **Evidence on every result.** Direct URL, source, stars or weekly downloads, last activity, and licence.
- **Good to know:**
  - Results are not security-audited: inspect repositories before installing anything.
  - Does not cover closed commercial apps or app stores.
  - No API keys required. Search terms are sent to public catalogues, so avoid confidential text. Setting `GITHUB_TOKEN` raises GitHub search rate limits (sent only to GitHub).

Full architecture notes live in [docs/arquitectura.md](docs/arquitectura.md).

## Contributing

Issues and pull requests in English or Spanish are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md) (in Spanish) or jump straight into:

- [Report a search that misses something](https://github.com/markyy8/ya-existe/issues/new?template=busqueda-que-falla.yml)
- [Suggest a tool for the community catalogue](https://github.com/markyy8/ya-existe/issues/new?template=proponer-herramienta.yml)
- [Suggest a new catalogue source](https://github.com/markyy8/ya-existe/issues/new?template=proponer-catalogo.yml)
- [Good first issues](https://github.com/markyy8/ya-existe/issues?q=is%3Aissue+is%3Aopen+label%3A%22good+first+issue%22)

## License

[MIT](LICENSE). The Bricolage Grotesque typeface used on the site and graphics has [its own license](web/public/bricolage-LICENSE.txt).
