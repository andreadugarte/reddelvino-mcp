// Connects as a real MCP client, once per transport, and runs the same checks.
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { createHttpApp } from "../dist/http.js";

const apiKey = "test-key";
let httpServer;
let url;

before(async () => {
  httpServer = createHttpApp({ apiKey, host: "127.0.0.1" }).listen(0, "127.0.0.1");
  await new Promise((resolve) => httpServer.once("listening", resolve));
  url = new URL(`http://127.0.0.1:${httpServer.address().port}/mcp`);
});

after(() => {
  httpServer.closeAllConnections();
  httpServer.close();
});

const transports = {
  stdio: () =>
    new StdioClientTransport({
      command: process.execPath,
      args: [fileURLToPath(new URL("../dist/stdio.js", import.meta.url))],
      stderr: "ignore",
    }),
  "public http": () => new StreamableHTTPClientTransport(new URL("/public/mcp", url)),
  http: () =>
    new StreamableHTTPClientTransport(url, {
      requestInit: { headers: { Authorization: `Bearer ${apiKey}` } },
    }),
};

for (const [name, makeTransport] of Object.entries(transports)) {
  test(`every tool and the resource work over ${name}`, async () => {
    const client = new Client({ name: "test-client", version: "1.0.0" });
    await client.connect(makeTransport());
    const call = async (tool, args = {}) => {
      const result = await client.callTool({ name: tool, arguments: args });
      return { result, data: result.isError ? null : JSON.parse(result.content[0].text) };
    };

    try {
      const { tools } = await client.listTools();
      assert.deepEqual(tools.map((t) => t.name).sort(), ["get_wine", "list_brands", "recommend_wine", "search_wines"]);

      assert.equal((await call("search_wines", { query: "carmenere" })).data.count, 4);
      assert.equal((await call("get_wine", { slug: "don-dago-merlot" })).data.price, 10000);
      assert.equal((await call("list_brands")).data.length, 9);
      assert.equal((await call("recommend_wine", { budget: 14000, style: "red" })).data.wines.length, 3);

      // Bad input comes back as a tool error, not a crash.
      assert.equal((await call("get_wine", { slug: "nope" })).result.isError, true);
      assert.equal((await call("recommend_wine", { budget: -5, style: "red" })).result.isError, true);

      const resource = await client.readResource({ uri: "reddelvino://catalog" });
      assert.equal(JSON.parse(resource.contents[0].text).wines.length, 24);
    } finally {
      await client.close();
    }
  });
}

test("HTTP rejects a missing or wrong API key", async () => {
  for (const headers of [{}, { Authorization: "Bearer wrong" }]) {
    const res = await fetch(url, { method: "POST", headers });
    assert.equal(res.status, 401);
  }
});

test("HTTP refuses everyone when no API key is configured", async () => {
  const open = createHttpApp({ apiKey: undefined, host: "127.0.0.1" }).listen(0, "127.0.0.1");
  await new Promise((resolve) => open.once("listening", resolve));
  const res = await fetch(`http://127.0.0.1:${open.address().port}/mcp`, { method: "POST" });
  assert.equal(res.status, 503);
  open.closeAllConnections();
  open.close();
});
