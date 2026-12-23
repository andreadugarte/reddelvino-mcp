// Local mode: Claude Desktop or Claude Code starts this file as a child process
// and talks to it over standard input and output.
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { createServer } from "./mcp.js";

await createServer().connect(new StdioServerTransport());

// stdout carries the protocol, so logs must go to stderr.
console.error("reddelvino MCP server running on stdio");
