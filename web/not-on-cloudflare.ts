/** Stands in for the modules only the local version uses (see `alias` in wrangler.jsonc). */
export class DatabaseSync {}
export const env = {};
export const pipeline = () => {
  throw new Error('not available on Cloudflare');
};
