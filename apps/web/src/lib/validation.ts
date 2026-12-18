import type { ZodError } from "zod";

/** Maps a ZodError to `{ fieldPath: firstErrorMessage }` for form display. */
export function zodFieldErrors(error: ZodError): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".") || "_form";
    if (!(key in errors)) {
      errors[key] = issue.message;
    }
  }
  return errors;
}
