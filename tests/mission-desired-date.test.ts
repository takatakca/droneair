import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";

import { isValidDesiredDate } from "../src/lib/mission-request";

describe("mission request desired date", () => {
  test("accepts an empty value and real calendar days", () => {
    for (const value of ["", "2026-12-31", "2028-02-29"]) expect(isValidDesiredDate(value)).toBe(true);
  });

  test("rejects values the date column cannot store", () => {
    for (const value of ["asap", "2026-02-30", "2027-02-29", "2026-13-01", "31/12/2026", "2026-1-5", "0000-01-01"]) {
      expect(isValidDesiredDate(value)).toBe(false);
    }
  });

  test("the public route validates the date before any storage", () => {
    const route = readFileSync("src/routes/api/public/mission-request.ts", "utf8");
    expect(route).toContain("refine(isValidDesiredDate)");
    expect(route.indexOf("refine(isValidDesiredDate)")).toBeLessThan(route.indexOf(".upload(path"));
  });
});
