import { describe, expect, it } from "vitest";
import { adventSunday, easterDay, easterSunday, season } from "./season";

const on = (iso: string) => season(new Date(`${iso}T12:00:00+01:00`));

describe("season", () => {
  it("counts Advent candles (2026: 1st Advent = Nov 29)", () => {
    expect(on("2026-11-28")).toBeNull();
    expect(on("2026-11-29")).toEqual({ kind: "advent", candles: 1 });
    expect(on("2026-12-09")).toEqual({ kind: "advent", candles: 2 });
    expect(on("2026-12-20")).toEqual({ kind: "advent", candles: 4 });
    expect(on("2026-12-23")).toEqual({ kind: "advent", candles: 4 });
  });
  it("lets the tree go brown between Christmas and New Year's Eve", () => {
    expect(on("2026-12-24")).toEqual({ kind: "xmas", brown: 0 });
    expect(on("2026-12-26")).toEqual({ kind: "xmas", brown: 0 });
    expect(on("2026-12-28")).toEqual({ kind: "xmas", brown: 0.5 });
    expect(on("2026-12-30")).toEqual({ kind: "xmas", brown: 1 });
    expect(on("2026-12-31")).toEqual({ kind: "silvester" });
    expect(on("2027-01-01")).toEqual({ kind: "newyear" });
    expect(on("2027-01-02")).toBeNull();
  });
  it("computes Easter", () => {
    expect(easterSunday(2026)).toEqual([4, 5]);
    expect(easterSunday(2027)).toEqual([3, 28]);
    expect(easterSunday(2030)).toEqual([4, 21]);
    expect(on("2027-03-25")).toBeNull();
    expect(on("2027-03-26")).toEqual({ kind: "easter" }); // Good Friday
    expect(on("2027-03-29")).toEqual({ kind: "easter" }); // Easter Monday
    expect(on("2027-03-30")).toBeNull();
  });
  it("gives preset dates for the test page", () => {
    expect(adventSunday(2026, 1)).toBe("2026-11-29");
    expect(adventSunday(2026, 3)).toBe("2026-12-13");
    expect(easterDay(2027)).toBe("2027-03-28");
    expect(easterDay(2027, -2)).toBe("2027-03-26");
  });
  it("handles a year where Christmas is a Sunday (2022: 1st Advent Nov 27)", () => {
    expect(on("2022-11-27")).toEqual({ kind: "advent", candles: 1 });
    expect(on("2022-12-18")).toEqual({ kind: "advent", candles: 4 });
  });
});
