export type ErrorCode =
  | "FORBIDDEN"
  | "VALIDATION"
  | "NOT_FOUND"
  | "ALREADY_REVIEWED"
  | "DATE_OUT_OF_RANGE"
  | "PENDING_WITHDRAWAL_EXISTS"
  | "OVERDRAFT_REQUIRES_PERMISSION"
  | "NOTHING_TO_SETTLE"
  | "ALREADY_REVERSED"
  | "LAST_ADMIN"
  | "INVALID_CREDENTIALS"
  | "TOO_MANY_ATTEMPTS";

export class DomainError extends Error {
  constructor(public code: ErrorCode, message?: string) {
    super(message ?? code);
    this.name = "DomainError";
  }
}

export function isUniqueViolation(e: unknown): boolean {
  return typeof e === "object" && e !== null && (e as { code?: string }).code === "P2002";
}
