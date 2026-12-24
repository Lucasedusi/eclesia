import { expect, it } from "vitest";
import { shouldResume } from "./finance-resume-policy";

it("measures passive returns against the last successful list rather than the last focus", () => {
  for (const time of [0, 3000, 10000, 20000, 29999])
    expect(shouldResume("passive", 0, time)).toBe(false);
  expect(shouldResume("passive", 0, 30000)).toBe(true);
  expect(shouldResume("passive", 0, 31000)).toBe(true);
  expect(shouldResume("passive", 30000, 31000)).toBe(false);
});
it("never delays a forced update, missing data, a failed read or a clock reset", () => {
  expect(shouldResume("forced", 0, 3000)).toBe(true);
  expect(shouldResume("passive", null, 500)).toBe(true);
  expect(shouldResume("passive", 6000, 5000)).toBe(true);
  expect(shouldResume("passive", NaN, 4000)).toBe(true);
  expect(shouldResume("passive", 400, NaN)).toBe(true);
});
