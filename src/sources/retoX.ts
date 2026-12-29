/** Projects from El Reto X, a Spanish contest. People to talk to, so they never mix with things to install. */
import type { FetchJson } from '../core/http.ts';
import { inTime } from '../core/inTime.ts';
import { waysFor } from '../core/score.ts';
import { clean } from '../core/text.ts';
import { KINDS, RETO_X_STATUS, type RetoXProject } from '../core/types.ts';
import { ownFile } from './ownFile.ts';
import { COMMAND, httpUrl, list, rec, repoUrl, str } from './shared.ts';

export const RETO_X = 'https://elretox.com/participantes';
export const NOTES_FILE = 'community/retox.json';

/** `slug` tells which project is which; `summaryEn` and `tags` only help to find it. */
export type RetoXEntry = RetoXProject & { slug: string; summaryEn?: string; tags?: string[] };

/** What the page and our notes share. Undefined if something basic is missing. */
function basics(raw: unknown): RetoXEntry | undefined {
  const p = rec(raw);
  const slug = clean(p.slug, 100);
  const name = clean(p.name, 100);
  const user = clean(p.user, 40).replace(/^@/, '');
  const summary = clean(p.summary);
  if (!slug || !name || !summary || !/^\w{1,20}$/.test(user)) return undefined;
  const post = httpUrl(p.post) ?? (/^\d+$/.test(p.id) ? `https://x.com/${user}/status/${p.id}` : RETO_X);
  return { slug, name, user, summary, post, url: httpUrl(p.url) ?? post };
}

/** The page carries its data in a JSON script tag. Keeps only the few public fields we show. */
export function readPage(html: string): RetoXEntry[] {
  const data = html.match(/<script[^>]*\bid="data"[^>]*>([\s\S]*?)<\/script>/)?.[1];
  const found = list(rec(JSON.parse(data ?? 'null')).projects)
    .map(basics)
    // Entries called x-<number> are quotes of somebody's post, not projects.
    .filter((p) => p !== undefined && !/^x-\d+$/.test(p.slug));
  if (!found.length) throw new Error('no projects in the page');
  return found as RetoXEntry[];
}

/** What somebody found out about a project that the page does not say, such as its code and licence. */
export function readNotes(data: unknown[]): RetoXEntry[] {
  return data.flatMap((raw): RetoXEntry[] => {
    const entry = basics(raw);
    if (!entry) return [];
    const p = rec(raw);
    const repo = httpUrl(p.repo);
    const license = clean(p.license, 60) || undefined;
    const status = RETO_X_STATUS.find((s) => s === p.status);
    const ready = status === undefined || status === 'disponible';
    const install = ready && COMMAND.test(p.install) ? str(p.install) : undefined;
    // Some have only a post so far, so there is nothing to open yet.
    const site = [entry.post, repo].includes(entry.url) ? undefined : entry.url;
    const kinds = site ? KINDS.filter((k) => k === p.kind) : [];
    return [{
      ...entry,
      ...(repo && { repo }),
      ...(license && { license }),
      ...(install && { install }),
      ...(status && { status }),
      ...(typeof p.agent === 'boolean' && { agent: p.agent }),
      // Its code may be open before the thing itself works.
      ways: waysFor({ kinds, install, homepage: site, repoUrl: repoUrl(repo), evidence: { license } })
        .filter((way) => ready || way !== 'use'),
      summaryEn: clean(p.summaryEn) || undefined,
      tags: list(p.tags).slice(0, 20).map((t) => clean(t, 40)),
    }];
  });
}

/** Our notes first, then whatever is newer on the page. Either one is enough on its own. */
export async function retoXEntries(fetchJson: FetchJson, patience?: number): Promise<RetoXEntry[]> {
  const page = inTime(fetchJson(RETO_X, {}, readPage), patience);
  const [notes, live] = await Promise.all([
    ownFile(NOTES_FILE, fetchJson).then(readNotes),
    page.catch((): unknown => undefined),
  ]);
  if (!notes.length && !live) await page;
  const known = new Set(notes.map((p) => p.slug));
  return [...notes, ...(list(live) as RetoXEntry[]).filter((p) => !known.has(p.slug))];
}
