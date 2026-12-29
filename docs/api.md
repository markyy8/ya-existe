# API y MCP remoto

Cuatro formas de conectar un agente o un programa. Todas buscan en los mismos catálogos y ninguna pide cuenta.

| Quieres | Usa |
| --- | --- |
| Que tu agente compruebe antes de crear, sin instalar nada | [MCP remoto](#mcp-remoto) |
| Lo mismo, con tus propios proyectos incluidos | MCP en tu ordenador: `npx -y ya-existe mcp` |
| Llamarlo desde tu código o tu web | [API pública](#api-pública) |
| Llamarlo desde programas de tu ordenador | [API local](#api-local) |

## Qué hacer con la respuesta

Cada resultado trae `ways`, lo que permiten su tipo, su licencia y su estado:

1. `use`: usarlo tal cual.
2. `part`: reutilizar solo una parte.
3. `fork`: copiarlo y adaptarlo.

Si `ways` está vacío, sirve para aprender, pero no hay una licencia clara que deje copiarlo. Si nada encaja, queda la cuarta salida: crear solo lo que falta.

`ways` sale de datos, no de una opinión. Comprueba el enlace antes de decidir. Nadie ha revisado la seguridad de los resultados.

## MCP remoto

```
https://yaexiste.markyy.dev/mcp
```

Es Streamable HTTP, sin sesión y sin cuenta. En Claude Code:

```bash
claude mcp add --scope user --transport http ya-existe https://yaexiste.markyy.dev/mcp
```

En otros clientes, añade esa dirección como servidor MCP remoto.

| Herramienta | Para qué | Entrada |
| --- | --- | --- |
| `prior_art_check` | Mirar qué existe antes de crear algo | `brief` (3 a 2000 caracteres), `phrasings`, `kinds`, `limit` |
| `find_tool` | Encontrar una herramienta que haga algo ahora | `task` (3 a 2000 caracteres), `phrasings`, `kinds`, `limit` |

`phrasings` son hasta 5 formas más de decirlo. Mejora mucho si hay alguna en inglés y alguna en español.

Cada llamada a una herramienta cuenta como una búsqueda. Los mensajes pueden ocupar hasta 16 KB y van de uno en uno.

## API pública

```
GET https://yaexiste.markyy.dev/api/idea?q=dividir%20gastos%20entre%20amigos
```

`q` es la idea, de 3 a 200 caracteres. `en`, opcional y con el mismo límite, es la idea en inglés: úsalo para corregir la traducción que devuelve `english`. La puedes llamar desde cualquier web, porque acepta CORS.

```json
{
  "idea": "dividir gastos entre amigos",
  "english": "share expenses among friends",
  "matches": [
    {
      "name": "spliit-app/spliit",
      "url": "https://github.com/spliit-app/spliit",
      "description": "Free and Open Source Alternative to Splitwise. Share expenses with your friends and family.",
      "kind": "repo",
      "use": "learn",
      "ways": [
        "use",
        "part",
        "fork"
      ],
      "close": false,
      "similarity": 0.67,
      "stars": 3164,
      "lastActivity": "2026-12-24T09:12:43Z",
      "license": "MIT"
    }
  ],
  "retoX": [
    {
      "name": "Rumboo",
      "user": "ric_jms",
      "summary": "Organiza viajes en grupo con el plan, el mapa, los gastos y el presupuesto en una sola app.",
      "post": "https://x.com/ric_jms/status/2137498072322048105",
      "url": "https://rumboo.eu"
    }
  ],
  "incomplete": []
}
```

Respuesta real del 29-12-2026, con un solo elemento por lista.

| Campo | Qué es |
| --- | --- |
| `matches` | Hasta 15 resultados, los mejores primero. `kind` es `mcp`, `cli`, `skill`, `library`, `api`, `app` o `repo` |
| `use` | Para agrupar: `run` (se usa ya), `build` (para construir con ello) o `learn` (para mirar cómo lo hicieron) |
| `ways` | Lo que puedes hacer con él, [explicado arriba](#qué-hacer-con-la-respuesta) |
| `source`, `community` | De qué catálogo sale, y si está en la [lista de la comunidad](../community/README.md) |
| `similarity`, `close` | Parecido de 0 a 1, y si es muy alto y el proyecto sigue vivo |
| `weak` | Solo si es igual de parecido pero está parado (`stopped`) o casi nadie lo usa (`little-used`) |
| `install`, `homepage`, `stars`, `weeklyDownloads`, `installs`, `lastActivity`, `license`, `language`, `openIssues`, `archived`, `checked` | Solo salen si se conocen. `checked` es el día en que alguien de la comunidad lo probó |
| `licenseIdentified` | Sale como `false` si hay licencia pero el catálogo no sabe cuál. Léela antes de copiar nada |
| `retoX` | Hasta 5 proyectos parecidos de [El Reto X](https://elretox.com/participantes). Son personas con las que hablar, no cosas que instalar. Si falta, no se pudieron leer |
| `retoX[].status` | `disponible`, `en desarrollo`, `lista de espera` o `no responde`. Solo los disponibles traen `use` en `ways`. Si falta, no lo sabemos |
| `retoX[].repo`, `install`, `license`, `agent`, `ways` | Solo en los proyectos que hemos mirado. `agent` dice si un agente puede usarlo |
| `incomplete` | Catálogos que no respondieron. El resto de la respuesta vale |

Pueden aparecer campos nuevos. Los que hay no cambian de nombre ni de significado.

| Código | `error` | Qué hacer |
| --- | --- | --- |
| 400 | `length` | Envía entre 3 y 200 caracteres |
| 429 | `too-many` | Espera un minuto |
| 500 | `failed` | Vuelve a probar |

El límite es de 10 búsquedas por minuto y visitante, sumando la web, la API y el MCP remoto. Las respuestas completas se guardan un día y repetir una idea en la API no gasta límite. Para más volumen, [úsala en tu ordenador](../README.md).

No guardamos registros de las ideas, pero las palabras de búsqueda se envían a los catálogos. No escribas nada confidencial.

## API local

```bash
npx ya-existe serve
```

Escucha solo en tu ordenador, en http://127.0.0.1:4177, y responde en JSON:

| Ruta | Qué hace |
| --- | --- |
| `/check?q=…` | Qué existe para una idea, con tus proyectos |
| `/find?q=…` | Herramientas que hacen algo ya |
| `/blocks?q=…` | Solo tus proyectos |

Añade `&phrasing=…` hasta 5 veces para decirlo de otras formas. Otras webs no pueden llamarla, porque enseña tus proyectos.
