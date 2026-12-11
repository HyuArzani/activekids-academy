/**
 * Which view the register page opens on after a reload or navigation. Pure
 * function, called with data.
 */
import { describe, expect, test } from "bun:test";
import { resolveRegistrationReturn } from "@/components/public/registration-return";

const RECORD = {
  applicationId: "qa-ref-0001",
  parentFirstName: "QA-Orang",
  childFullName: "QA-Anak Satu",
};

describe("resolveRegistrationReturn", () => {
  test("after a submit (marker in the URL) with a stored record, the success screen shows", () => {
    expect(resolveRegistrationReturn({ terkirim: true, stored: RECORD })).toEqual({
      success: RECORD,
      clearStored: false,
    });
  });

  test("a refresh on the success screen keeps the same record", () => {
    const first = resolveRegistrationReturn({ terkirim: true, stored: RECORD });
    const again = resolveRegistrationReturn({ terkirim: true, stored: RECORD });
    expect(again.success).toEqual(first.success);
  });

  test("opening the register view without the marker shows the form and clears the record", () => {
    expect(resolveRegistrationReturn({ terkirim: false, stored: RECORD })).toEqual({
      success: null,
      clearStored: true,
    });
  });

  test("the marker without a stored record shows the form", () => {
    expect(resolveRegistrationReturn({ terkirim: true, stored: null })).toEqual({
      success: null,
      clearStored: true,
    });
  });

  test("a malformed stored record is never shown", () => {
    const malformed = { parentFirstName: "QA-Orang", childFullName: "QA-Anak" };
    expect(resolveRegistrationReturn({ terkirim: true, stored: malformed })).toEqual({
      success: null,
      clearStored: true,
    });
    expect(resolveRegistrationReturn({ terkirim: true, stored: "not-an-object" })).toEqual({
      success: null,
      clearStored: true,
    });
  });
});
