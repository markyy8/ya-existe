#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { Command, InvalidArgumentError, Option } from 'commander';
import { check, type Deps, findTool, searchSource } from '../core/check.ts';
import { createFetcher } from '../core/http.ts';
import { blocksText, candidatesText, checkText } from '../core/report.ts';
import { type Kind, KINDS, SOURCES, type SourceName } from '../core/types.ts';
import { Library } from '../library/index.ts';

const deps = (): Deps & { library: Library } => ({ fetchJson: createFetcher(), library: new Library() });
const print = (data: unknown, text: string, json?: boolean) => console.log(json ? JSON.stringify(data, null, 2) : text);
const collect = (v: string, all: string[] = []) => [...all, v];
const toInt = (v: string) => {
  const n = Number(v);
  if (!Number.isInteger(n) || n < 1) throw new InvalidArgumentError('Use a whole number above 0.');
  return n;
};
const kindOption = () => new Option('-k, --kind <kinds...>', 'only these kinds').choices(KINDS);

type Opts = { also?: string[]; kind?: Kind[]; limit?: number; json?: boolean };
const toOptions = (o: Opts) => ({ phrasings: o.also, kinds: o.kind, ...(o.limit && { limit: o.limit }) });

const program = new Command('prior-art').description('Check what already exists before you build').version('0.1.1');

program
  .command('check')
  .description('what exists for an idea, plus your own reusable parts')
  .argument('<brief>', 'one sentence describing what you want to build')
  .option('-a, --also <phrasing>', 'another way to say it (repeatable)', collect)
  .addOption(kindOption())
  .option('-n, --limit <n>', 'how many results', toInt)
  .option('--json', 'machine-readable output')
  .action(async (brief: string, o: Opts) => {
    const r = await check(brief, toOptions(o), deps());
    print(r, checkText(r), o.json);
  });

program
  .command('find')
  .description('a tool that can do a task right now')
  .argument('<task>', 'for example "book a Renfe train"')
  .option('-a, --also <phrasing>', 'another way to say it (repeatable)', collect)
  .addOption(kindOption())
  .option('-n, --limit <n>', 'how many results', toInt)
  .option('--json', 'machine-readable output')
  .action(async (task: string, o: Opts) => {
    const r = await findTool(task, toOptions(o), { fetchJson: createFetcher() });
    const notes = r.warnings.map((w) => `Note: ${w}`).join('\n');
    print(r, [candidatesText(r.tools) || 'No tool found for that.', notes].filter(Boolean).join('\n\n'), o.json);
  });

program
  .command('search')
  .description('search one source directly')
  .argument('<query>')
  .addOption(new Option('-s, --source <source>').choices(SOURCES).default('github'))
  .option('--json', 'machine-readable output')
  .action(async (query: string, o: { source: SourceName; json?: boolean }) => {
    const r = await searchSource(o.source, query, { fetchJson: createFetcher() });
    print(r, candidatesText(r) || 'Nothing found.', o.json);
  });

const library = program.command('library').description('your own projects and reusable parts');
library.command('add').argument('<path>', 'project folder').description('index a project').action(async (path: string) => {
  const { block, warning } = await new Library().add(path);
  console.log(`Added ${block.name} (${block.id}) with ${block.modules.length} parts.`);
  if (warning) console.log(`Note: ${warning}`);
});
library.command('list').description('what is indexed').action(() => {
  const all = new Library().list();
  console.log(all.map((b) => `${b.id}  ${b.modules.length} parts  ${b.path}\n  ${b.summary}`).join('\n') || 'Empty. Add one with: prior-art library add <path>');
});
library.command('search').argument('<query>').description('search your own parts').action(async (query: string) => {
  const { matches, warning } = await new Library().search(query);
  console.log(blocksText(matches) || 'No match in your projects.');
  if (warning) console.log(`Note: ${warning}`);
});
library.command('import').argument('<file>', 'JSON array of blocks').description('import blocks from a file').action(async (file: string) => {
  const blocks = JSON.parse(readFileSync(file, 'utf8'));
  const warning = await new Library().import(blocks);
  console.log(`Imported ${blocks.length} projects.`);
  if (warning) console.log(`Note: ${warning}`);
});
library.command('remove').argument('<id>').description('forget a project (its files are not touched)').action((id: string) => {
  if (!new Library().remove(id)) throw new Error(`No project called ${id}`);
  console.log(`Removed ${id}.`);
});

program.command('mcp').description('run as an MCP server over stdio').action(async () => {
  const { serveStdio } = await import('../mcp/server.ts');
  await serveStdio(deps());
});

program
  .command('serve')
  .description('run a read-only JSON API on this machine')
  .option('-p, --port <port>', 'port', toInt, 4177)
  .action(async (o: { port: number }) => {
    const { createApi } = await import('../http/server.ts');
    createApi(deps()).listen(o.port, '127.0.0.1', () => console.log(`Listening on http://127.0.0.1:${o.port}`));
  });

program.parseAsync().catch((e: Error) => {
  console.error(`Error: ${e.message}`);
  process.exitCode = 1;
});
