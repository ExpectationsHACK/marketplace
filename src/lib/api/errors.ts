// The API's error body: { statusCode, message, error, code? }. Validation
// failures send `message` as an array, one entry per problem.

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly code?: string,
    readonly problems: string[] = [],
  ) {
    super(message);
    this.name = "ApiError";
  }

  static async from(res: Response): Promise<ApiError> {
    let body: { message?: unknown; code?: unknown } = {};
    try {
      body = await res.json();
    } catch {
      // Not JSON (a proxy error page, say): fall back to the status text.
    }
    const problems = Array.isArray(body.message) ? body.message.map(String) : [];
    const message =
      typeof body.message === "string" ? body.message : problems[0] ?? (res.statusText || "Something went wrong");
    return new ApiError(res.status, message, typeof body.code === "string" ? body.code : undefined, problems);
  }
}

/** A message fit to show a person, whatever was thrown. */
export function errorMessage(error: unknown, fallback = "Something went wrong. Try again."): string {
  if (error instanceof ApiError) {
    if (error.status >= 500) return fallback;
    // Validation messages are written for developers ("title must be longer than..."); capitalize the first.
    const text = error.problems[0] ?? error.message;
    return text.charAt(0).toUpperCase() + text.slice(1);
  }
  return fallback;
}
