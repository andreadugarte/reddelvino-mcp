// Remote mode: the same server over Streamable HTTP.
// /mcp needs an API key. /public/mcp is open, because the catalogue is public and every tool is read-only.
import { createHash, timingSafeEqual } from "node:crypto";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { createMcpExpressApp } from "@modelcontextprotocol/sdk/server/express.js";
import type { Express, NextFunction, Request, Response } from "express";
import { createServer } from "./mcp.js";

// Hashing first gives equal lengths, which timingSafeEqual needs.
function sameKey(given: string, expected: string): boolean {
  const hash = (text: string) => createHash("sha256").update(text).digest();
  return timingSafeEqual(hash(given), hash(expected));
}

export function createHttpApp(options: { apiKey: string | undefined; host: string }): Express {
  const app = createMcpExpressApp({ host: options.host });

  app.get("/health", (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  app.use(["/mcp", "/public/mcp"], (req: Request, res: Response, next: NextFunction) => {
    const started = Date.now();
    res.on("finish", () => {
      // Log what was called, never the key or the arguments.
      console.error(JSON.stringify({ path: req.baseUrl, method: req.body?.method, status: res.statusCode, ms: Date.now() - started }));
    });
    next();
  });

  app.use("/mcp", (req: Request, res: Response, next: NextFunction) => {
    if (!options.apiKey) {
      // Fail closed: without a configured key, nobody gets in.
      res.status(503).json({ error: "MCP_API_KEY is not set on the server" });
      return;
    }
    const key = (req.headers.authorization ?? "").replace(/^Bearer /, "");
    if (!sameKey(key, options.apiKey)) {
      res.status(401).json({ error: "Missing or wrong API key" });
      return;
    }
    next();
  });

  app.post(["/mcp", "/public/mcp"], async (req: Request, res: Response) => {
    // Stateless: a fresh server per request, so any instance can answer any call.
    const server = createServer();
    const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined });
    res.on("close", () => {
      void transport.close();
      void server.close();
    });
    await server.connect(transport);
    await transport.handleRequest(req, res, req.body);
  });

  app.all(["/mcp", "/public/mcp"], (_req: Request, res: Response) => {
    res.status(405).set("Allow", "POST").json({ error: "Use POST" });
  });

  return app;
}
