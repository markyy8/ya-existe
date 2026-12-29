# Cómo colaborar

Antes de crear otra herramienta parecida, mejora esta. Vale cualquier ayuda, también sin programar.

## Sin programar

- **Cuéntanos una búsqueda que falle.** [Abre una incidencia](https://github.com/markyy8/ya-existe/issues/new) con la idea que escribiste, lo que salió y lo que debería haber salido. Es lo que más ayuda.
- Propón un catálogo que falte.

## Con código

```bash
npm install
npm test
npm run typecheck
npm run lint
```

Las pruebas usan respuestas grabadas y no necesitan conexión. Envía cambios pequeños, con una prueba cuando cambien el comportamiento. Si es algo grande, abre antes una incidencia.

### Por dónde empezar

- **Añadir un catálogo.** Cada uno es un archivo en `src/sources`. Copia `npm.ts` como ejemplo y añádelo a `src/sources/index.ts` y a los tipos de `src/core/types.ts`.
- **Mejorar las búsquedas en español.** Algunos términos se traducen mal, como "repetición espaciada". La traducción está en `web/translate.ts`.
- **Medir los resultados en español** con una lista de ideas y los proyectos que deberían aparecer.
- **Detectar proyectos compatibles**, además de los parecidos.

## Reglas del proyecto

- Cada resultado lleva su enlace y sus datos. No se recomienda nada sin poder comprobarlo.
- La herramienta no llama a modelos de lenguaje ni pide claves para funcionar.
- Se respetan los límites de cada catálogo: API oficiales cuando existen, respuestas guardadas 24 horas y pausas cuando lo piden.
