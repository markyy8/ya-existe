export type Lang = 'es' | 'en';

const SPANISH =
  /[ñ¿¡áéíóú]|\b(el|la|los|las|un|una|de|del|para|que|con|en|mi|mis|tu|por|sin|y|entre|como|quiero)\b/i;
const ENGLISH = /\b(the|an|to|for|with|of|that|and|my|your|from|which|how)\b/i;

/** Short ideas like "gestor gastos" carry no marker words, so the caller says what to assume then. */
export function langOf(text: string, unsure: Lang): Lang {
  if (SPANISH.test(text)) return 'es';
  return ENGLISH.test(text) ? 'en' : unsure;
}

export const systemLang = (): Lang => (Intl.DateTimeFormat().resolvedOptions().locale.startsWith('es') ? 'es' : 'en');
