import { fold } from './fold.ts';

/** Every country name in Spanish and English, plus what people call their languages. */
function readPlaces(): Set<string> {
  const letters = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'];
  const codes = letters.flatMap((a) => letters.map((b) => a + b));
  const names = ['es', 'en'].flatMap((lang) => {
    const region = new Intl.DisplayNames([lang], { type: 'region', fallback: 'none' });
    const language = new Intl.DisplayNames([lang], { type: 'language', fallback: 'none' });
    return codes.flatMap((code) => [region.of(code), language.of(code.toLowerCase())]);
  });
  return new Set(names.filter((n) => n !== undefined).map(fold).filter((n) => !n.includes(' ')));
}

let places: Set<string> | undefined;

/** "en España" says where, not what, however capital its first letter is. */
export const isPlace = (word: string) => (places ??= readPlaces()).has(fold(word));
