/**
 * Errors the service layer throws on purpose. The route wrapper in
 * ./route.ts turns each one into an HTTP response, so services never need
 * to know about HTTP status codes being sent.
 */
export class AppError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = new.target.name;
  }
}

export class UnauthorizedError extends AppError {
  constructor() {
    super(401, "unauthorized", "Sign in to continue.");
  }
}

/**
 * Also used when the record exists but belongs to someone else: answering
 * 404 instead of 403 does not reveal that another user's ticket exists.
 */
export class NotFoundError extends AppError {
  constructor(what = "Resource") {
    super(404, "not_found", `${what} not found.`);
  }
}

export class ValidationError extends AppError {
  constructor(message: string, details?: unknown) {
    super(400, "invalid_request", message, details);
  }
}

export class ConflictError extends AppError {
  constructor(message: string) {
    super(409, "conflict", message);
  }
}
