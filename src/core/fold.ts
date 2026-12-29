/** Lower case and no accents, so "Pádel" and "padel" are the same word. */
export const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
