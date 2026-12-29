import { join } from 'node:path';
import { homeDir } from '../src/core/home.ts';
import { langOf } from '../src/core/lang.ts';
import { fold } from '../src/core/fold.ts';
import { isShouted, terms } from '../src/core/text.ts';

export type Translate = (text: string) => Promise<string>;

/** This site is in Spanish, so ideas with no telling word count as Spanish. */
export const needsTranslation = (text: string) => langOf(text, 'es') === 'es';

/** "Quiero una app que…", as people start an idea, and the same start in the translation. */
const APP = 'ap|app|aplicaci[oó]n|web|p[aá]gina|herramienta|programa|plataforma';
const PEOPLE = 'hola|por favor|gente|alguien|que|est[eé]|para|una?|quiero|necesito|busco|encontrar|buscar';
const DOING = 'hazme|haz|cr[eé]ame|crear|montar|hacer|haciendo|creando|montando|programar';
const ASKING = new RegExp(`^(?:(?:${PEOPLE}|${DOING})[\\s,]+)*(?:${APP})\\s+(para|de|que)\\s+`, 'i');
/** Ideas that already say what they want are a sentence with only "Quiero" in front. */
const THING = /^(librer[ií]a|paquete|m[oó]dulo|clon|plataforma|servidor|extensi[oó]n|plugin|bot|juego)\s/i;
const WANT = 'I (?:want|need|would like) (?:an?|one) (?:web |software )?(?:app|application|tool|program)\\b';
const ASKED = new RegExp(`^(?:${WANT}\\s*(?:(?:to|for|of|that|which)\\s+)?|I (?:want|need|would like)\\s+(?:(?:an?|one)\\s+)?)`, 'i');

/**
 * These models are trained on sentences and guess with loose words: "repetición espaciada" alone comes out as
 * "spatial repetition". So the idea goes inside a sentence, which is taken off again afterwards.
 */
export async function translateIdea(typed: string, translate: Translate): Promise<string> {
  const idea = isShouted(typed) ? typed.toLowerCase() : typed;
  const link = idea.match(ASKING)?.[1]?.toLowerCase() ?? 'para';
  const rest = idea.replace(ASKING, '').replace(/[.\s]+$/, '');
  const out = await translate(THING.test(rest) ? `Quiero ${rest}.` : `Quiero una aplicación ${link} ${rest}.`);
  // The models leave "IA" as it is, which in English means nothing.
  const english = out.trim().replace(ASKED, '').replace(/[.\s]+$/, '').replace(/\bIA\b/g, 'AI');
  return english ? withNames(english, rest) : idea;
}

/** Translators drop names they do not know, such as "Facturae", and those are what matters most. */
function withNames(english: string, spanish: string): string {
  const said = fold(english);
  const names = terms(spanish).filter((t) => t.proper && !said.includes(t.word));
  return [english, ...names.map((t) => t.word)].join(' ');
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
