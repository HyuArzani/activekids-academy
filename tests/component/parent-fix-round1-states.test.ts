/**
 * Parent pages, fix round 1: state rendering of FetchStateView (items 9, 10,
 * 17). Renders the real component to static markup (no browser). The
 * "PAR-QA-02" case in parent-qa-pass2-states covers the attendance tab.
 */
import { test, expect } from "bun:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { FetchStateView } from "@/components/parent/FetchStateView";
import type { FetchState } from "@/lib/parent-ui/useContextFetch";

function render(state: FetchState<unknown>, emptyMessage?: string): string {
  return renderToStaticMarkup(
    createElement(
      FetchStateView,
      { state, expectedContextId: "child-1", onRetry: () => {}, emptyMessage },
      createElement("div", null, "LIST-CONTENT"),
    ),
  );
}

test("empty packages response shows the Indonesian empty message, not the list", () => {
  const html = render({ status: "success", contextId: "child-1", data: { packages: [] } }, "Belum ada paket terdaftar.");
  expect(html).toContain("Belum ada paket terdaftar.");
  expect(html).not.toContain("LIST-CONTENT");
});

test("empty schedule response shows its empty message", () => {
  const html = render({ status: "success", contextId: "child-1", data: { schedule: [] } }, "Belum ada jadwal latihan.");
  expect(html).toContain("Belum ada jadwal latihan.");
});

test("while loading, the empty message is not shown", () => {
  const html = render({ status: "loading", contextId: "child-1" }, "Belum ada jadwal latihan.");
  expect(html).toContain("Memuat");
  expect(html).not.toContain("Belum ada jadwal latihan.");
});

test("an error shows the mapped message and a 44 px retry button", () => {
  const html = render({ status: "error", contextId: "child-1", message: "Server sedang bermasalah. Silakan coba lagi nanti." });
  expect(html).toContain("Server sedang bermasalah. Silakan coba lagi nanti.");
  expect(html).toContain("Coba lagi");
  expect(html).toContain("min-h-11");
});

test("a non-empty list renders its content", () => {
  const html = render({ status: "success", contextId: "child-1", data: { videos: [{ id: "v" }] } }, "Belum ada video latihan.");
  expect(html).toContain("LIST-CONTENT");
  expect(html).not.toContain("Belum ada video latihan.");
});
