# Plugin para Claude Code

Instala en un paso el servidor MCP `ya-existe` y la skill, que también se usa a mano con `/ya-existe:ya-existe`.

```bash
claude plugin marketplace add markyy8/ya-existe
claude plugin install ya-existe@ya-existe
# Luego, dentro de Claude Code: /ya-existe:ya-existe una app para dividir gastos
```

Necesitas Node 22.13 o posterior. El servidor MCP se ejecuta en tu ordenador con `npx -y ya-existe mcp` y solo busca cuando se lo pides o cuando tu agente consulta las herramientas.

## Probar en local desde este repositorio

```bash
claude --plugin-dir ./integrations/claude-code
```
