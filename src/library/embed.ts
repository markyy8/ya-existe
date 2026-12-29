import { join } from 'node:path';
import { homeDir } from '../core/home.ts';

export type Embed = (texts: string[]) => Promise<Float32Array[]>;

export const MODEL = 'Xenova/paraphrase-multilingual-MiniLM-L12-v2';

let loading: Promise<Embed> | undefined;

/** Local sentence model. Downloads once (about 120 MB) into the prior-art home, then runs offline. */
export function localEmbedder(): Promise<Embed> {
  loading ??= (async () => {
    const hf = await import('@huggingface/transformers');
    hf.env.cacheDir = join(homeDir(), 'models');
    const run = await hf.pipeline('feature-extraction', MODEL, { dtype: 'q8' });
    return async (texts: string[]) => {
      const out = await run(texts, { pooling: 'mean', normalize: true });
      return (out.tolist() as number[][]).map((v) => Float32Array.from(v));
    };
  })();
  loading.catch(() => (loading = undefined));
  return loading;
}
