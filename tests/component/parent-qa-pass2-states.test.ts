/**
 * QA Pass 2 (parent pages): empty state rendering of FetchStateView.
 * Renders the real component to static markup (no browser).
 * PAR-QA-02 expects the Indonesian empty message when a tab's API returns
 * an empty list. Expected to FAIL until the defect is fixed.
 */
import { test, expect } from "bun:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { FetchStateView } from "@/components/parent/FetchStateView";

function render(data: unknown, emptyMessage?: string): string {
  return renderToStaticMarkup(
    createElement(
      FetchStateView,
      {
        state: { status: "success", contextId: "child-1", data },
        expectedContextId: "child-1",
        onRetry: () => {},
        emptyMessage,
      } as never,
      createElement("div", null, "LIST-CONTENT"),
    ),
  );
}

test("QA control: FetchStateView renders children for a non-empty list response", () => {
  const html = render({ attendance: [{ id: "a" }] }, "Belum ada catatan kehadiran.");
  expect(html).toContain("LIST-CONTENT");
  expect(html).not.toContain("Belum ada catatan kehadiran.");
});

test("PAR-QA-02: an empty attendance response shows the Indonesian empty message", () => {
  const html = render({ attendance: [] }, "Belum ada catatan kehadiran.");
  expect(html).toContain("Belum ada catatan kehadiran.");
});
