import { describe, expect, it } from "vitest";
import { upcomingRounds } from "@/lib/rounds";

const r = (slug: string, tee: string) => ({ slug, name: slug, tee });

describe("upcomingRounds", () => {
  it("지난 라운드를 빼고 가까운 순으로", () => {
    const raw = JSON.stringify([r("b", "2026-12-30T08:00"), r("old", "2026-12-24T08:00"), r("a", "2026-12-25T07:10")]);
    expect(upcomingRounds(raw, "2026-12-25").map((x) => x.slug)).toEqual(["a", "b"]);
  });
  it("깨진 값은 버린다", () => {
    expect(upcomingRounds(null, "2026-12-25")).toEqual([]);
    expect(upcomingRounds("{", "2026-12-25")).toEqual([]);
    expect(upcomingRounds('{"a":1}', "2026-12-25")).toEqual([]);
    expect(upcomingRounds(JSON.stringify([null, { slug: "../x", name: "x", tee: "2026-12-30T08:00" }, { slug: "a", name: "a", tee: "bad" }]), "2026-12-25")).toEqual([]);
  });
});
