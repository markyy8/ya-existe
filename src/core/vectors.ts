import { createHash } from 'node:crypto';
import type { Embed } from '../library/embed.ts';

type Saved = { body: string } | undefined;

/** Where vectors wait between runs. The HTTP cache is one. */
export type VectorStore = {
  get(key: string): Saved | Promise<Saved>;
  set(key: string, status: number, body: string): void | Promise<void>;
};

/** Similarity of two vectors of length 1. */
export const dot = (a: Float32Array, b: Float32Array) => a.reduce((sum, x, i) => sum + x * b[i]!, 0);

const pack = (vectors: Float32Array[]) =>
  JSON.stringify(vectors.map((v) => Array.from(v, (x) => Math.round(x * 1e4) / 1e4)));
const unpack = (body: string) => (JSON.parse(body) as number[][]).map((v) => Float32Array.from(v));

let last: { key: string; vectors: Float32Array[] } | undefined;

/**
 * Vectors of texts that rarely change, worked out once and kept in memory and in the store.
 * `model` names the sentence model: vectors of two models cannot be mixed.
 */
export async function rememberedVectors(texts: string[], model: string, embed: Embed, store?: VectorStore) {
  const key = `vectors:${model}:${createHash('sha256').update(texts.join('\n')).digest('hex')}`;
  if (last?.key === key) return last.vectors;
  const saved = await store?.get(key);
  const vectors = saved ? unpack(saved.body) : await embed(texts);
  if (!saved) await store?.set(key, 200, pack(vectors));
  last = { key, vectors };
  return vectors;
}
