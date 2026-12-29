import { request } from 'node:http';
import type { AddressInfo } from 'node:net';
import { DatabaseSync } from 'node:sqlite';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { expect, test } from 'vitest';
import { createApi } from '../src/http/server.ts';
import { Library } from '../src/library/index.ts';
import { createServer } from '../src/mcp/server.ts';
import { replay } from './fixtures.ts';

const deps = () => ({
  fetchJson: replay,
  library: new Library(new DatabaseSync(':memory:'), () => Promise.reject(new Error('no model'))),
});

test('MCP client can list the tools and run a check', async () => {
  const [a, b] = InMemoryTransport.createLinkedPair();
  const client = new Client({ name: 'test', version: '1' });
  await Promise.all([createServer(deps()).connect(a), client.connect(b)]);
  const names = (await client.listTools()).tools.map((t) => t.name).sort();
  expect(names).toEqual(['add_block', 'find_tool', 'prior_art_check', 'save_report', 'search_blocks', 'search_sources']);
  const res = await client.callTool({ name: 'prior_art_check', arguments: { brief: 'mercadona mcp' } });
  const data = JSON.parse((res.content as { text: string }[])[0]!.text);
  expect(data.candidates.some((c: { name: string }) => /mercadona-mcp/.test(c.name))).toBe(true);
  await client.close();
});

test('HTTP API answers locally and refuses other hosts', async () => {
  const server = createApi(deps());
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  const { port } = server.address() as AddressInfo;
  const status = (path: string, host = `127.0.0.1:${port}`) =>
    new Promise<number>((resolve, reject) => {
      request({ port, path, host: '127.0.0.1', headers: { host } }, (res) => {
        res.resume();
        resolve(res.statusCode!);
      }).on('error', reject).end();
    });
  try {
    expect(await status('/find?q=mercadona+mcp')).toBe(200);
    expect(await status('/find')).toBe(400);
    expect(await status('/nope')).toBe(404);
    expect(await status('/find?q=x', 'evil.example')).toBe(403);
  } finally {
    server.close();
  }
});
