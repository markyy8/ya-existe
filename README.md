<div align="center">

<a href="https://yaexiste.markyy.dev">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/img/hero-dark.png">
    <source media="(prefers-color-scheme: light)" srcset="docs/img/hero-light.png">
    <img alt="¿Ya existe? Comprueba qué hay ya hecho antes de empezar de cero." src="docs/img/hero-light.png" width="100%">
  </picture>
</a>

**[Probar en yaexiste.markyy.dev](https://yaexiste.markyy.dev)** · [Con tu agente](#con-tu-agente) · [Las cuatro salidas](#las-cuatro-salidas) · [Cómo funciona](#cómo-funciona) · [Colabora](CONTRIBUTING.md) · [English](README.en.md)

</div>

**No reinventemos la rueda cada uno por su lado; juntos llegamos más lejos.**

**¿Ya existe?** reúne varias fuentes en un solo sitio —GitHub, npm, PyPI, skills.sh, el registro oficial de MCP, los proyectos del [Reto X](https://elretox.com) y una [lista de la comunidad](community/README.md)— para que tú o tu agente comprobéis, antes de construir, qué hay ya hecho. Hay muchísimas herramientas y no llegamos a verlas. Es gratis y de código abierto.

### Pruébala en 10 segundos

- **En la web** (en español, sin instalar nada): [yaexiste.markyy.dev](https://yaexiste.markyy.dev)
- **Con Claude Code** (sin instalar nada más):
  ```bash
  claude mcp add --scope user --transport http ya-existe https://yaexiste.markyy.dev/mcp
  ```
- **En la terminal** (Node 22.13+, mejor en inglés):
  ```bash
  npx ya-existe "app to split expenses with friends"
  ```

<div align="center">
  <img src="docs/img/demo.gif" alt="Un agente recibe el encargo de hacer una app para dividir gastos, consulta cinco catálogos, enseña lo que ya existe y propone partir de Trizum en vez de empezar de cero" width="680">
</div>

## Con tu agente

Hay dos formas de conectarlo, las dos gratis y sin cuenta:

- **MCP remoto**, `https://yaexiste.markyy.dev/mcp`: no instalas nada. Las búsquedas pasan por nuestro servidor.
- **MCP local**, el paquete [`ya-existe`](https://www.npmjs.com/package/ya-existe): se ejecuta en tu ordenador (requiere [Node.js](https://nodejs.org) 22.13 o posterior) y también busca en tus propios proyectos.

### Claude Code

```bash
claude mcp add --scope user ya-existe -- npx -y ya-existe mcp
```

<details>
<summary>Con el MCP remoto</summary>

```bash
claude mcp add --transport http --scope user ya-existe https://yaexiste.markyy.dev/mcp
```

</details>

### Codex

```bash
codex mcp add ya-existe -- npx -y ya-existe mcp
```

Codex guarda la configuración en `~/.codex/config.toml` bajo `[mcp_servers.ya-existe]` y la comparte entre la CLI y las extensiones.

<details>
<summary>Con el MCP remoto</summary>

```bash
codex mcp add ya-existe --url https://yaexiste.markyy.dev/mcp
```

</details>

### Cursor

Añádelo en `~/.cursor/mcp.json` (para todos tus proyectos) o en `.cursor/mcp.json` (solo en el proyecto actual):

```json
{
  "mcpServers": {
    "ya-existe": {
      "command": "npx",
      "args": ["-y", "ya-existe", "mcp"]
    }
  }
}
```

<details>
<summary>Con el MCP remoto</summary>

```json
{
  "mcpServers": {
    "ya-existe": {
      "url": "https://yaexiste.markyy.dev/mcp"
    }
  }
}
```

</details>

### Gemini CLI

```bash
gemini mcp add -s user ya-existe npx -- -y ya-existe mcp
```

También puedes añadirlo a mano en `~/.gemini/settings.json` dentro de `mcpServers`.

<details>
<summary>Con el MCP remoto</summary>

```bash
gemini mcp add --transport http --scope user ya-existe https://yaexiste.markyy.dev/mcp
```

</details>

<details>
<summary>VS Code (GitHub Copilot), Claude Desktop y otros clientes MCP</summary>

**VS Code** (`.vscode/mcp.json`):

```json
{
  "servers": {
    "ya-existe": {
      "type": "stdio",
      "command": "npx",
      "args": ["-y", "ya-existe", "mcp"]
    }
  }
}
```

Con el MCP remoto, en `.vscode/mcp.json`:

```json
{
  "servers": {
    "ya-existe": {
      "type": "http",
      "url": "https://yaexiste.markyy.dev/mcp"
    }
  }
}
```

**Claude Desktop** (`claude_desktop_config.json`, desde *Ajustes → Desarrollador → Editar configuración*):

```json
{
  "mcpServers": {
    "ya-existe": {
      "command": "npx",
      "args": ["-y", "ya-existe", "mcp"]
    }
  }
}
```

**Cualquier otro cliente compatible con MCP:** usa el comando `npx -y ya-existe mcp` por `stdio`.

</details>

### Que el agente mire sin que se lo pidas (skill)

Si copias la carpeta [`skill/ya-existe`](skill/ya-existe) en `~/.claude/skills/ya-existe` (o en la carpeta de skills de tu agente), comprobará qué existe antes de ponerse a programar, te enseñará los enlaces y podrá guardar el resumen en `docs/prior-art.md` (mira un ejemplo en [docs/ejemplo-informe.md](docs/ejemplo-informe.md)).

### Más integraciones

En [`integrations/`](integrations/README.md) tienes el plugin de Claude Code, los enlaces para instalarlo en Cursor y VS Code, una extensión de navegador y una GitHub Action que comenta en cada incidencia de idea qué existe ya.

### En la terminal y por API

En la terminal conviene buscar en inglés, porque la mayoría de los catálogos están en ese idioma:

```bash
# Antes de crear algo nuevo
npx ya-existe "app to split expenses with friends"

# Encontrar algo que resuelva una tarea ahora mismo
npx ya-existe find "book a Renfe train"

# Indexar tus propios proyectos en local para reutilizar piezas
npx ya-existe library add ./ruta-a-tu-proyecto

# Levantar una API JSON de solo lectura en tu ordenador (http://127.0.0.1:4177)
npx ya-existe serve
```

La API local expone `GET /check?q=`, `GET /find?q=` y `GET /blocks?q=` únicamente en `127.0.0.1`. También hay una API pública que puedes llamar desde tu código o tu web: mira [docs/api.md](docs/api.md).

<details>
<summary>Abrir la web en español en tu ordenador</summary>

Necesitas [Node.js](https://nodejs.org) 22.18 o posterior:

```bash
git clone https://github.com/markyy8/ya-existe.git
cd ya-existe
npm install
npm run web
```

Abre `http://127.0.0.1:4178` y escribe tu idea en español. La primera búsqueda tarda un poco más porque descarga los modelos de idioma locales.

</details>

## Las cuatro salidas

<div align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/img/cuatro-salidas-dark.png">
    <source media="(prefers-color-scheme: light)" srcset="docs/img/cuatro-salidas-light.png">
    <img alt="Las cuatro salidas después de buscar: usarlo tal cual, coger una parte, hacer una copia (fork) y adaptarla, o crear solo lo que falta." src="docs/img/cuatro-salidas-light.png" width="100%">
  </picture>
</div>

1. **Usarlo tal cual.** Si ya resuelve lo que buscas y sigue mantenido, instálalo y ahorra semanas.
2. **Coger una parte.** Reutiliza un paquete, un servidor MCP, una skill o un módulo tuyo (indexado con `library add`).
3. **Hacer una copia (fork) y adaptarla.** Si hay un proyecto cercano al que solo le falta una función o un ajuste local, parte desde ahí.
4. **Crear solo lo que falta.** Si no existe nada parecido, guarda el informe (`docs/prior-art.md`, como en [docs/ejemplo-informe.md](docs/ejemplo-informe.md)) y construye únicamente el hueco real.

## Cómo funciona

<div align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/img/flujo-dark.png">
    <source media="(prefers-color-scheme: light)" srcset="docs/img/flujo-light.png">
    <img alt="Flujo interno: tu idea entra desde la web, MCP, CLI o API; el núcleo sin LLM consulta GitHub, npm, PyPI, skills.sh, el registro MCP y tus propios proyectos en paralelo; devuelve candidatos ordenados con enlace, estrellas o descargas, última actividad y licencia." src="docs/img/flujo-light.png" width="100%">
  </picture>
</div>

- **Núcleo sin modelos de lenguaje.** `ya-existe` traduce el encargo en consultas para cada fuente, pregunta a la vez, guarda las respuestas en caché local durante 24 horas y ordena los resultados combinando relevancia, señales de uso, actividad reciente y licencia. El razonamiento lo haces tú o el agente que lo llama.
- **Búsqueda en español en la web.** En [yaexiste.markyy.dev](https://yaexiste.markyy.dev), Cloudflare traduce tu idea al inglés y compara el significado de los resultados. Si arrancas la web en tu ordenador (`npm run web`), esos modelos corren en local. Con el MCP local o en la terminal no pasa nada por nuestra web.
- **Pruebas comprobables y límites claros.**
  - Cada candidato trae su enlace, fuente, estrellas o descargas, última actividad y licencia.
  - No auditamos la seguridad de los proyectos que aparecen: revísalos antes de instalarlos.
  - No busca apps comerciales cerradas ni tiendas privadas.
  - No requiere claves. Como las palabras de búsqueda salen hacia catálogos públicos, no escribas información confidencial. Si defines `GITHUB_TOKEN`, GitHub te concede más margen de consultas (solo se envía a GitHub).

| Carpeta | Qué hay |
| --- | --- |
| `src/core` | Plan de consulta, puntuación, ordenación y caché SQLite de 24 h |
| `src/sources` | Un adaptador por cada catálogo (`github`, `npm`, `pypi`, `skills`, `mcpRegistry`, `community`, `retoX`) |
| `src/library` | Índice local de tus propios proyectos y módulos reutilizables |
| `src/cli`, `src/mcp`, `src/http` | Interfaz de terminal, servidor MCP (`stdio`) y API JSON local |
| `web` | Web en español (`server.ts` en local, `worker.ts` en Cloudflare) |
| `skill` | Instrucciones para que el agente compruebe antes de construir |
| `community` | Las herramientas que propone la gente y los proyectos del Reto X |
| `integrations` | Plugin de Claude Code, extensión de navegador y GitHub Action |

Tienes el detalle técnico completo en [docs/arquitectura.md](docs/arquitectura.md).

## Por qué nació

Hice una app para estudiar para el [Reto X](https://elretox.com), y en el mismo reto había otras dos. Cada uno la suya, por su lado. **¿Ya existe?** nace para cortar ese trabajo duplicado: aprovechar lo que la comunidad ya ha construido y reservar las horas para lo que de verdad falta.

## Colabora

No hace falta saber programar para echar una mano en cinco minutos:

- [Contar una búsqueda que falla](https://github.com/markyy8/ya-existe/issues/new?template=busqueda-que-falla.yml)
- [Proponer una herramienta para la comunidad](https://github.com/markyy8/ya-existe/issues/new?template=proponer-herramienta.yml)
- [Proponer un catálogo que falte](https://github.com/markyy8/ya-existe/issues/new?template=proponer-catalogo.yml)

Si programas, mira las [tareas para empezar](https://github.com/markyy8/ya-existe/issues?q=is%3Aissue+is%3Aopen+label%3A%22good+first+issue%22) y la [guía para colaborar](CONTRIBUTING.md). Añadir una fuente nueva es un solo archivo en `src/sources/`.

## Licencia

[MIT](LICENSE). La tipografía Bricolage Grotesque tiene [su propia licencia](web/public/bricolage-LICENSE.txt).
