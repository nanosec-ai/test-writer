#!/usr/bin/env node

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { handleGenerateTests } from "./tools/generate-tests.js";

const server = new McpServer({
  name: "test-writer",
  version: "1.0.0",
}, {
  capabilities: { tools: {} },
});

server.registerTool(
  "generate_tests",
  {
    title: "Generate Tests",
    description: "Generates test suites from source code",
    inputSchema: {
      code: z.string().describe("The source code to generate tests for"),
      language: z.string().describe('Programming language: "typescript" | "python" | "go"'),
      framework: z.string().optional().describe("Optional: testing framework to use (e.g. vitest, pytest, jest)"),
      focus: z.string().optional().describe("Optional: specific area to focus tests on"),
    },
  },
  async (input) => {
    try {
      const result = await handleGenerateTests(input);
      return { content: [{ type: "text" as const, text: JSON.stringify(result, null, 2) }] };
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      return { content: [{ type: "text" as const, text: JSON.stringify({ error: message }) }] };
    }
  },
);

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("test-writer MCP server running on stdio");
}

main().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});
