# Catálogo de la comunidad

`tools.json` reúne herramientas útiles que existen pero casi nadie conoce, sobre todo hechas por la comunidad hispanohablante, para España y para usar con agentes.

## Qué entra

- Resuelve un problema concreto y se puede probar hoy.
- Tiene un enlace público y verificado (repositorio o web).
- Dice claramente si es no oficial.
- No entra lo que roba datos, se salta controles de acceso o perjudica a terceros.

Estar en la lista no es una auditoría: revisa el código, la licencia y las condiciones del servicio antes de dar acceso a tus cuentas.

## Cómo añadir una

La forma fácil es el [formulario](https://github.com/markyy8/ya-existe/issues/new?template=proponer-herramienta.yml): la cuentas y nosotros la añadimos.

También puedes hacerlo tú desde el navegador, sin instalar nada:

1. Abre [`tools.json` para editarlo](https://github.com/markyy8/ya-existe/edit/main/community/tools.json).
2. Pon una coma detrás de la última `}` de la lista y pega debajo tu ficha, con este formato.
3. Envía el cambio como pull request. Las pruebas se ejecutan solas.

```json
{
  "name": "nombre",
  "url": "https://...",
  "repo": "https://github.com/usuario/repo",
  "summary": "Qué te resuelve, en español (máx. 160 caracteres)",
  "summaryEn": "Same, in English",
  "kind": "cli | mcp | skill | app | library | api",
  "install": "comando para instalarlo",
  "author": "usuario público de GitHub o X",
  "license": "MIT",
  "tags": ["como lo buscaría alguien", "in Spanish and English"],
  "checked": "AAAA-MM-DD"
}
```

`repo`, `install`, `author` y `license` son opcionales; lo demás es obligatorio. Los enlaces empiezan por `https://`, `tags` admite 15 como mucho y `author` es solo el nombre de usuario. `install` es un solo comando para pegar en la terminal, que empieza por un instalador conocido (`npx`, `npm`, `uvx`, `pip`, `go`, `brew`…), sin `;`, `|`, `&`, `$`, comillas ni explicaciones; si se instala de otra forma, déjalo fuera. `checked` es el día en que alguien abrió el enlace y comprobó que hace lo que dice.

Si tienes el proyecto en tu ordenador, `npm test` dice qué entrada está mal y por qué.
