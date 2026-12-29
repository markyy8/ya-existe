import { readFileSync } from 'node:fs';
import type { FetchJson } from '../src/core/http.ts';

const responses: Record<string, unknown> = JSON.parse(
  readFileSync(new URL('../fixtures/responses.json', import.meta.url), 'utf8'),
);

/** Replays recorded responses. Anything not recorded behaves like "not found". */
export const replay: FetchJson = async (url) => responses[url] ?? undefined;
