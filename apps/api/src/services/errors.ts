// One error type for all business-rule failures. REST turns it into a 4xx JSON body and
// MCP returns it as a tool result with isError=true, so the AI can read the reason and explain it.
export class AppError extends Error {
  constructor(public code: string, message: string, public details?: unknown, public status = 400) {
    super(message);
  }
  toJSON() { return { error: this.code, message: this.message, details: this.details }; }
}
