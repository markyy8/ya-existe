import type { SourceName } from './types.ts';

/** `github` is the name in GitHub's language: filter. `without` are the package catalogues that cannot have it. */
export type Ecosystem = { github: string; without: SourceName[] };

const PYTHON: Ecosystem = { github: 'python', without: ['npm'] };
const JAVASCRIPT = (github: string): Ecosystem => ({ github, without: ['pypi'] });
const OTHER = (github: string): Ecosystem => ({ github, without: ['npm', 'pypi'] });

const BY_WORD: Record<string, Ecosystem> = {
  python: PYTHON,
  django: PYTHON,
  typescript: JAVASCRIPT('typescript'),
  javascript: JAVASCRIPT('javascript'),
  rust: OTHER('rust'),
  golang: OTHER('go'),
  php: OTHER('php'),
  laravel: OTHER('php'),
  ruby: OTHER('ruby'),
  java: OTHER('java'),
  kotlin: OTHER('kotlin'),
  swift: OTHER('swift'),
  dart: OTHER('dart'),
  flutter: OTHER('dart'),
};

/** The programming language somebody asks for, if they name one. */
export function ecosystemOf(text: string): Ecosystem | undefined {
  const words = text.toLowerCase().match(/\p{L}+/gu) ?? [];
  const named = words.find((w) => Object.hasOwn(BY_WORD, w));
  return named ? BY_WORD[named] : undefined;
}
