import { act, cleanup, render, screen } from "@testing-library/react";
import { StrictMode } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { HomeAdvertisement } from "@/components/customer/HomeAdvertisement";
import { setAdDraftPreview } from "@/lib/preview";
import type { Offer } from "@/lib/api";

const offer: Offer = {
  id: "a",
  title: "Published",
  subtitle: "",
  tag: "",
  cta: "",
  image: "",
  active: true,
  linkType: "external",
  linkTarget: "https://example.com/",
};

const idle = 30 * 60 * 1000;
function visit(elapsed = 0, enabled = true, ad = offer) {
  cleanup();
  vi.advanceTimersByTime(elapsed);
  render(
    <StrictMode>
      <HomeAdvertisement offers={[ad]} enabled={enabled} />
    </StrictMode>,
  );
  return !!screen.queryByText("Published");
}

beforeEach(() => {
  vi.useFakeTimers();
  localStorage.clear();
  sessionStorage.clear();
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

it("shows once on visits 1, 4 and 7, counting inactivity from the latest visit", () => {
  expect(visit()).toBe(true);
  expect(visit(idle - 1)).toBe(false);
  expect(visit(2)).toBe(false);
  expect(Array.from({ length: 6 }, () => visit(idle))).toEqual([
    false,
    false,
    true,
    false,
    false,
    true,
  ]);
});

it("waits for a valid eligible offer and ignores one-use previews", () => {
  expect(visit(0, false)).toBe(false);
  expect(visit(0, true, { ...offer, active: false })).toBe(false);
  expect(visit(0, true, { ...offer, linkTarget: "javascript:void(0)" })).toBe(false);
  setAdDraftPreview({ ...offer, title: "Draft" });
  expect(visit()).toBe(false);
  expect(screen.queryByText("Draft")).not.toBeNull();
  expect(visit()).toBe(true);
  expect(visit()).toBe(false);
});

it("does not re-open on offer refetch or a browser back/forward cache restore", () => {
  const view = render(<HomeAdvertisement offers={[offer]} enabled />);
  expect(screen.queryByText("Published")).not.toBeNull();
  act(() => {
    window.dispatchEvent(new Event("pagehide"));
  });
  view.rerender(<HomeAdvertisement offers={[{ ...offer, id: "b" }]} enabled />);
  expect(screen.queryByText("Published")).toBeNull();
});

it("waits for offers and never reopens a withdrawn ad", () => {
  const view = render(<HomeAdvertisement offers={[]} enabled />);
  view.rerender(<HomeAdvertisement offers={[offer]} enabled />);
  expect(screen.queryByText("Published")).not.toBeNull();
  view.rerender(<HomeAdvertisement offers={[offer]} enabled={false} />);
  view.rerender(<HomeAdvertisement offers={[offer]} enabled />);
  expect(screen.queryByText("Published")).toBeNull();
});

it("does not risk repeated popups when storage is disabled", () => {
  vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
    throw new Error("Blocked");
  });
  expect(visit()).toBe(false);
});
