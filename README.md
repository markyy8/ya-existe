<div align="center">

[![¿Ya existe? Escribe tu idea y mira qué hay ya hecho](web/public/og.png)](https://yaexiste.markyy.dev)

### [Pruébala en yaexiste.markyy.dev](https://yaexiste.markyy.dev)

[Úsala con tu agente](#con-tu-agente) · [Cómo funciona](#cómo-funciona) · [Colabora](CONTRIBUTING.md) · [In English](#in-english)

</div>

**No reinventes la rueda.** Escribes lo que quieres crear y te enseña lo que otros ya han hecho: qué puedes usar, qué te sirve de base y de qué puedes aprender. Es gratis y de código abierto.

![Un agente recibe el encargo de hacer una app para dividir gastos, consulta cinco catálogos, enseña lo que ya existe y propone partir de un proyecto en vez de empezar de cero](docs/img/demo.gif)

## Por qué

Hice una app para estudiar para el [Reto X](https://elretox.com), y en el mismo reto había otras dos. Mucha gente está creando lo mismo a la vez, cada uno por su lado.

La idea es dejar de hacerlo: reutilizar piezas, apoyarnos en el código abierto y dedicar el tiempo a lo que de verdad es nuevo.

## Úsala en tu ordenador

Necesitas [Node](https://nodejs.org) 22.18 o posterior.

### La web

```bash
git clone https://github.com/markyy8/ya-existe.git
cd ya-existe
npm install
npm run web
```

Abre http://127.0.0.1:4178 y escribe tu idea en español. La primera búsqueda tarda más porque descarga los modelos de idioma, que funcionan en tu ordenador.

### Con tu agente

Para que Claude Code mire qué existe antes de ponerse a programar:

```bash
claude mcp add --scope user prior-art -- npx -y prior-art-check mcp
```

En cualquier otro cliente de MCP, usa el comando `npx -y prior-art-check mcp`.

Si copias la carpeta `skill/prior-art-check` en `~/.claude/skills/`, el agente lo hará sin que se lo pidas.

### En la terminal

Aquí funciona mejor en inglés, porque casi todos los catálogos están en inglés.

```bash
npx prior-art-check check "app to split expenses with friends"   # antes de crear algo
npx prior-art-check find "book a Renfe train"                    # algo que lo haga ya
```

## Cómo funciona

```mermaid
flowchart LR
  I[Tu idea] --> C{Pregunta a la vez}
  C --> G[GitHub]
  C --> N[npm]
  C --> P[PyPI]
  C --> S[skills.sh]
  C --> M[Registro de MCP]
  G & N & P & S & M --> F[Se queda con lo que se parece]
  F --> R[Resultados con enlace,<br/>actividad y licencia]
```

En la web, además, traduce tu idea al inglés y compara el significado, no solo las palabras.

## Qué debes saber

- Los resultados son una ayuda. Tú decides, y siempre tienes el enlace para comprobarlo.
- No revisamos la seguridad de lo que aparece. Míralo antes de instalarlo.
- No cubre las apps comerciales.
- No necesita claves. Las palabras de búsqueda se envían a los catálogos, así que no escribas nada confidencial.
- En yaexiste.markyy.dev, la traducción y la comparación las hacen modelos de Cloudflare. Si abres la web en tu ordenador, las hacen modelos locales. Con tu agente o en la terminal se busca directamente desde tu ordenador.
- GitHub limita las búsquedas. Con un `GITHUB_TOKEN` permite más. Solo se envía a GitHub.

## Qué hay dentro

| Carpeta | Qué hay |
| --- | --- |
| `src/core` | Preparar la búsqueda, puntuar y ordenar |
| `src/sources` | Un archivo por cada catálogo |
| `src/library` | Índice de tus propios proyectos, guardado en tu ordenador |
| `src/cli`, `src/mcp`, `src/http` | Terminal, agentes y API local |
| `web` | La web en español. `server.ts` la abre en tu ordenador y `worker.ts` en Cloudflare |
| `skill` | Instrucciones para el agente |

Más detalle en [docs/arquitectura.md](docs/arquitectura.md).

## Colabora

Lo que más ayuda es [contar una búsqueda que falla](https://github.com/markyy8/ya-existe/issues/new?template=busqueda-que-falla.yml). No hace falta saber programar.

Si programas, aquí tienes [tareas para empezar](https://github.com/markyy8/ya-existe/issues?q=is%3Aissue+is%3Aopen+label%3A%22good+first+issue%22) y la [guía para colaborar](CONTRIBUTING.md). Añadir un catálogo es un solo archivo.

## In English

Check what already exists before you build. Searches GitHub, npm, PyPI, skills.sh and the MCP Registry, from your agent (MCP), your terminal or the [website](https://yaexiste.markyy.dev). Run `npx prior-art-check --help` to start. Issues and pull requests in English are welcome.

## Licencia

[MIT](LICENSE). La letra de la web, Bricolage Grotesque, tiene [su propia licencia](web/public/bricolage-LICENSE.txt).
