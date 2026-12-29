# GitHub Action de ¿Ya existe?

Cuando alguien abre o etiqueta una incidencia con `idea`, comenta qué proyectos, paquetes, skills o servidores MCP existen ya.

1. Copia [example-workflow.yml](example-workflow.yml) a `.github/workflows/ya-existe.yml` en tu repositorio.
2. No hace falta configurar ningún secreto extra: usa `github.token` con permiso mínimo `issues: write`.
3. Abre una incidencia con la etiqueta `idea` (el texto de la incidencia nunca pasa por un shell; se lee desde `GITHUB_EVENT_PATH`).

## Entradas opcionales

| Entrada | Por defecto | Para qué sirve |
| --- | --- | --- |
| `label` | `idea` | Etiqueta que dispara la búsqueda |
| `api-url` | `https://yaexiste.markyy.dev` | Instancia de ¿Ya existe? (límite público: 10 búsquedas/min) |
| `max-results` | `5` | Máximo de resultados en el comentario (`1`–`15`) |
| `github-token` | `${{ github.token }}` | Token para leer y comentar en la incidencia |

> Nota: el título de la incidencia se envía a la API pública para hacer la búsqueda. No uses la etiqueta `idea` en incidencias confidenciales.
