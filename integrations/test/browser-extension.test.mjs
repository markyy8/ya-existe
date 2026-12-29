import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { buildSearchUrl } from '../browser-extension/url.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');

function pngSize(rel) {
  const buf = readFileSync(resolve(ROOT, rel));
  expect(buf.subarray(0, 8)).toEqual(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}

afterEach(() => {
  delete globalThis.chrome;
});

describe('Manifest V3 browser extension', () => {
  test('declares Manifest V3 with only the contextMenus permission and valid icons', () => {
    const manifest = JSON.parse(readFileSync(resolve(ROOT, 'integrations/browser-extension/manifest.json'), 'utf8'));
    expect(manifest.manifest_version).toBe(3);
    expect(manifest.permissions).toEqual(['contextMenus']);
    expect(manifest.host_permissions).toBeUndefined();
    expect(manifest.content_scripts).toBeUndefined();
    expect(manifest.background).toEqual({ service_worker: 'background.js', type: 'module' });
    expect(pngSize('integrations/browser-extension/icons/icon16.png')).toEqual({ width: 16, height: 16 });
    expect(pngSize('integrations/browser-extension/icons/icon48.png')).toEqual({ width: 48, height: 48 });
    expect(pngSize('integrations/browser-extension/icons/icon128.png')).toEqual({ width: 128, height: 128 });
  });

  test('buildSearchUrl normalizes, encodes and clips selected text to 200 characters', () => {
    expect(buildSearchUrl('  dividir\n\tgastos entre amigos  ')).toBe(
      'https://yaexiste.markyy.dev/?idea=dividir+gastos+entre+amigos',
    );
    expect(buildSearchUrl('   ')).toBeNull();
    const clippedUrl = new URL(buildSearchUrl('proyecto de código abierto '.repeat(15)));
    const idea = clippedUrl.searchParams.get('idea');
    expect(idea.length).toBeLessThanOrEqual(200);
    expect(idea.endsWith(' ')).toBe(false);
  });

  test('service worker registers the context menu and opens the site on click', async () => {
    let onInstalled;
    let onClicked;
    const createdMenus = [];
    const openedTabs = [];

    globalThis.chrome = {
      runtime: { onInstalled: { addListener: (fn) => { onInstalled = fn; } } },
      contextMenus: {
        removeAll: (cb) => cb(),
        create: (item) => createdMenus.push(item),
        onClicked: { addListener: (fn) => { onClicked = fn; } },
      },
      tabs: { create: (opts) => openedTabs.push(opts) },
    };

    vi.resetModules();
    await import('../browser-extension/background.js');
    expect(onInstalled).toBeTypeOf('function');
    expect(onClicked).toBeTypeOf('function');

    onInstalled();
    expect(createdMenus).toEqual([
      { id: 'ya-existe-buscar', title: '¿Ya existe? "%s"', contexts: ['selection'] },
    ]);

    onClicked({ menuItemId: 'other-id', selectionText: 'ignored' });
    onClicked({ menuItemId: 'ya-existe-buscar', selectionText: '   ' });
    onClicked({ menuItemId: 'ya-existe-buscar', selectionText: 'reservar billetes de Renfe' });

    expect(openedTabs).toEqual([
      { url: 'https://yaexiste.markyy.dev/?idea=reservar+billetes+de+Renfe' },
    ]);
  });
});
