import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import { check, type Deps, findTool, searchSource } from '../core/check.ts';
import { saveReport } from '../core/report.ts';
import { plainText } from '../core/text.ts';
import { KINDS, SOURCES } from '../core/types.ts';
import { FIND_TOOL, INSTRUCTIONS, PHRASINGS, PRIOR_ART_CHECK, UNTRUSTED } from './descriptions.ts';

const text = z.string().max(2000).overwrite(plainText).min(3);
const phrasings = z.array(z.string().max(200)).max(5).optional().describe(PHRASINGS);
const kinds = z.array(z.enum(KINDS)).max(KINDS.length).optional()
  .describe('Only return these kinds. Leave out for all.');
const limit = z.number().int().min(1).max(50).optional();

const json = (data: unknown) => ({ content: [{ type: 'text' as const, text: JSON.stringify(data) }] });

/** Without a library (the public server), only the tools that need nothing of the user's are offered. */
export function createServer(deps: Deps): McpServer {
  const about = { name: 'ya-existe', title: '¿Ya existe?', version: '0.2.0' };
  const server = new McpServer(about, { instructions: INSTRUCTIONS });
  const { library } = deps;
  const remote = { readOnlyHint: true, openWorldHint: true };

  server.registerTool(
    'prior_art_check',
    {
      title: 'Check what already exists',
      description: PRIOR_ART_CHECK,
      inputSchema: {
        brief: text.describe('One sentence: what it does, for whom, any country or brand'),
        phrasings,
        kinds,
        limit,
      },
      annotations: remote,
    },
    async ({ brief, ...options }) => json(await check(brief, options, deps)),
  );

  server.registerTool(
    'find_tool',
    {
      title: 'Find a tool that does a task',
      description: FIND_TOOL,
      inputSchema: { task: text, phrasings, kinds, limit },
      annotations: remote,
    },
    async ({ task, ...options }) => json(await findTool(task, options, deps)),
  );

  if (!library) return server;

  server.registerTool(
    'search_sources',
    {
      description: `Search one source directly, for follow-ups. mcp-registry takes one word; pypi takes an exact package name. ${UNTRUSTED}`,
      inputSchema: { query: z.string().min(1).max(200), source: z.enum(SOURCES) },
      annotations: remote,
    },
    async ({ query, source }) => json(await searchSource(source, query, deps)),
  );

  server.registerTool(
    'search_blocks',
    {
      description: "Search the user's own past projects and reusable modules.",
      inputSchema: { query: z.string().min(2).max(500), limit },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ query, limit: n }) => json(await library.search(query, n)),
  );

  server.registerTool(
    'add_block',
    {
      description: "Index one of the user's project folders into their local library. Stores names and summaries, not source code.",
      inputSchema: { path: z.string().min(1) },
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    },
    async ({ path }) => {
      const { block, ready } = await library.add(path);
      ready.catch((e: Error) => console.error(`Vectors of ${block.id}: ${e.message}`));
      const note = 'Saved. It can be found by keyword now, and by meaning once the local model has read it.';
      return json({ id: block.id, name: block.name, summary: block.summary, modules: block.modules.length, note });
    },
  );

  server.registerTool(
    'save_report',
    {
      description: 'Save the finished ya-existe report to docs/prior-art.md in a project.',
      inputSchema: {
        project_path: z.string().min(1),
        markdown: z.string().min(1).max(200_000),
        overwrite: z.boolean().optional().describe('Replace an existing report. Ask the user first.'),
      },
      annotations: { readOnlyHint: false, destructiveHint: true, openWorldHint: false },
    },
    async ({ project_path, markdown, overwrite }) => json({ saved: saveReport(project_path, markdown, overwrite) }),
  );

  return server;
}

export async function serveStdio(deps: Deps) {
  await createServer(deps).connect(new StdioServerTransport());
}
