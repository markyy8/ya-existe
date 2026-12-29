/** Decides which results stay and in what order. */
import { purchaseBonus, wantsToPay } from '../src/core/purchase.ts';
import { isAlternative } from '../src/core/rival.ts';
import { tokens } from '../src/core/text.ts';
import type { Candidate } from '../src/core/types.ts';

/** Lowest similarity to show a result, and to call it close. Each sentence model needs its own. */
export type Cutoffs = {
  related: number;
  close: number;
  /** Naming the same brand is already half the match. */
  brand: number;
};
/** For the local model. Calibrated by hand on Spanish ideas. */
export const LOCAL: Cutoffs = { related: 0.42, close: 0.6, brand: 0.35 };

/** Why something just as similar is not called close: nobody touches it any more, or hardly anybody uses it. */
export type Weak = 'stopped' | 'little-used';
export type Scored = { candidate: Candidate; similarity: number; close: boolean; weak?: Weak };
/** What the idea says about the result it wants. */
export type Wanted = {
  idea: string;
  brand?: string;
  /** The brand is only an example: they want another one like it. */
  rival: boolean;
  kinds: string[];
};

const ALTERNATIVE = 0.15;
/** Somebody opened it and wrote down what it does, so it can be called close with less similarity. */
const VOUCHED = 0.13;
/** Without a word about what it does, a reader cannot tell if it fits. */
const SILENT = 0.1;

/**
 * Meaning counts most, but between two that fit, the one people use and somebody maintains goes first.
 * `fit` goes from 0 at the cutoff to 1 when close: popularity is no merit in something that hardly fits.
 */
function worth(c: Candidate, similarity: number, fit: number, wanted: Wanted): number {
  const asked = wanted.kinds.some((k) => c.kinds.some((own) => own === k)) ? 0.08 : 0;
  // Somebody tried it and wrote down what it does, which stars do not tell.
  const tried = c.evidence.checked ? 0.05 : 0;
  const merit = 0.5 * similarity + 0.2 * c.relevance + 0.2 * c.quality * fit + 0.1 * c.freshness;
  const another = wanted.rival && isAlternative(c.description) ? ALTERNATIVE : 0;
  const silent = !c.description || c.description.startsWith('Agent skill from') ? SILENT : 0;
  return merit + asked + tried + another - silent + purchaseBonus([wanted.idea], c);
}

/** Nothing when it is alive: not abandoned, and with enough use or somebody from the community vouching for it. */
function weakness(c: Candidate): Weak | undefined {
  if (c.evidence.archived || c.freshness < 0.5) return 'stopped';
  return c.quality < 0.15 && c.evidence.checked === undefined ? 'little-used' : undefined;
}

/** "Muy parecido" is a promise. To buy or book, a vouched tool that only looks things up does not keep it. */
function isClose(c: Candidate, similarity: number, cut: Cutoffs, idea: string): boolean {
  if (weakness(c)) return false;
  const vouched = c.evidence.checked !== undefined && (!wantsToPay(idea) || purchaseBonus([idea], c) > 0);
  return similarity >= cut.close - (vouched ? VOUCHED : 0);
}

export function order(candidates: Candidate[], similarities: number[], cut: Cutoffs, wanted: Wanted): Scored[] {
  const { brand } = wanted;
  const onBrand = (c: Candidate) => {
    const words = tokens([c.name, c.description, ...(c.keywords ?? [])].join(' '));
    return brand !== undefined && words.some((w) => w.includes(brand));
  };
  // A capital letter is not always a brand, so only insist on it when several results agree.
  const insist = candidates.filter(onBrand).length >= 3;
  const lowest = insist ? cut.brand : cut.related;
  const fits = (c: Candidate, similarity: number) => similarity >= lowest && (!insist || onBrand(c));
  const fit = (similarity: number) => Math.min(1, (similarity - lowest) / (cut.close - lowest));

  return candidates
    .map((candidate, i) => ({ candidate, similarity: similarities[i]! }))
    .filter(({ candidate, similarity }) => fits(candidate, similarity))
    .map((x) => ({
      ...x,
      // It exists all the same, and saying "nothing like it" would be false.
      ...(x.similarity >= cut.close && { weak: weakness(x.candidate) }),
      close: isClose(x.candidate, x.similarity, cut, wanted.idea),
      worth: worth(x.candidate, x.similarity, fit(x.similarity), wanted),
    }))
    // The site shows the close ones first, so they come first here too: one order for everybody.
    .sort((a, b) => Number(b.close) - Number(a.close) || b.worth - a.worth);
}
