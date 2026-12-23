import { ExecutionBudget, ExecutionBudgetExceededError } from "../budgeting/ExecutionBudget";

describe("ExecutionBudget", () => {
  it("should allow consuming planner retries within budget", () => {
    const budget = new ExecutionBudget({ maxPlannerRetries: 2, maxToolCalls: 10 });
    expect(() => budget.consumePlannerRetry()).not.toThrow();
    expect(() => budget.consumePlannerRetry()).not.toThrow();
    expect(() => budget.consumePlannerRetry()).toThrow(ExecutionBudgetExceededError);
  });

  it("should allow consuming tool calls within budget", () => {
    const budget = new ExecutionBudget({ maxPlannerRetries: 3, maxToolCalls: 2 });
    expect(() => budget.consumeToolCall()).not.toThrow();
    expect(() => budget.consumeToolCall()).not.toThrow();
    expect(() => budget.consumeToolCall()).toThrow(ExecutionBudgetExceededError);
  });

  it("should enforce max duration budget", () => {
    const budget = new ExecutionBudget({ maxDurationMs: 1 });
    // Force elapsed time check by waiting slightly or mocking Date.now if needed,
    // or testing checkDuration directly with expired start time.
    const originalNow = Date.now;
    try {
      const start = originalNow();
      jest.spyOn(Date, "now").mockReturnValue(start + 10);
      expect(() => budget.checkDuration()).toThrow(ExecutionBudgetExceededError);
    } finally {
      jest.spyOn(Date, "now").mockImplementation(originalNow);
    }
  });
});
