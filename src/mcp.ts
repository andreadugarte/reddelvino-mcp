// The MCP server: four tools and one resource, all read-only.
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import {
  STYLES,
  getWine,
  listBrands,
  loadCatalog,
  recommendWines,
  searchWines,
} from "./catalog.js";

const catalog = loadCatalog();

// Tools answer with text, so results are sent as JSON the model can read.
function reply(data: unknown) {
  return { content: [{ type: "text" as const, text: JSON.stringify(data, null, 2) }] };
}

const readOnly = { readOnlyHint: true, openWorldHint: false };
const stockNote = `Prices are in CLP. Prices and stock are from ${catalog.snapshotDate}.`;

export function createServer(): McpServer {
  const server = new McpServer({ name: "reddelvino", version: "1.0.0" });

  server.registerTool(
    "search_wines",
    {
      title: "Search wines",
      description: `Search the Red del Vino catalogue. Accents are ignored. ${stockNote}`,
      inputSchema: {
        query: z.string().optional().describe("Free text, e.g. 'gran reserva'"),
        grape: z.string().optional().describe("Grape, e.g. 'carmenere'"),
        brand: z.string().optional().describe("Brand, e.g. 'La Pascuala'"),
        maxPrice: z.number().positive().optional().describe("Highest price in CLP"),
        inStockOnly: z.boolean().optional().describe("Leave out sold-out wines"),
      },
      annotations: readOnly,
    },
    async (filters) => {
      const wines = searchWines(catalog.wines, filters);
      return reply({ count: wines.length, wines });
    },
  );

  server.registerTool(
    "get_wine",
    {
      title: "Get one wine",
      description: `Get one wine by its slug, as returned by search_wines. ${stockNote}`,
      inputSchema: { slug: z.string().describe("e.g. 'campesino-carmenere'") },
      annotations: readOnly,
    },
    async ({ slug }) => {
      const wine = getWine(catalog.wines, slug);
      if (!wine) {
        return { ...reply({ error: `No wine with slug '${slug}'. Try search_wines.` }), isError: true };
      }
      return reply(wine);
    },
  );

  server.registerTool(
    "list_brands",
    {
      title: "List brands",
      description: "List every brand with how many wines it has and how many are in stock.",
      annotations: readOnly,
    },
    async () => reply(listBrands(catalog.wines)),
  );

  server.registerTool(
    "recommend_wine",
    {
      title: "Recommend wines",
      description: `Recommend up to three in-stock wines for a budget and style. ${stockNote}`,
      inputSchema: {
        budget: z.number().positive().describe("Most the customer will pay per bottle, in CLP"),
        style: z.enum(STYLES).describe("Wine style"),
      },
      annotations: readOnly,
    },
    async ({ budget, style }) => {
      const wines = recommendWines(catalog.wines, budget, style);
      return reply(wines.length ? { wines } : { wines, note: "Nothing in stock fits. Raise the budget or change style." });
    },
  );

  server.registerResource(
    "catalog",
    "reddelvino://catalog",
    { title: "Full catalogue", description: "All wines as JSON", mimeType: "application/json" },
    async (uri) => ({
      contents: [{ uri: uri.href, mimeType: "application/json", text: JSON.stringify(catalog) }],
    }),
  );

  return server;
}
