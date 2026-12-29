#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { Command, InvalidArgumentError, Option } from 'commander';
import { HttpCache } from '../core/cache.ts';
import { check, type Deps, findTool, searchSource } from '../core/check.ts';
import { createFetcher } from '../core/http.ts';
import { langOf, systemLang } from '../core/lang.ts';
import { plainText } from '../core/text.ts';
import { type Kind, KINDS, SOURCES, type SourceName } from '../core/types.ts';
import { hasLocalModel, localEmbedder } from '../library/embed.ts';
import { Library } from '../library/index.ts';
import { blocksText, candidatesText, checkText, findText } from './text.ts';

const deps = (): Deps & { library: Library } => ({
  fetchJson: createFetcher(),
  library: new Library(),
  // Never start a 120 MB download because of a search. The web and the library do that when asked to.
  meaning: async () =>
    hasLocalModel() ? { embed: await localEmbedder(), model: 'local', store: new HttpCache() } : undefined,
});
const print = (data: unknown, text: string, json?: boolean) => console.log(json ? JSON.stringify(data, null, 2) : text);
const collect = (v: string, all: string[] = []) => [...all, v];
const toInt = (v: string) => {
  const n = Number(v);
  if (!Number.isInteger(n) || n < 1) throw new InvalidArgumentError('Use a whole number above 0.');
  return n;
};
const phrase = (v: string) => {
  const text = plainText(v);
  if (text.length < 3) {
    throw new InvalidArgumentError('Describe it in a few words, in quotes: "app to split expenses with friends".');
  }
  return text;
};
const kindOption = () => new Option('-k, --kind <kinds...>', 'only these kinds').choices(KINDS);

type Opts = { also?: string[]; kind?: Kind[]; limit?: number; json?: boolean };
const asked = (idea: string, o: Opts) => ({ lang: langOf(idea, systemLang()), rephrased: !!o.also });
const toOptions = (o: Opts, limit: number) => ({ phrasings: o.also, kinds: o.kind, limit: o.limit ?? limit });

const program = new Command('ya-existe').description('Check what already exists before you build').version('0.2.2')
  .showHelpAfterError('Try: ya-existe check "app to split expenses with friends"');

program
  // The default, so `npx ya-existe "my idea"` works too.
  .command('check', { isDefault: true })
  .description('what exists for an idea, plus your own reusable parts')
  .argument('<brief>', 'one sentence describing what you want to build', phrase)
  .option('-a, --also <phrasing>', 'another way to say it (repeatable)', collect)
  .addOption(kindOption())
  .option('-n, --limit <n>', 'how many results', toInt)
  .option('--json', 'machine-readable output')
  .action(async (brief: string, o: Opts) => {
    const r = await check(brief, toOptions(o, 6), deps());
    print(r, checkText(r, asked(brief, o)), o.json);
  });

program
  .command('find')
  .description('a tool that can do a task right now')
  .argument('<task>', 'for example "book a Renfe train"', phrase)
  .option('-a, --also <phrasing>', 'another way to say it (repeatable)', collect)
  .addOption(kindOption())
  .option('-n, --limit <n>', 'how many results', toInt)
  .option('--json', 'machine-readable output')
  .action(async (task: string, o: Opts) => {
    const r = await findTool(task, toOptions(o, 4), { fetchJson: createFetcher() });
    print(r, findText(r, asked(task, o)), o.json);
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
  const { block, ready } = await new Library().add(path);
  console.log(`Added ${block.name} (${block.id}) with ${block.modules.length} parts.`);
  const warning = await ready;
  if (warning) console.log(`Note: ${warning}`);
});
library.command('list').description('what is indexed').action(() => {
  const all = new Library().list();
  console.log(all.map((b) => `${b.id}  ${b.modules.length} parts  ${b.path}\n  ${b.summary}`).join('\n') || 'Empty. Add one with: ya-existe library add <path>');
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
    const server = createApi(deps());
    server.on('error', (e: NodeJS.ErrnoException) => {
      const busy = `Port ${o.port} is in use. Try: ya-existe serve --port ${o.port + 1}`;
      console.error(`Error: ${e.code === 'EADDRINUSE' ? busy : e.message}`);
      process.exitCode = 1;
    });
    server.listen(o.port, '127.0.0.1', () => console.log(`Listening on http://127.0.0.1:${o.port}`));
  });

program.parseAsync().catch((e: Error) => {
  const locked = /database is locked|unable to open database/.test(e.message);
  const advice = locked ? '. Close other ya-existe processes, or set PRIOR_ART_HOME to another folder.' : '';
  console.error(`Error: ${e.message}${advice}`);
  process.exitCode = 1;
});
