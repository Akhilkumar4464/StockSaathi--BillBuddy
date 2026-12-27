import assert from "node:assert/strict";
import test from "node:test";
import mongoose from "mongoose";
import {
  adjustStockSchema,
  listMovementsQuerySchema,
  stockInSchema,
} from "../src/validators/inventory.schema.js";

const validId = new mongoose.Types.ObjectId().toString();

test("stockInSchema accepts valid stock-in payload and rejects zero/negative qty", () => {
  const ok = stockInSchema.safeParse({
    productId: validId,
    quantity: "25",
    unitCost: "120.5",
    updateCostPrice: true,
    referenceId: "CHALLAN-88",
    note: "Weekly restock",
  });
  assert.equal(ok.success, true);
  assert.equal(ok.data.quantity, 25);
  assert.equal(ok.data.unitCost, 120.5);

  const badQty = stockInSchema.safeParse({ productId: validId, quantity: 0 });
  assert.equal(badQty.success, false);
});

test("adjustStockSchema rejects zero delta and missing reason note", () => {
  const zero = adjustStockSchema.safeParse({
    productId: validId,
    quantityChange: 0,
    note: "Audit",
  });
  assert.equal(zero.success, false);

  const missingNote = adjustStockSchema.safeParse({
    productId: validId,
    quantityChange: -2,
    note: "",
  });
  assert.equal(missingNote.success, false);

  const valid = adjustStockSchema.safeParse({
    productId: validId,
    quantityChange: -3,
    type: "ADJUSTMENT",
    note: "Damaged packets",
  });
  assert.equal(valid.success, true);
});

test("listMovementsQuerySchema validates movement type and objectId", () => {
  const ok = listMovementsQuerySchema.parse({ type: "STOCK_IN", productId: validId });
  assert.equal(ok.type, "STOCK_IN");
  assert.equal(ok.page, 1);

  const badId = listMovementsQuerySchema.safeParse({ productId: "bad-id" });
  assert.equal(badId.success, false);
});
