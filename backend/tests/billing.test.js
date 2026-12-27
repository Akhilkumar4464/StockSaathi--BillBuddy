import assert from "node:assert/strict";
import test from "node:test";
import mongoose from "mongoose";
import { Bill } from "../src/models/Bill.js";
import { calculateBillTotals, mergeCartItems } from "../src/services/billing.service.js";
import { createBillSchema } from "../src/validators/bill.schema.js";

const oid1 = new mongoose.Types.ObjectId().toString();
const oid2 = new mongoose.Types.ObjectId().toString();

test("mergeCartItems combines duplicate product lines", () => {
  const merged = mergeCartItems([
    { productId: oid1, qty: 2, lineDiscount: 5 },
    { productId: oid2, qty: 1, lineDiscount: 0 },
    { productId: oid1, qty: 3, lineDiscount: 2.5 },
  ]);

  assert.equal(merged.length, 2);
  assert.equal(merged[0].qty, 5);
  assert.equal(merged[0].lineDiscount, 7.5);
});

test("calculateBillTotals computes line discount, proportional bill discount, CGST/SGST, and profit", () => {
  const rice = {
    _id: new mongoose.Types.ObjectId(oid1),
    sku: "RICE-5KG",
    name: "Basmati Rice 5kg",
    category: "Groceries",
    unit: "pack",
    costPrice: 400,
    sellingPrice: 500,
    gstRate: 5,
  };
  const soap = {
    _id: new mongoose.Types.ObjectId(oid2),
    sku: "SOAP-100G",
    name: "Herbal Soap",
    category: "Personal Care",
    unit: "pcs",
    costPrice: 60,
    sellingPrice: 100,
    gstRate: 18,
  };

  const result = calculateBillTotals(
    [
      { product: rice, qty: 2, lineDiscount: 0 }, // 1000
      { product: soap, qty: 1, lineDiscount: 0 }, // 100
    ],
    "flat",
    110 // 10% across 1100 subtotal => rice taxable 900, soap taxable 90
  );

  assert.equal(result.subtotal, 1100);
  assert.equal(result.billDiscountAmount, 110);
  assert.equal(result.taxableTotal, 990);
  // Rice GST: 5% of 900 = 45 (22.5 + 22.5); Soap GST: 18% of 90 = 16.2 (8.1 + 8.1)
  assert.equal(result.gstTotal, 61.2);
  assert.equal(result.cgstTotal, 30.6);
  assert.equal(result.sgstTotal, 30.6);
  assert.equal(result.grandTotal, 1051.2);
  assert.equal(result.totalCost, 860); // 2*400 + 60
  assert.equal(result.grossProfit, 130); // 990 - 860
});

test("calculateBillTotals rejects flat discount exceeding subtotal", () => {
  const item = {
    _id: new mongoose.Types.ObjectId(oid1),
    sku: "SALT-1KG",
    name: "Tata Salt",
    category: "Groceries",
    unit: "pack",
    costPrice: 20,
    sellingPrice: 28,
    gstRate: 0,
  };

  assert.throws(
    () => calculateBillTotals([{ product: item, qty: 1, lineDiscount: 0 }], "flat", 50),
    (err) => err.code === "INVALID_DISCOUNT" && err.statusCode === 400
  );
});

test("Bill.toRoleObject hides totalCost, grossProfit, and costPriceSnapshot from cashier", () => {
  const bill = new Bill({
    invoiceNumber: "INV-2026-000001",
    items: [
      {
        productId: new mongoose.Types.ObjectId(oid1),
        sku: "SALT-1KG",
        name: "Tata Salt",
        category: "Groceries",
        unit: "pack",
        qty: 2,
        unitPrice: 28,
        costPriceSnapshot: 20,
        gstRate: 0,
        lineDiscount: 0,
        allocatedBillDiscount: 0,
        taxableAmount: 56,
        cgst: 0,
        sgst: 0,
        lineTotal: 56,
      },
    ],
    subtotal: 56,
    billDiscountType: "none",
    billDiscountValue: 0,
    billDiscountAmount: 0,
    taxableTotal: 56,
    cgstTotal: 0,
    sgstTotal: 0,
    gstTotal: 0,
    grandTotal: 56,
    totalCost: 40,
    grossProfit: 16,
    paymentMethod: "UPI",
    cashierId: new mongoose.Types.ObjectId(oid2),
    cashierName: "Demo Cashier",
  });

  const cashierBill = bill.toRoleObject("cashier");
  assert.equal("totalCost" in cashierBill, false);
  assert.equal("grossProfit" in cashierBill, false);
  assert.equal("costPriceSnapshot" in cashierBill.items[0], false);

  const ownerBill = bill.toRoleObject("owner");
  assert.equal(ownerBill.totalCost, 40);
  assert.equal(ownerBill.grossProfit, 16);
  assert.equal(ownerBill.items[0].costPriceSnapshot, 20);
});

test("createBillSchema validates cart items and customer phone", () => {
  const ok = createBillSchema.safeParse({
    items: [{ productId: oid1, qty: 2, lineDiscount: 0 }],
    paymentMethod: "UPI",
    customerName: "Anil Kumar",
    customerPhone: "9876543210",
  });
  assert.equal(ok.success, true);

  const empty = createBillSchema.safeParse({ items: [] });
  assert.equal(empty.success, false);
});
