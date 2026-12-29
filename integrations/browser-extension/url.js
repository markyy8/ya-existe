export const SITE_URL = 'https://yaexiste.markyy.dev/';
const MAX_IDEA_LENGTH = 200;

export function buildSearchUrl(selectionText, baseUrl = SITE_URL) {
  const normalized = String(selectionText ?? '').replace(/\s+/g, ' ').trim();
  if (!normalized) return null;

  // Match the 200-character limit of web/worker.ts so the page searches immediately.
  let idea = normalized;
  if (idea.length > MAX_IDEA_LENGTH) {
    const cut = idea.slice(0, MAX_IDEA_LENGTH);
    const lastSpace = cut.lastIndexOf(' ');
    idea = (lastSpace > 40 ? cut.slice(0, lastSpace) : cut).trim();
  }

  const url = new URL(baseUrl);
  url.searchParams.set('idea', idea);
  return url.toString();
}
