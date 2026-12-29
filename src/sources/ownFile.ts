import { readFileSync } from 'node:fs';
import type { FetchJson } from '../core/http.ts';
import { inTime } from '../core/inTime.ts';
import { list } from './shared.ts';

const REPO = 'https://raw.githubusercontent.com/markyy8/ya-existe/main/';
export const ownUrl = (file: string) => REPO + file;

/** GitHub gets less time than a catalogue, because there is a copy at hand. */
const PATIENCE = 4_000;

/** A list kept in this repo: the latest from GitHub or, if it does not answer, the copy in the package. */
export async function ownFile(file: string, fetchJson: FetchJson): Promise<unknown[]> {
  const live = list(await inTime(fetchJson(ownUrl(file)), PATIENCE).catch(() => undefined));
  if (live.length) return live;
  try {
    return list(JSON.parse(readFileSync(new URL(`../../${file}`, import.meta.url), 'utf8')));
  } catch {
    return [];
  }
}
