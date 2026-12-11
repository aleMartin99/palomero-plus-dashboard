export class AdminApiError extends Error {
  status?: number;
  constructor(message: string, status?: number) {
    super(message);
    this.status = status;
  }
}

/** Thrown when the signed-in email isn't on the dashboard's allowlist. */
export class NotAuthorizedError extends AdminApiError {}
