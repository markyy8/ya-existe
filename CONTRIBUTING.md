# Cómo colaborar

Antes de montar otra herramienta parecida, mejora esta. Puedes echar una mano en cinco minutos sin tocar código, o enviar cambios al repositorio. También aceptamos incidencias y pull requests en inglés.

## Tres formas de ayudar en 5 minutos (sin programar)

1. **Contar una búsqueda que falla.**
   Si buscaste una idea y no salió un proyecto que sabes que existe, o salieron cosas que no encajan, [rellena el formulario de búsqueda que falla](https://github.com/markyy8/ya-existe/issues/new?template=busqueda-que-falla.yml). Es lo que más mejora la herramienta.

2. **Proponer una herramienta para la comunidad.**
   Si conoces un servidor MCP, una skill, una CLI, una librería o una app abierta que te ha ahorrado trabajo, [propónla con este formulario](https://github.com/markyy8/ya-existe/issues/new?template=proponer-herramienta.yml) (nombre, enlace, repo, qué te resuelve, tipo y cómo se instala) para sumarla al catálogo comunitario en `community/tools.json`.

3. **Proponer un catálogo o fuente que falte.**
   ¿Conoces un directorio donde la gente publica proyectos o herramientas que no aparecen en GitHub, npm, PyPI, skills.sh ni el registro oficial de MCP? [Cuéntanoslo aquí](https://github.com/markyy8/ya-existe/issues/new?template=proponer-catalogo.yml).

## Si programas: cómo arrancar

Necesitas [Node.js](https://nodejs.org) **22.18 o posterior** para ejecutar directamente los archivos TypeScript del repositorio (el paquete ya compilado en npm funciona desde Node 22.13).

```bash
git clone https://github.com/markyy8/ya-existe.git
cd ya-existe
npm install
```

Comprueba que todo pasa en tu ordenador antes de hacer cambios:

```bash
npm test
npm run typecheck
npm run lint
```

Las pruebas corren sin conexión usando las respuestas grabadas en `fixtures/responses.json`.

### Otros comandos útiles

| Comando | Para qué sirve |
| --- | --- |
| `npm run web` | Abre la web en español en `http://127.0.0.1:4178` con modelos locales |
| `npm run build` | Compila el paquete TypeScript en `dist/` |
| `node dist/cli/index.js --help` | Prueba la CLI compilada en local |
| `npm run record` | Vuelve a grabar `fixtures/responses.json` contra las APIs reales |

Si vas a hacer muchas pruebas seguidas contra GitHub, define `GITHUB_TOKEN` en tu entorno para evitar el límite anónimo de su API.

## Por dónde empezar

Lee primero [docs/arquitectura.md](docs/arquitectura.md) si vas a tocar el núcleo y echa un vistazo a las [tareas abiertas para empezar](https://github.com/markyy8/ya-existe/issues?q=is%3Aissue+is%3Aopen+label%3A%22good+first+issue%22). Deja un comentario en la que vayas a coger para que no la hagan dos personas a la vez.

Ideas concretas que siempre ayudan:

- **Añadir una fuente nueva.** Cada catálogo es un archivo en `src/sources/`. Toma `src/sources/npm.ts` como referencia, regístralo en `src/sources/index.ts`, añade su nombre a `SOURCES` en `src/core/types.ts` y cubre el adaptador con una prueba en `test/adapters.test.ts`.
- **Mejorar las búsquedas en español.** Algunos términos técnicos se traducen mal al inglés (por ejemplo, «repetición espaciada»). La traducción de la web vive en `web/translate.ts`.
- **Ampliar ejemplos de evaluación.** Listas de ideas reales en español junto con los proyectos que deberían aparecer en los primeros puestos.
- **Mejorar la detección de piezas compatibles**, no solo proyectos idénticos.

## Reglas del proyecto

Antes de abrir una pull request, ten en cuenta estas cuatro reglas (también están en [AGENTS.md](AGENTS.md)):

- **Sin llamadas a modelos de lenguaje dentro del núcleo.** La herramienta busca, puntúa y ordena candidatos; quien razona y decide es el agente que la llama o la persona que lee los resultados.
- **Cada resultado lleva pruebas comprobables.** Enlace directo, fuente, estrellas o descargas, última actividad y licencia. No se recomienda nada sin fuente verificable.
- **Respeto a los límites de cada fuente.** APIs oficiales siempre que existan, caché de 24 horas, pausa ante respuestas `429` y un `User-Agent` claro. Si un endpoint no está documentado, se deja indicado.
- **Textos de la web en castellano corriente.** Claros, directos y sin jerga innecesaria.

## Enviar tus cambios

1. Crea una rama nueva desde `main`.
2. Mantén cada cambio pequeño y enfocado en un solo problema.
3. Añade o actualiza pruebas si cambias el comportamiento.
4. Ejecuta `npm test`, `npm run typecheck` y `npm run lint` antes de abrir la pull request.
5. Si piensas en un cambio grande o una nueva arquitectura, abre antes una incidencia para comentarlo.
