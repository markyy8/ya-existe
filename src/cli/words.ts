/** Every sentence the terminal shows with results, in both languages. */
import type { Lang } from '../core/lang.ts';
import type { RetoXStatus, Way } from '../core/types.ts';

type Words = {
  stars: string;
  downloads: string;
  installs: string;
  active: string;
  checked: string;
  noLicence: string;
  archived: string;
  ways: Record<Way, string>;
  learn: string;
  status: Record<RetoXStatus, string>;
  found: string;
  nothing: string;
  noTool: string;
  retoX: string;
  own: string;
  next: string;
  missing: (sources: string) => string;
  token: string;
  rephrase: string;
  unchecked: string;
  apps: string;
};

export const WORDS: Record<Lang, Words> = {
  en: {
    stars: 'stars',
    downloads: 'downloads/week',
    installs: 'installs',
    active: 'active',
    checked: 'checked by the community',
    noLicence: 'licence unknown',
    archived: 'ARCHIVED',
    ways: { use: 'use it', part: 'reuse a part', fork: 'fork it' },
    learn: 'learn from it only',
    status: {
      disponible: '', 'en desarrollo': 'In development', 'lista de espera': 'Waiting list', 'no responde': 'Site is down',
    },
    found: 'Already out there',
    nothing: 'Nothing close found in these sources.',
    noTool: 'No tool found for that.',
    retoX: 'People on something similar in El Reto X (talk to them)',
    own: 'From your own projects',
    next: 'Now choose: 1) use one as it is  2) reuse a part  3) fork and adapt it  4) build only what is missing',
    missing: (sources) => `No answer from ${sources}, so there may be more. Try again in a minute.`,
    token: 'GitHub allows few searches without an account. Set GITHUB_TOKEN to raise the limit.',
    rephrase: 'Say it another way too: --also "..."',
    unchecked: 'Nobody has checked these for safety. Look before you install.',
    apps: 'Shops and paid apps are not covered. Search the web too.',
  },
  es: {
    stars: 'estrellas',
    downloads: 'descargas/semana',
    installs: 'instalaciones',
    active: 'activo',
    checked: 'revisado por la comunidad',
    noLicence: 'licencia desconocida',
    archived: 'ARCHIVADO',
    ways: { use: 'usarlo', part: 'reutilizar una parte', fork: 'copiarlo y adaptarlo' },
    learn: 'solo para aprender',
    status: {
      disponible: '', 'en desarrollo': 'En desarrollo', 'lista de espera': 'Lista de espera', 'no responde': 'No responde',
    },
    found: 'Ya existe',
    nothing: 'No hay nada parecido en estos catálogos.',
    noTool: 'No hay ninguna herramienta para eso.',
    retoX: 'Gente con algo parecido en El Reto X (habla con ellos)',
    own: 'De tus proyectos',
    next: 'Ahora elige: 1) usarlo tal cual  2) reutilizar una parte  3) copiarlo (fork) y adaptarlo  4) crear solo lo que falta',
    missing: (sources) => `No ha respondido ${sources}, así que puede haber más. Prueba otra vez en un minuto.`,
    token: 'GitHub permite pocas búsquedas sin cuenta. Con GITHUB_TOKEN permite más.',
    rephrase: 'Casi todo está en inglés. Añade la idea traducida: --also "..."',
    unchecked: 'Nadie ha revisado su seguridad. Míralo antes de instalar.',
    apps: 'No cubre las apps comerciales. Busca también en internet.',
  },
};
