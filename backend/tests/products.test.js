import assert from "node:assert/strict";
import test from "node:test";
import { Product } from "../src/models/Product.js";
import {
  createProductSchema,
  escapeRegex,
  listProductsQuerySchema,
  updateProductSchema,
} from "../src/validators/product.schema.js";

test("createProductSchema validates SKU, GST slab, and numeric coercions", () => {
  const parsed = createProductSchema.parse({
    name: "Tata Salt 1kg",
    sku: "tata-salt-1k",
    category: "Groceries",
    unit: "pack",
    costPrice: "22",
    sellingPrice: "28",
    gstRate: "5",
    stock: "40",
    reorderLevel: "10",
  });

  assert.equal(parsed.sku, "TATA-SALT-1K");
  assert.equal(parsed.costPrice, 22);
  assert.equal(parsed.sellingPrice, 28);
  assert.equal(parsed.gstRate, 5);
  assert.equal(parsed.stock, 40);
});

test("createProductSchema rejects invalid GST rates and negative prices", () => {
  const badGst = createProductSchema.safeParse({
    name: "Soap",
    sku: "SOAP-01",
    category: "Personal Care",
    costPrice: 15,
    sellingPrice: 25,
    gstRate: 15,
  });
  assert.equal(badGst.success, false);

  const negativePrice = createProductSchema.safeParse({
    name: "Soap",
    sku: "SOAP-01",
    category: "Personal Care",
    costPrice: -5,
    sellingPrice: 25,
    gstRate: 18,
  });
  assert.equal(negativePrice.success, false);
});

test("updateProductSchema requires at least one field", () => {
  assert.equal(updateProductSchema.safeParse({}).success, false);
  assert.equal(updateProductSchema.safeParse({ sellingPrice: 30 }).success, true);
});

test("listProductsQuerySchema parses lowStock boolean and defaults", () => {
  const parsed = listProductsQuerySchema.parse({ lowStock: "true", q: "atta" });
  assert.equal(parsed.lowStock, true);
  assert.equal(parsed.page, 1);
  assert.equal(parsed.limit, 50);
  assert.equal(parsed.q, "atta");
});

test("Product.toRoleObject hides costPrice from cashier and includes it for owner", () => {
  const doc = new Product({
    name: "Amul Butter 500g",
    sku: "AMUL-BTR-500",
    category: "Dairy",
    unit: "pack",
    costPrice: 245,
    sellingPrice: 285,
    gstRate: 12,
    stock: 4,
    reorderLevel: 5,
  });

  const cashierView = doc.toRoleObject("cashier");
  assert.equal("costPrice" in cashierView, false);
  assert.equal(cashierView.sellingPrice, 285);
  assert.equal(cashierView.isLowStock, true);
  assert.equal(cashierView.isOutOfStock, false);

  const ownerView = doc.toRoleObject("owner");
  assert.equal(ownerView.costPrice, 245);
});

test("escapeRegex safely escapes regex metacharacters", () => {
  const escaped = escapeRegex("500g (pack)+[test]");
  const regex = new RegExp(escaped, "i");
  assert.equal(regex.test("Amul 500g (pack)+[test]"), true);
});
