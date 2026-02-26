import { normalizeError } from "../api/client";

export function getErrorMessage(error: unknown) {
  return normalizeError(error).message;
}
