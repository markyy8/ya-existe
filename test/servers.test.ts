import { request } from 'node:http';
import type { AddressInfo } from 'node:net';
import { DatabaseSync } from 'node:sqlite';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { expect, test } from 'vitest';
import { createApi } from '../src/http/server.ts';
import { Library } from '../src/library/index.ts';
import { createServer } from '../src/mcp/server.ts';
import { handleMcp } from '../web/mcp.ts';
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

const post = (body: unknown, allowed = true, method = 'POST') =>
  handleMcp(
    new Request('https://site/mcp', {
      method, headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream' },
      ...(method === 'POST' && { body: typeof body === 'string' ? body : JSON.stringify(body) }),
    }),
    { fetchJson: replay },
    async () => allowed,
  );
const call = (id: number, brief: string) => ({
  jsonrpc: '2.0', id, method: 'tools/call', params: { name: 'prior_art_check', arguments: { brief } },
});

test('remote MCP works for a real client and offers nothing personal', async () => {
  const client = new Client({ name: 'test', version: '1' });
  await client.connect(new StreamableHTTPClientTransport(new URL('https://site/mcp'), {
    fetch: (url, init) => handleMcp(new Request(url, init), { fetchJson: replay }, async () => true),
  }));
  expect((await client.listTools()).tools.map((t) => t.name).sort()).toEqual(['find_tool', 'prior_art_check']);
  const res = await client.callTool({ name: 'prior_art_check', arguments: { brief: 'mercadona mcp' } });
  expect(JSON.parse((res.content as { text: string }[])[0]!.text).candidates.length).toBeGreaterThan(0);
  await client.close();
});

test('remote MCP refuses what it should, and any page may call it', async () => {
  expect((await post(null, true, 'GET')).status).toBe(405);
  const preflight = await post(null, true, 'OPTIONS');
  expect([preflight.status, preflight.headers.get('access-control-allow-origin')]).toEqual([204, '*']);
  expect((await post('{oops')).status).toBe(400);
  expect((await post([call(1, 'gastos'), call(2, 'gastos')])).status).toBe(400);
  expect((await post(call(1, 'a'.repeat(20_000)))).status).toBe(413);
  expect((await post(call(1, 'gastos'), false)).status).toBe(429);
  expect((await post({ jsonrpc: '2.0', id: 1, method: 'tools/list' }, false)).status).toBe(200);
  expect(await (await post(call(1, 'a'.repeat(2001)))).text()).toMatch(/isError":true|"error"/);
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
