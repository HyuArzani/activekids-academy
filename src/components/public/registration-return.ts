/** What the registration form keeps after a successful submit. */
export interface RegistrationSuccessRecord {
  applicationId: string;
  parentFirstName: string;
  childFullName: string;
}

function isSuccessRecord(value: unknown): value is RegistrationSuccessRecord {
  if (typeof value !== "object" || value === null) return false;
  const record = value as Record<string, unknown>;
  return (
    typeof record.applicationId === "string" &&
    typeof record.parentFirstName === "string" &&
    typeof record.childFullName === "string"
  );
}

/**
 * Decides whether the success screen shows on load. It shows only when the
 * URL carries the sent marker (`terkirim=1`, added after a submit) and a
 * valid record is stored. Otherwise the form shows, and the stored record is
 * cleared, so a later visit to the register view is blank.
 */
export function resolveRegistrationReturn(input: {
  terkirim: boolean;
  stored: unknown;
}): { success: RegistrationSuccessRecord | null; clearStored: boolean } {
  if (input.terkirim && isSuccessRecord(input.stored)) {
    return { success: input.stored, clearStored: false };
  }
  return { success: null, clearStored: true };
}
