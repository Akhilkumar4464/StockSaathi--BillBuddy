import assert from "node:assert/strict";
import test from "node:test";
import { enumerateDateStrings, resolveDateRange } from "../src/services/sales.service.js";
import { salesRangeQuerySchema } from "../src/validators/sales.schema.js";

test("salesRangeQuerySchema validates YYYY-MM-DD and rejects inverted range", () => {
  const ok = salesRangeQuerySchema.safeParse({
    startDate: "2026-11-01",
    endDate: "2026-11-30",
    limit: "10",
  });
  assert.equal(ok.success, true);
  assert.equal(ok.data.limit, 10);

  const inverted = salesRangeQuerySchema.safeParse({
    startDate: "2026-12-10",
    endDate: "2026-12-01",
  });
  assert.equal(inverted.success, false);
});

test("enumerateDateStrings lists every day inclusively", () => {
  const days = enumerateDateStrings("2026-12-01", "2026-12-04");
  assert.deepEqual(days, ["2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04"]);
});

test("resolveDateRange defaults to 30-day window when dates are omitted", () => {
  const { startStr, endStr } = resolveDateRange();
  const days = enumerateDateStrings(startStr, endStr);
  assert.equal(days.length, 30);
});
