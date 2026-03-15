import { describe, it, expect, vi, beforeEach } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

/* ---------- mock Anthropic SDK ---------- */

const mockCreate = vi.hoisted(() => vi.fn());

vi.mock("@anthropic-ai/sdk", () => {
  return {
    default: class MockAnthropic {
      messages = { create: mockCreate };
    },
  };
});

/* ---------- helpers ---------- */

function fixture(name: string): string {
  return readFileSync(join(__dirname, "fixtures", name), "utf-8");
}

function fakeResponse(output: Record<string, unknown>) {
  return {
    content: [{ type: "text", text: JSON.stringify(output) }],
  };
}

/* ---------- import under test (after mock) ---------- */

const { handleGenerateTests } = await import("../src/tools/generate-tests.js");

/* ---------- tests ---------- */

describe("handleGenerateTests", () => {
  beforeEach(() => {
    mockCreate.mockReset();
  });

  it("generates tests for calculator (expect test_count >= 10)", async () => {
    const calculatorCode = fixture("calculator.ts");

    mockCreate.mockResolvedValueOnce(
      fakeResponse({
        test_code: `import { describe, it, expect } from "vitest";
import { Calculator } from "./calculator";

describe("Calculator", () => {
  const calc = new Calculator();

  it("adds two positive numbers", () => { expect(calc.add(2, 3)).toBe(5); });
  it("adds negative numbers", () => { expect(calc.add(-1, -2)).toBe(-3); });
  it("adds zero", () => { expect(calc.add(0, 0)).toBe(0); });
  it("subtracts two numbers", () => { expect(calc.subtract(5, 3)).toBe(2); });
  it("subtracts resulting in negative", () => { expect(calc.subtract(3, 5)).toBe(-2); });
  it("multiplies two numbers", () => { expect(calc.multiply(4, 3)).toBe(12); });
  it("multiplies by zero", () => { expect(calc.multiply(5, 0)).toBe(0); });
  it("divides two numbers", () => { expect(calc.divide(10, 2)).toBe(5); });
  it("throws on division by zero", () => { expect(() => calc.divide(1, 0)).toThrow("Division by zero"); });
  it("divides negative numbers", () => { expect(calc.divide(-10, 2)).toBe(-5); });
  it("handles large numbers in add", () => { expect(calc.add(Number.MAX_SAFE_INTEGER, 0)).toBe(Number.MAX_SAFE_INTEGER); });
  it("handles decimal multiplication", () => { expect(calc.multiply(0.1, 0.2)).toBeCloseTo(0.02); });
});`,
        test_count: 12,
        coverage_estimate: "high",
        notes: "Covers all four operations with happy path, error path (divide by zero), and edge cases (zero, negatives, large numbers, decimals).",
      }),
    );

    const result = await handleGenerateTests({
      code: calculatorCode,
      language: "typescript",
      framework: "vitest",
    });

    expect(result.test_count).toBeGreaterThanOrEqual(10);
    expect(result.coverage_estimate).toBe("high");
    expect(result.test_code).toContain("Calculator");
    expect(result.notes).toBeTruthy();

    // Verify the Anthropic API was called with correct params
    expect(mockCreate).toHaveBeenCalledOnce();
    const callArgs = mockCreate.mock.calls[0][0];
    expect(callArgs.model).toBe("claude-sonnet-4-20250514");
    expect(callArgs.max_tokens).toBe(4096);
    expect(callArgs.messages[0].content).toContain("typescript");
    expect(callArgs.messages[0].content).toContain("vitest");
  });

  it("generates tests for api handler (expect tests for auth, validation)", async () => {
    const apiCode = fixture("api_handler.py");

    mockCreate.mockResolvedValueOnce(
      fakeResponse({
        test_code: `import pytest
from fastapi.testclient import TestClient
from api_handler import app

client = TestClient(app)

def test_create_user_success():
    resp = client.post("/users", json={"username": "bob", "email": "bob@test.com", "age": 25}, headers={"Authorization": "Bearer valid-secret-token"})
    assert resp.status_code == 200

def test_create_user_missing_auth():
    resp = client.post("/users", json={"username": "bob", "email": "bob@test.com", "age": 25})
    assert resp.status_code == 422

def test_create_user_invalid_token():
    resp = client.post("/users", json={"username": "bob", "email": "bob@test.com", "age": 25}, headers={"Authorization": "Bearer wrong-token"})
    assert resp.status_code == 403

def test_create_user_reserved_username():
    resp = client.post("/users", json={"username": "admin", "email": "a@test.com", "age": 30}, headers={"Authorization": "Bearer valid-secret-token"})
    assert resp.status_code == 400

def test_create_user_invalid_username():
    resp = client.post("/users", json={"username": "bad user!", "email": "b@test.com", "age": 20}, headers={"Authorization": "Bearer valid-secret-token"})
    assert resp.status_code == 422

def test_create_user_invalid_age():
    resp = client.post("/users", json={"username": "bob", "email": "b@test.com", "age": -5}, headers={"Authorization": "Bearer valid-secret-token"})
    assert resp.status_code == 422

def test_get_user_success():
    resp = client.get("/users/1", headers={"Authorization": "Bearer valid-secret-token"})
    assert resp.status_code == 200

def test_get_user_invalid_id():
    resp = client.get("/users/0", headers={"Authorization": "Bearer valid-secret-token"})
    assert resp.status_code == 400
`,
        test_count: 8,
        coverage_estimate: "high",
        notes: "Tests cover authentication (missing auth, invalid token), input validation (username, age), authorization, and happy paths for both endpoints.",
      }),
    );

    const result = await handleGenerateTests({
      code: apiCode,
      language: "python",
      framework: "pytest",
    });

    expect(result.test_count).toBeGreaterThanOrEqual(5);
    expect(result.coverage_estimate).toBe("high");
    // Verify auth and validation are covered in test code or notes
    expect(result.test_code + result.notes).toMatch(/auth/i);
    expect(result.test_code + result.notes).toMatch(/valid/i);

    const callArgs = mockCreate.mock.calls[0][0];
    expect(callArgs.messages[0].content).toContain("python");
    expect(callArgs.messages[0].content).toContain("pytest");
  });

  it("handles empty function (expect minimal test)", async () => {
    const emptyCode = fixture("empty_function.ts");

    mockCreate.mockResolvedValueOnce(
      fakeResponse({
        test_code: `import { describe, it, expect } from "vitest";
import { processData } from "./empty_function";

describe("processData", () => {
  it("throws not implemented error", () => {
    expect(() => processData("anything")).toThrow("not implemented");
  });

  it("throws for null input", () => {
    expect(() => processData(null)).toThrow("not implemented");
  });
});`,
        test_count: 2,
        coverage_estimate: "low",
        notes: "Function is a stub that always throws. Only error path tests possible.",
      }),
    );

    const result = await handleGenerateTests({
      code: emptyCode,
      language: "typescript",
    });

    expect(result.test_count).toBeGreaterThanOrEqual(1);
    expect(result.test_count).toBeLessThanOrEqual(5);
    expect(result.coverage_estimate).toBe("low");
    expect(result.test_code).toContain("not implemented");
  });

  it("validates output schema structure", async () => {
    const calculatorCode = fixture("calculator.ts");

    mockCreate.mockResolvedValueOnce(
      fakeResponse({
        test_code: "// test code here",
        test_count: 3,
        coverage_estimate: "medium",
        notes: "Basic coverage",
      }),
    );

    const result = await handleGenerateTests({
      code: calculatorCode,
      language: "typescript",
    });

    // Validate all required fields exist and have correct types
    expect(result).toHaveProperty("test_code");
    expect(result).toHaveProperty("test_count");
    expect(result).toHaveProperty("coverage_estimate");
    expect(result).toHaveProperty("notes");

    expect(typeof result.test_code).toBe("string");
    expect(typeof result.test_count).toBe("number");
    expect(["high", "medium", "low"]).toContain(result.coverage_estimate);
    expect(typeof result.notes).toBe("string");
  });
});
