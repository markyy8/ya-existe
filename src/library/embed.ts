import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { homeDir } from '../core/home.ts';

export type Embed = (texts: string[]) => Promise<Float32Array[]>;

export const MODEL = 'Xenova/paraphrase-multilingual-MiniLM-L12-v2';

/** Whether using the model needs no download. The folder alone may be from one that was cut short. */
export const hasLocalModel = () => existsSync(join(homeDir(), 'models', MODEL, 'onnx', 'model_quantized.onnx'));

let loading: Promise<Embed> | undefined;

/** Local sentence model. Downloads once (about 120 MB) into the ya-existe home, then runs offline. */
export function localEmbedder(): Promise<Embed> {
  loading ??= (async () => {
    const hf = await import('@huggingface/transformers');
    hf.env.cacheDir = join(homeDir(), 'models');
    const run = await hf.pipeline('feature-extraction', MODEL, { dtype: 'q8' });
    return async (texts: string[]) => {
      const vectors: Float32Array[] = [];
      for (let i = 0; i < texts.length; i += 32) {
        const out = await run(texts.slice(i, i + 32), { pooling: 'mean', normalize: true });
        vectors.push(...(out.tolist() as number[][]).map((v) => Float32Array.from(v)));
      }
      return vectors;
    };
  })();
  loading.catch(() => (loading = undefined));
  return loading;
}
