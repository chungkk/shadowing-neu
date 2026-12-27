import assert from "node:assert/strict";
import test from "node:test";
import {
  buildSalutation,
  extractCity,
  formatDateDe,
  formatMonthYearDe,
  isBeforeThirdBirthday,
} from "../src/lib/mau-thu/helpers.ts";

test("buildSalutation: tự nhận diện Frau / Herr / Herrn và fallback chuẩn", () => {
  assert.equal(buildSalutation("Frau Weber"), "Sehr geehrte Frau Weber,");
  assert.equal(buildSalutation("frau Dr. Schmidt,"), "Sehr geehrte Frau Dr. Schmidt,");
  assert.equal(buildSalutation("Herr Becker"), "Sehr geehrter Herr Becker,");
  assert.equal(buildSalutation("Herrn Klein"), "Sehr geehrter Herr Klein,");
  assert.equal(buildSalutation("Ausländerbehörde München"), "Sehr geehrte Damen und Herren,");
  assert.equal(buildSalutation(""), "Sehr geehrte Damen und Herren,");
  assert.equal(buildSalutation(undefined), "Sehr geehrte Damen und Herren,");
});

test("isBeforeThirdBirthday: kiểm tra chính xác mốc sinh nhật 3 tuổi của con (§ 16 BEEG)", () => {
  assert.equal(isBeforeThirdBirthday("", "2026-12-01"), true);
  assert.equal(isBeforeThirdBirthday("2025-05-01", ""), true);
  assert.equal(isBeforeThirdBirthday("2025-05-01", "2028-04-30"), true);
  assert.equal(isBeforeThirdBirthday("2025-05-01", "2028-05-01"), false);
  assert.equal(isBeforeThirdBirthday("2025-05-01", "2029-01-15"), false);
});

test("formatDateDe, formatMonthYearDe, extractCity", () => {
  assert.equal(formatDateDe("2026-12-25"), "25.12.2026");
  assert.equal(formatMonthYearDe("2026-09"), "09/2026");
  assert.equal(extractCity("10115 Berlin"), "Berlin");
});
