import { describe, expect, it } from "vitest";
import { activeTabId } from "./TopHubNav";
import { foreignActiveTabId } from "./ForeignHubNav";
import { pickRandomNext } from "./DealsBanner";

describe("TopHubNav activeTabId", () => {
  it("matches each dedicated tab route directly", () => {
    expect(activeTabId("/")).toBe("home");
    expect(activeTabId("/golf")).toBe("golf");
    expect(activeTabId("/golf/gyeonggi")).toBe("golf");
    expect(activeTabId("/tide")).toBe("tide");
    expect(activeTabId("/overseas")).toBe("overseas");
    expect(activeTabId("/overseas/osaka")).toBe("overseas");
    expect(activeTabId("/weather", "#hiking")).toBe("hiking");
    expect(activeTabId("/weather", "#camping")).toBe("camping");
  });

  it("defaults to home on any non-tab page so a tab is always selected", () => {
    expect(activeTabId("/weather")).toBe("home");
    expect(activeTabId("/weather/seoul")).toBe("home");
    expect(activeTabId("/weather/jarasum-autocamp")).toBe("home");
    expect(activeTabId("/guide/winter-fishing")).toBe("home");
    expect(activeTabId("/weekend")).toBe("home");
    expect(activeTabId("/about")).toBe("home");
  });
});

describe("ForeignHubNav foreignActiveTabId", () => {
  it("matches foreign tabs across en, ja, and zh", () => {
    expect(foreignActiveTabId("en", "/en")).toBe("home");
    expect(foreignActiveTabId("en", "/en/korea/12")).toBe("months");
    expect(foreignActiveTabId("en", "/en", "#months")).toBe("months");
    expect(foreignActiveTabId("en", "/en", "#places")).toBe("places");
    expect(foreignActiveTabId("en", "/en/about")).toBe("about");

    expect(foreignActiveTabId("ja", "/ja/deals")).toBe("deals");
    expect(foreignActiveTabId("ja", "/ja/korea/1")).toBe("months");
    expect(foreignActiveTabId("zh", "/zh/deals")).toBe("deals");
    expect(foreignActiveTabId("zh", "/zh", "#places")).toBe("places");
  });

  it("defaults to home on non-tab routes", () => {
    expect(foreignActiveTabId("en", "/en/weather/seoul")).toBe("home");
    expect(foreignActiveTabId("en", "/en/privacy")).toBe("home");
    expect(foreignActiveTabId("ja", "/ja/weather/busan")).toBe("home");
    expect(foreignActiveTabId("ja", "/ja/about")).toBe("home");
    expect(foreignActiveTabId("zh", "/zh/weather/jeju")).toBe("home");
  });
});

describe("DealsBanner pickRandomNext", () => {
  it("always selects a different index when length > 1", () => {
    for (let cur = 0; cur < 7; cur++) {
      for (const r of [0, 0.2, 0.5, 0.85, 0.9999]) {
        const next = pickRandomNext(cur, 7, () => r);
        expect(next).toBeGreaterThanOrEqual(0);
        expect(next).toBeLessThan(7);
        expect(next).not.toBe(cur);
      }
    }
    expect(pickRandomNext(0, 1)).toBe(0);
  });
});
