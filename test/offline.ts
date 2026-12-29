/** Loaded before the CLI in its tests: every catalogue is empty, so only the bundled community list answers. */
globalThis.fetch = async () => new Response('', { status: 404 });
