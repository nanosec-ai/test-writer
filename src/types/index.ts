export interface GenerateTestsInput {
  code: string;
  language: string;
  framework?: string;
  focus?: string;
}

export interface GenerateTestsOutput {
  test_code: string;
  test_count: number;
  coverage_estimate: "high" | "medium" | "low";
  notes: string;
}
