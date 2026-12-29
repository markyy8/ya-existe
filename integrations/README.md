# Integraciones de ¿Ya existe?

Formas de comprobar qué existe ya sin salir de tu editor, agente, repositorio o navegador. Ninguna envía datos sin que tú lo pidas ni incluye rastreadores.

El servidor MCP local ejecuta `npx -y prior-art-check mcp` en tu ordenador (requiere Node 22.13 o posterior). *Nota: el endpoint remoto `https://yaexiste.markyy.dev/mcp` está en camino y todavía no está activo.*

## Instalación en un paso por herramienta

### Claude Code (plugin completo: MCP + skill + `/ya-existe`)

1. Añade este repositorio como marketplace: `claude plugin marketplace add markyy8/ya-existe`
2. Instala el plugin: `claude plugin install ya-existe@ya-existe`
3. Úsalo en una sesión con `/ya-existe:ya-existe <tu idea>` o consulta [claude-code/README.md](claude-code/README.md).

### Cursor

1. Haz clic en [Instalar en Cursor](https://cursor.com/install-mcp?name=prior-art&config=eyJjb21tYW5kIjoibnB4IiwiYXJncyI6WyIteSIsInByaW9yLWFydC1jaGVjayIsIm1jcCJdfQ%3D%3D) (enlace directo: `cursor://anysphere.cursor-deeplink/mcp/install?name=prior-art&config=eyJjb21tYW5kIjoibnB4IiwiYXJncyI6WyIteSIsInByaW9yLWFydC1jaGVjayIsIm1jcCJdfQ%3D%3D`).
2. Revisa la configuración en el cuadro de confirmación de Cursor y pulsa instalar.
3. Si prefieres configurarlo a mano, añade el bloque en `.cursor/mcp.json` o `~/.cursor/mcp.json`:

```json
{
  "mcpServers": {
    "prior-art": {
      "command": "npx",
      "args": ["-y", "prior-art-check", "mcp"]
    }
  }
}
```

### VS Code

1. Haz clic en [Instalar en VS Code](https://vscode.dev/redirect?url=vscode%3Amcp%2Finstall%3F%7B%22name%22%3A%22prior-art%22%2C%22type%22%3A%22stdio%22%2C%22command%22%3A%22npx%22%2C%22args%22%3A%5B%22-y%22%2C%22prior-art-check%22%2C%22mcp%22%5D%7D).
2. Revisa el servidor en la vista de VS Code y confirma la instalación.
3. Si prefieres un archivo por proyecto, guárdalo en `.vscode/mcp.json`:

```json
{
  "servers": {
    "prior-art": {
      "type": "stdio",
      "command": "npx",
      "args": ["-y", "prior-art-check", "mcp"]
    }
  }
}
```

### Codex CLI

1. Ejecuta `codex mcp add prior-art -- npx -y prior-art-check mcp`.
2. Comprueba que aparece activo con `codex mcp list`.
3. Equivale a añadir en `~/.codex/config.toml` (o `.codex/config.toml` en un proyecto):

```toml
[mcp_servers.prior-art]
command = "npx"
args = ["-y", "prior-art-check", "mcp"]
```

### Gemini CLI

1. Ejecuta `gemini mcp add --scope user prior-art -- npx -y prior-art-check mcp`.
2. Comprueba la conexión dentro de una sesión con `/mcp`.
3. Equivale a añadir en `~/.gemini/settings.json` (o `.gemini/settings.json` en un proyecto):

```json
{
  "mcpServers": {
    "prior-art": {
      "command": "npx",
      "args": ["-y", "prior-art-check", "mcp"]
    }
  }
}
```

## Más integraciones

| Carpeta | Qué hace |
| --- | --- |
| [claude-code/](claude-code/README.md) | Plugin instalable para Claude Code (MCP + skill + `/ya-existe`) |
| [github-action/](github-action/README.md) | Comenta qué existe ya cuando se abre una incidencia con etiqueta `idea` |
| [browser-extension/](browser-extension/README.md) | Extensión de navegador (Manifest V3) para buscar texto seleccionado desde el menú contextual |
