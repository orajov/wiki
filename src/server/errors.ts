export type ErrorStatus = 403 | 404 | 409 | 413 | 422;

/** An error whose message is safe and useful to show to the user. */
export class AppError extends Error {
  readonly status: ErrorStatus;

  constructor(status: ErrorStatus, message: string) {
    super(message);
    this.name = "AppError";
    this.status = status;
  }
}

export function isMissingFile(error: unknown): boolean {
  return error instanceof Error && "code" in error && (error.code === "ENOENT" || error.code === "ENOTDIR");
}
