// Remote mode entry point. Vercel imports the exported app; elsewhere it listens on a port.
// Settings come from environment variables, never from code.
import type { Express } from "express";
import { createHttpApp } from "./http.js";

const onVercel = Boolean(process.env.VERCEL);
const host = process.env.HOST ?? (onVercel ? "0.0.0.0" : "127.0.0.1");
const port = Number(process.env.PORT ?? 3000);

const app: Express = createHttpApp({ apiKey: process.env.MCP_API_KEY, host });

if (!onVercel) {
  app.listen(port, host, () => console.error(`reddelvino MCP server on http://${host}:${port}/mcp`));
}

export default app;
