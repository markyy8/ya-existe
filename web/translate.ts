import { join } from 'node:path';
import { homeDir } from '../src/core/home.ts';
import { langOf } from '../src/core/lang.ts';
import { terms } from '../src/core/text.ts';

export type Translate = (text: string) => Promise<string>;

/** This site is in Spanish, so ideas with no telling word count as Spanish. */
export const needsTranslation = (text: string) => langOf(text, 'es') === 'es';

/** "Quiero una app que…", as people start an idea, and the same start in the translation. */
const APP = 'app|aplicaci[oó]n|web|p[aá]gina|herramienta|programa';
const ASKING = new RegExp(`^(?:(?:quiero|necesito)\\s+)?(?:una?\\s+)?(?:${APP})\\s+(para|de|que)\\s+`, 'i');
const WANT = 'I (?:want|need|would like) (?:an?|one) (?:web |software )?(?:app|application|tool|program)\\b';
const ASKED = new RegExp(`^${WANT}\\s*(?:(?:to|for|of|that|which)\\s+)?`, 'i');

/**
 * These models are trained on sentences and guess with loose words: "repetición espaciada" alone comes out as
 * "spatial repetition". So the idea goes inside a sentence, which is taken off again afterwards.
 */
export async function translateIdea(idea: string, translate: Translate): Promise<string> {
  const link = idea.match(ASKING)?.[1]?.toLowerCase() ?? 'para';
  const rest = idea.replace(ASKING, '').replace(/[.\s]+$/, '');
  const out = await translate(`Quiero una aplicación ${link} ${rest}.`);
  // The models leave "IA" as it is, which in English means nothing.
  const english = out.trim().replace(ASKED, '').replace(/[.\s]+$/, '').replace(/\bIA\b/g, 'AI');
  return english || idea;
}

const VERB = /^\p{L}{2,}(ar|er|ir)(me|se|lo|la|los|las)?$/iu;

/** Catalogues want every word to match, and no project on "pista de pádel" says "encontrar". */
export function withoutVerbs(idea: string): string {
  const rest = idea.split(' ').filter((w) => !VERB.test(w)).join(' ');
  return terms(rest).filter((t) => !t.generic).length > 1 ? rest : idea;
}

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
