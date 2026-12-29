import { join } from 'node:path';
import { homeDir } from '../src/core/home.ts';

export type Translate = (text: string) => Promise<string>;

const SPANISH = /[ñ¿¡áéíóú]|\b(el|la|los|las|un|una|de|del|para|que|con|en|mi|tu|por|sin|y|entre|como|quiero)\b/i;
const ENGLISH = /\b(the|an|to|for|with|of|that|and|my|your|from|which|how)\b/i;

/** Short ideas like "gestor gastos" carry no marker words. This site is in Spanish, so those count as Spanish. */
export const needsTranslation = (text: string) => SPANISH.test(text) || !ENGLISH.test(text);

let loading: Promise<Translate> | undefined;

/** Local Spanish to English model (Apache-2.0, about 115 MB). Most catalogues are written in English. */
export function localTranslator(): Promise<Translate> {
  loading ??= (async () => {
    const hf = await import('@huggingface/transformers');
    hf.env.cacheDir = join(homeDir(), 'models');
    const run = await hf.pipeline('translation', 'Xenova/opus-mt-es-en', { dtype: 'q8' });
    return async (text: string) => {
      const [out] = (await run(text)) as { translation_text: string }[];
      return out?.translation_text ?? text;
    };
  })();
  loading.catch(() => (loading = undefined));
  return loading;
}
