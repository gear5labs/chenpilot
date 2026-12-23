import logger from "../../config/logger";

export interface ExecutionBudgetOptions {
  maxPlannerRetries?: number;
  maxToolCalls?: number;
  maxDurationMs?: number;
}

export class ExecutionBudgetExceededError extends Error {
  public readonly budgetType: "retries" | "tool_calls" | "duration";
  constructor(budgetType: "retries" | "tool_calls" | "duration", message: string) {
    super(message);
    this.name = "ExecutionBudgetExceededError";
    this.budgetType = budgetType;
    Object.setPrototypeOf(this, ExecutionBudgetExceededError.prototype);
  }
}

export class ExecutionBudget {
  private maxPlannerRetries: number;
  private maxToolCalls: number;
  private maxDurationMs: number;
  
  private plannerRetriesUsed: number = 0;
  private toolCallsUsed: number = 0;
  private startTime: number = Date.now();

  constructor(options: ExecutionBudgetOptions = {}) {
    this.maxPlannerRetries = options.maxPlannerRetries ?? 3;
    this.maxToolCalls = options.maxToolCalls ?? 20;
    this.maxDurationMs = options.maxDurationMs ?? 60000;
  }

  public consumePlannerRetry(): void {
    this.checkDuration();
    if (this.plannerRetriesUsed >= this.maxPlannerRetries) {
      throw new ExecutionBudgetExceededError(
        "retries",
        `Execution budget exceeded: max planner retries (${this.maxPlannerRetries}) reached.`
      );
    }
    this.plannerRetriesUsed++;
    logger.debug("Consumed planner retry budget", { used: this.plannerRetriesUsed, max: this.maxPlannerRetries });
  }

  public consumeToolCall(): void {
    this.checkDuration();
    if (this.toolCallsUsed >= this.maxToolCalls) {
      throw new ExecutionBudgetExceededError(
        "tool_calls",
        `Execution budget exceeded: max tool calls (${this.maxToolCalls}) reached.`
      );
    }
    this.toolCallsUsed++;
    logger.debug("Consumed tool call budget", { used: this.toolCallsUsed, max: this.maxToolCalls });
  }

  public checkDuration(): void {
    const elapsed = Date.now() - this.startTime;
    if (elapsed > this.maxDurationMs) {
      throw new ExecutionBudgetExceededError(
        "duration",
        `Execution budget exceeded: maximum duration (${this.maxDurationMs}ms) exceeded (elapsed: ${elapsed}ms).`
      );
    }
  }

  public getUsage() {
    return {
      plannerRetriesUsed: this.plannerRetriesUsed,
      maxPlannerRetries: this.maxPlannerRetries,
      toolCallsUsed: this.toolCallsUsed,
      maxToolCalls: this.maxToolCalls,
      elapsedMs: Date.now() - this.startTime,
      maxDurationMs: this.maxDurationMs,
    };
  }
}
