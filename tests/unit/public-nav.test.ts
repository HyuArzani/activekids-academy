/**
 * The nav and footer links to empty sections. Pure functions, called with
 * data. The same rule runs on the landing, coaches, register, status and 404
 * views.
 */
import { describe, expect, test } from "bun:test";
import {
  ALL_CONTENT_NAV_IDS,
  computeHiddenNav,
  hiddenNavFor,
  type NavSourceConfig,
} from "@/components/public/public-nav";
import { publicSiteConfig } from "@/config/public-site";

const EMPTY_CONFIG: NavSourceConfig = {
  contact: { phone: "", email: "", whatsapp: "" },
  socialLinks: { instagram: "", youtube: "", tiktok: "" },
  coaches: { profiles: [] },
};

const CMS_FULL = {
  content: {
    coaches: [{ name: "QA-Pelatih Satu" }],
    schedules: [{ day: "Selasa", time: "16:00" }],
    contact: { phone: "08000000001" },
  },
};

describe("computeHiddenNav", () => {
  test("nothing known: coaches, schedule and contact are all hidden", () => {
    expect(computeHiddenNav(null, EMPTY_CONFIG)).toEqual(["coaches", "schedule", "contact"]);
    expect(computeHiddenNav({ content: {} }, EMPTY_CONFIG)).toEqual([
      "coaches",
      "schedule",
      "contact",
    ]);
  });

  test("all content present: nothing is hidden", () => {
    expect(computeHiddenNav(CMS_FULL, EMPTY_CONFIG)).toEqual([]);
  });

  test("CMS coaches alone keep the coaches link", () => {
    const hidden = computeHiddenNav(
      { content: { coaches: [{ name: "QA-Pelatih" }] } },
      EMPTY_CONFIG,
    );
    expect(hidden).toEqual(["schedule", "contact"]);
  });

  test("config coach profiles alone keep the coaches link", () => {
    const config = { ...EMPTY_CONFIG, coaches: { profiles: [{ name: "QA-Pelatih Config" }] } };
    expect(computeHiddenNav(null, config)).toEqual(["schedule", "contact"]);
  });

  test("CMS schedules keep the schedule link; none hides it", () => {
    expect(computeHiddenNav({ content: { schedules: [] } }, EMPTY_CONFIG)).toContain("schedule");
    expect(
      computeHiddenNav({ content: { schedules: [{ day: "Sabtu", time: "09:00" }] } }, EMPTY_CONFIG),
    ).not.toContain("schedule");
  });

  test.each([
    ["phone", { contact: { phone: "08000000002" } }],
    ["email", { contact: { email: "qa+kontak@example.com" } }],
    ["whatsapp", { contact: { whatsapp: "08000000003" } }],
    ["social link", { socialLinks: { instagram: "https://example.com/qa" } }],
  ])("a single contact channel (%s) keeps the contact link", (_label, override) => {
    const config = { ...EMPTY_CONFIG, ...override };
    expect(computeHiddenNav(null, config)).not.toContain("contact");
  });

  test("the CMS contact is used when the config has none", () => {
    const page = { content: { contact: { email: "qa+cms@example.com" } } };
    expect(computeHiddenNav(page, EMPTY_CONFIG)).not.toContain("contact");
  });

  test("the shipped config with no landing content hides all three links", () => {
    // Used by the 404 page, which loads no data.
    expect(computeHiddenNav(null, publicSiteConfig)).toEqual(["coaches", "schedule", "contact"]);
  });
});

describe("hiddenNavFor (register and status views)", () => {
  test("hides all three links until the landing content for this academy has loaded", () => {
    expect(hiddenNavFor(null, "academy-a", EMPTY_CONFIG)).toEqual([...ALL_CONTENT_NAV_IDS]);
  });

  test("hides all three links when the loaded content is for another academy", () => {
    const loaded = { academyId: "academy-b", page: CMS_FULL };
    expect(hiddenNavFor(loaded, "academy-a", EMPTY_CONFIG)).toEqual([
      "coaches",
      "schedule",
      "contact",
    ]);
  });

  test("applies the landing rule once the content for this academy is known", () => {
    const loaded = {
      academyId: "academy-a",
      page: { content: { coaches: [{ name: "QA-Pelatih" }] } },
    };
    expect(hiddenNavFor(loaded, "academy-a", EMPTY_CONFIG)).toEqual(["schedule", "contact"]);
  });
});
