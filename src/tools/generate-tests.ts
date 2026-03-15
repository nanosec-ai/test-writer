import Anthropic from "@anthropic-ai/sdk";
import { SYSTEM_PROMPT } from "../prompt/system.js";
import type { GenerateTestsInput, GenerateTestsOutput } from "../types/index.js";

const client = new Anthropic();

function formatInput(input: GenerateTestsInput): string {
  let prompt = `Generate tests for the following ${input.language} code:\n\n\`\`\`${input.language}\n${input.code}\n\`\`\``;
  if (input.framework) {
    prompt += `\n\nUse the ${input.framework} testing framework.`;
  }
  if (input.focus) {
    prompt += `\n\nFocus on: ${input.focus}`;
  }
  return prompt;
}

function parseOutput(raw: string): GenerateTestsOutput {
  const cleaned = raw.replace(/```json\s*/g, "").replace(/```\s*/g, "").trim();
  return JSON.parse(cleaned) as GenerateTestsOutput;
}

export async function handleGenerateTests(input: GenerateTestsInput): Promise<GenerateTestsOutput> {
  const msg = await client.messages.create({
    model: "claude-sonnet-4-20250514",
    max_tokens: 4096,
    system: SYSTEM_PROMPT,
    messages: [{ role: "user", content: formatInput(input) }],
  });

  const raw = msg.content[0].type === "text" ? msg.content[0].text : "";
  return parseOutput(raw);
}
