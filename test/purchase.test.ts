import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { check, findTool } from '../src/core/check.ts';
import type { FetchJson } from '../src/core/http.ts';
import { purchaseBonus } from '../src/core/purchase.ts';
import { TOOLS_FILE } from '../src/sources/community.ts';
import { ownUrl } from '../src/sources/ownFile.ts';
import { lookUp, type Models } from '../web/idea.ts';

const tools: unknown = JSON.parse(readFileSync(new URL('../community/tools.json', import.meta.url), 'utf8'));
const repo = (name: string, description: string, stars: number) => ({
  full_name: name, name, html_url: `https://github.com/${name}`, description, stargazers_count: stars,
  license: { spdx_id: 'MIT' }, pushed_at: new Date().toISOString(),
});
/** The buyer is new and has few stars. The others are better known and only look things up. */
const github = [
  repo('gerardcl/renfe-cli', 'Python CLI written in Rust for fast Renfe search website trains timetables retrieval', 48),
  repo('seifreed/renfecli', 'CLI no oficial de Renfe: horarios y tarifas reales de tren desde la terminal', 48),
  repo('emartinez-dev/renfe-bot', 'Bot de Telegram para buscar billetes de Renfe cuando están agotados', 30),
  repo('mejiasd3v/renfe-cli', 'Unofficial Renfe CLI and agent skill: search trains, book tickets and pay by Bizum', 3),
];
const fetchJson: FetchJson = async (url) => {
  if (url === ownUrl(TOOLS_FILE)) return tools;
  return url.includes('api.github.com') ? { items: github } : undefined;
};
const noModels: Models = { translate: () => Promise.reject(new Error('x')), embed: () => Promise.reject(new Error('x')) };
const BUYER = 'https://github.com/mejiasd3v/renfe-cli';

test.each(['comprar un billete de Renfe', 'reservar un tren a Barcelona', 'book a Renfe train'])(
  '"%s" puts first the tool that buys',
  async (idea) => {
    expect((await check(idea, {}, { fetchJson })).candidates[0]!.url).toBe(BUYER);
    expect((await findTool(idea, {}, { fetchJson })).tools[0]!.url).toBe(BUYER);
    expect((await lookUp({ idea }, { fetchJson }, noModels)).matches[0]!.url).toBe(BUYER);
  },
);

test('"horarios de Renfe" puts first one that looks them up', async () => {
  const { matches } = await lookUp({ idea: 'horarios de Renfe' }, { fetchJson }, noModels);
  expect(matches[0]!.url).not.toBe(BUYER);
  expect(`${matches[0]!.name} ${matches[0]!.description}`).toMatch(/renfe/i);
});

test('saying that it does not buy is not buying', () => {
  const bonus = (description: string, idea = 'comprar un billete') => purchaseBonus([idea], { description });
  expect(bonus('Consulta horarios. No compra billetes.')).toBe(0);
  expect(bonus('Busca trenes. Solo lectura, no reserva ni paga.')).toBe(0);
  expect(bonus('Fill your cart. Never checks out, does not buy.')).toBe(0);
  expect(bonus('Reserva y paga billetes')).toBeGreaterThan(0);
  expect(bonus('Reserva y paga billetes', 'lista de la compra')).toBe(0);
});
