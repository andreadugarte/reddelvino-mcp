# reddelvino-mcp

An MCP server that lets Claude search and recommend wines from [Red del Vino](https://www.reddelvino.com), a Chilean fair-trade wine cooperative.

Ask Claude "Which Red del Vino reds under 14,000 pesos are in stock?" and it answers from the catalogue instead of guessing.

## What it offers

| Tool | What it does |
| --- | --- |
| `search_wines` | Search by text, grape, brand, price or stock. Accents are ignored. |
| `get_wine` | Get one wine by its slug. |
| `list_brands` | List brands with total and in-stock counts. |
| `recommend_wine` | Suggest up to three in-stock wines for a budget and style. |

The resource `reddelvino://catalog` returns the full catalogue as JSON.

## Run it

You need Node.js 22 or 24.

```bash
npm install
npm run build
npm test
```

### Try the live server

`https://reddelvino-mcp.vercel.app/public/mcp` is open and read-only. Add it to ChatGPT (Plugins > Add custom MCP server, no authentication) or to Claude Code:

```bash
claude mcp add --transport http reddelvino-live https://reddelvino-mcp.vercel.app/public/mcp
```

### Claude Code

Run this from the project folder:

```bash
claude mcp add reddelvino -- node "$(pwd)/dist/stdio.js"
```

### Claude Desktop

Open Settings > Developer > Edit Config, add this with your own full path, then restart Claude Desktop:

```json
{
  "mcpServers": {
    "reddelvino": {
      "command": "node",
      "args": ["/full/path/to/reddelvino-mcp/dist/stdio.js"]
    }
  }
}
```

### Remote (Streamable HTTP)

```bash
MCP_API_KEY="choose-a-long-random-key" npm run start:http
```

Clients call `http://127.0.0.1:3000/mcp` with the header `Authorization: Bearer <key>`. To deploy on Vercel, import this repository and set `MCP_API_KEY` in the project's environment variables. Then connect Claude Code to it:

```bash
claude mcp add --transport http reddelvino-remote https://YOUR-PROJECT.vercel.app/mcp --header "Authorization: Bearer YOUR-KEY"
```

The same server also answers at `/public/mcp` without a key, because the catalogue is public and every tool is read-only.

On other hosts, also set `HOST=0.0.0.0`.

## How it is organised

- `src/catalog.ts`: search and recommendation logic, with no MCP code
- `src/mcp.ts`: the MCP tools and resource
- `src/stdio.ts`: local transport
- `src/http.ts`: remote transport, API key check and request logs
- `src/index.ts`: starts remote mode, locally or on Vercel
- `test/`: unit tests, plus a real MCP client that calls every tool over both transports

## Limits

- Prices and stock are a snapshot from 23 December 2026, not live data.
- It has one shared API key. Serving several clients would need a key per client, or OAuth.

Built with Claude as an AI coding assistant.
