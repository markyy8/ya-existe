/** The MCP server over HTTP, for clients that connect to a URL instead of installing anything. Keeps no session. */
import {
  WebStandardStreamableHTTPServerTransport as HttpTransport,
} from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js';
import type { Deps } from '../src/core/check.ts';
import { createServer } from '../src/mcp/server.ts';

const MAX_BODY = 16_384;
const HOW_TO = 'This is an MCP server. Add this URL to your MCP client as a remote (Streamable HTTP) server.';
export const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, POST, OPTIONS',
  'access-control-allow-headers':
    'content-type, accept, authorization, mcp-protocol-version, mcp-session-id, last-event-id',
  'access-control-max-age': '86400',
};

const refuse = (status: number, message: string, headers: Record<string, string> = {}, code = -32600) =>
  new Response(JSON.stringify({ jsonrpc: '2.0', error: { code, message }, id: null }), {
    status,
    headers: { ...CORS, 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers },
  });

/** Reads at most `max` bytes; undefined when there are more. The length header alone could lie. */
async function readBody(req: Request, max: number): Promise<string | undefined> {
  if (Number(req.headers.get('content-length')) > max) return undefined;
  const chunks: Uint8Array[] = [];
  let size = 0;
  for await (const chunk of (req.body ?? []) as AsyncIterable<Uint8Array>) {
    size += chunk.length;
    if (size > max) return undefined;
    chunks.push(chunk);
  }
  return new TextDecoder().decode(await new Blob(chunks as BlobPart[]).arrayBuffer());
}

/** `allowed` counts one search for this visitor and says whether they may make it. */
export async function handleMcp(req: Request, deps: Deps, allowed: () => Promise<boolean>): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  if (req.method !== 'POST') {
    return refuse(405, HOW_TO, { allow: 'POST, OPTIONS' });
  }
  const text = await readBody(req, MAX_BODY);
  if (text === undefined) return refuse(413, `Message too long: ${MAX_BODY} bytes at most.`);
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return refuse(400, 'The message is not valid JSON.', {}, -32700);
  }
  // One message, one search: a batch would slip past the limit.
  if (Array.isArray(body)) return refuse(400, 'Send one message per request, not a batch.');
  if ((body as { method?: unknown } | null)?.method === 'tools/call' && !(await allowed())) {
    return refuse(429, 'Too many searches. Wait a minute and try again.', { 'retry-after': '60' }, -32000);
  }

  const server = createServer(deps);
  const transport = new HttpTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
  await server.connect(transport);
  // The body is already read, so the transport gets a request without it.
  const bare = new Request(req.url, { method: 'POST', headers: req.headers });
  const res = await transport.handleRequest(bare, { parsedBody: body });
  const headers = new Headers(res.headers);
  for (const [k, v] of Object.entries(CORS)) headers.set(k, v);
  headers.set('cache-control', 'no-store');
  return new Response(res.body, { status: res.status, headers });
}
