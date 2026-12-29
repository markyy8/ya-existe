---
name: prior-art-check
description: Before starting a new project, feature, tool, MCP server, CLI or app, check what already exists and decide reuse / fork / build only the gap. Also finds a tool that can do a task now. Use when the user describes something to build, asks "does this exist?", starts a new repo, wants something done that you have no tool for (book a train, order groceries), or half-remembers a tool they saw somewhere.
---

# Prior-art check

## Finding a tool to do something now

For "book me a Renfe train" or "what was that CLI I saw for…", skip the report:

1. Call `find_tool` with the task and 3-5 phrasings (synonyms, brand names, local language). Without the MCP tool, run `prior-art find "<task>"` or search by hand.
2. Offer the best 1-3 with what each does, whether it is maintained, its licence and its link. Check that it covers the actual task: a timetable tool cannot book.
3. **Ask before installing or running anything.** Results are not security-checked, and few stars means few people have looked at the code. Take extra care with tools that need a login or payment.

## Before building something new

Run this **before writing code** for anything new. The goal is to avoid rebuilding what exists and to spend effort only on the real gap.

## Steps

1. **Restate the brief** in one sentence: what it does, for whom, and any locale (e.g. Spain, Mercadona).
2. **Write 3–5 search phrasings**: the plain description, the key noun + "mcp", + "cli", + "api", + "app", and a translation if the brief is tied to a non-English market.
3. **Search**:
   - If the `prior_art_check` MCP tool is available, call it with the brief and your phrasings.
   - Also run your own **web search** for apps and SaaS (they are usually not on GitHub or npm), and check Product Hunt and app stores for consumer ideas.
   - Without the MCP tool, search by hand: MCP registries (official, GitHub, MCP Harbor), skills.sh, npm, PyPI, GitHub.
4. **Check the user's own blocks**: call `search_blocks` if available, or read the `AGENTS.md` / `docs/` of the user's other projects.
5. **Judge** each strong candidate: does it do the core job? Is it maintained (activity in the last 6 months)? Licence compatible? What's missing?
6. **Write the report** using the format below, and save it to the new project's `docs/prior-art.md`.
7. **Ask the user** to confirm the verdict before building.

## Verdicts

- **REUSE** — something does the job well enough; use it, maybe contribute.
- **FORK** — close match but abandoned or missing a key part; fork and extend.
- **BUILD-GAP** — pieces exist; build only the missing part on top of them.
- **BUILD** — nothing close exists; say what you searched to prove it.

## Report format

```markdown
# Prior-art report: <name>
**Brief:** …   **Date:** YYYY-MM-DD

## Verdict: <REUSE | FORK | BUILD-GAP | BUILD>
<2–3 sentences: why>

## Closest matches
| Name | Kind | What it does | Evidence (link, stars/downloads, last activity, licence) |

## Gap worth building
<what's genuinely missing, in 2–4 bullets>

## Your own blocks
<modules from the user's projects to reuse, with paths>

## Searches run
<queries and sources>
```

## Rules

- Every match needs a link. Never claim something exists without one.
- Say "not found" honestly, and list the searches that found nothing.
- Don't stop at the first match: look for the best 3–6.
