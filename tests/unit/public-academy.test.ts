/**
 * The default academy of the public pages, and the links that keep the
 * academy of the URL. Pure functions, called with data.
 */
import { describe, expect, test } from "bun:test";
import {
  DEFAULT_PUBLIC_ACADEMY_ID,
  hrefWithAcademy,
  publicAcademyIdFromParam,
} from "@/lib/domain/public-academy";

const OTHER_ACADEMY = "00000000-0000-0000-0000-0000000000aa";

describe("publicAcademyIdFromParam", () => {
  test("a missing or blank value is the default academy", () => {
    expect(publicAcademyIdFromParam(null)).toBe(DEFAULT_PUBLIC_ACADEMY_ID);
    expect(publicAcademyIdFromParam(undefined)).toBe(DEFAULT_PUBLIC_ACADEMY_ID);
    expect(publicAcademyIdFromParam("")).toBe(DEFAULT_PUBLIC_ACADEMY_ID);
    expect(publicAcademyIdFromParam("   ")).toBe(DEFAULT_PUBLIC_ACADEMY_ID);
  });

  test("a value is trimmed and used as the academy", () => {
    expect(publicAcademyIdFromParam(` ${OTHER_ACADEMY} `)).toBe(OTHER_ACADEMY);
  });

  test("the default is the seed academy id", () => {
    expect(DEFAULT_PUBLIC_ACADEMY_ID).toBe("00000000-0000-0000-0000-000000000001");
  });
});

describe("hrefWithAcademy", () => {
  test("the default academy leaves every link unchanged", () => {
    expect(hrefWithAcademy("/coaches", DEFAULT_PUBLIC_ACADEMY_ID)).toBe("/coaches");
    expect(hrefWithAcademy("/domain?view=register", undefined)).toBe("/domain?view=register");
  });

  test("another academy is added after an existing query", () => {
    expect(hrefWithAcademy("/domain?view=register", OTHER_ACADEMY)).toBe(
      `/domain?view=register&academyId=${OTHER_ACADEMY}`,
    );
  });

  test("another academy starts a query when there is none", () => {
    expect(hrefWithAcademy("/coaches", OTHER_ACADEMY)).toBe(`/coaches?academyId=${OTHER_ACADEMY}`);
  });

  test("a hash link keeps its hash after the academy", () => {
    expect(hrefWithAcademy("/#programs", OTHER_ACADEMY)).toBe(
      `/?academyId=${OTHER_ACADEMY}#programs`,
    );
  });

  test("the academy value is encoded", () => {
    expect(hrefWithAcademy("/coaches", "a&b=c")).toBe("/coaches?academyId=a%26b%3Dc");
  });
});
