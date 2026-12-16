import { describe, expect, it } from "vitest";
import { activeTabId } from "./TopHubNav";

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
