import { Bill } from "../models/Bill.js";
import { Product } from "../models/Product.js";
import { ShopSetting } from "../models/ShopSetting.js";
import { StockMovement } from "../models/StockMovement.js";
import { AppError } from "../utils/AppError.js";

export function round2(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}

/**
 * Merges duplicate productId entries in a cart so stock checks stay accurate.
 */
export function mergeCartItems(rawItems) {
  const map = new Map();
  for (const item of rawItems) {
    const existing = map.get(item.productId);
    if (existing) {
      existing.qty += item.qty;
      existing.lineDiscount = round2(existing.lineDiscount + (item.lineDiscount || 0));
    } else {
      map.set(item.productId, {
        productId: item.productId,
        qty: item.qty,
        lineDiscount: round2(item.lineDiscount || 0),
      });
    }
  }
  return Array.from(map.values());
}

/**
 * Deterministic calculation of line totals, discounts, Indian CGST+SGST, and profit.
 */
export function calculateBillTotals(itemsWithProducts, billDiscountType = "none", billDiscountValue = 0) {
  const preBillLines = itemsWithProducts.map(({ product, qty, lineDiscount = 0 }) => {
    const grossLine = round2(product.sellingPrice * qty);
    if (lineDiscount > grossLine) {
      throw new AppError(
        `Line discount for ${product.name} cannot exceed ₹${grossLine.toFixed(2)}`,
        400,
        "INVALID_LINE_DISCOUNT"
      );
    }
    const netLine = round2(grossLine - lineDiscount);
    return { product, qty, lineDiscount: round2(lineDiscount), netLine };
  });

  const subtotal = round2(preBillLines.reduce((sum, l) => sum + l.netLine, 0));

  let billDiscountAmount = 0;
  if (billDiscountType === "percent") {
    if (billDiscountValue > 100) {
      throw new AppError("Percentage discount cannot exceed 100%", 400, "INVALID_DISCOUNT");
    }
    billDiscountAmount = round2((subtotal * billDiscountValue) / 100);
  } else if (billDiscountType === "flat") {
    if (billDiscountValue > subtotal) {
      throw new AppError(
        `Flat discount cannot exceed subtotal of ₹${subtotal.toFixed(2)}`,
        400,
        "INVALID_DISCOUNT"
      );
    }
    billDiscountAmount = round2(billDiscountValue);
  }

  let remainingDiscount = billDiscountAmount;
  const computedItems = preBillLines.map((line, idx) => {
    let allocatedBillDiscount = 0;
    if (billDiscountAmount > 0 && subtotal > 0) {
      if (idx === preBillLines.length - 1) {
        allocatedBillDiscount = round2(remainingDiscount);
      } else {
        allocatedBillDiscount = round2((line.netLine / subtotal) * billDiscountAmount);
        remainingDiscount = round2(remainingDiscount - allocatedBillDiscount);
      }
    }

    const taxableAmount = round2(Math.max(0, line.netLine - allocatedBillDiscount));
    const gstAmount = round2((taxableAmount * line.product.gstRate) / 100);
    const cgst = round2(gstAmount / 2);
    const sgst = round2(gstAmount - cgst);
    const lineTotal = round2(taxableAmount + gstAmount);

    return {
      productId: line.product._id,
      sku: line.product.sku,
      name: line.product.name,
      category: line.product.category,
      unit: line.product.unit,
      qty: line.qty,
      unitPrice: line.product.sellingPrice,
      costPriceSnapshot: line.product.costPrice,
      gstRate: line.product.gstRate,
      lineDiscount: line.lineDiscount,
      allocatedBillDiscount,
      taxableAmount,
      cgst,
      sgst,
      lineTotal,
    };
  });

  const taxableTotal = round2(computedItems.reduce((sum, i) => sum + i.taxableAmount, 0));
  const cgstTotal = round2(computedItems.reduce((sum, i) => sum + i.cgst, 0));
  const sgstTotal = round2(computedItems.reduce((sum, i) => sum + i.sgst, 0));
  const gstTotal = round2(cgstTotal + sgstTotal);
  const grandTotal = round2(taxableTotal + gstTotal);
  const totalCost = round2(
    computedItems.reduce((sum, i) => sum + i.costPriceSnapshot * i.qty, 0)
  );
  const grossProfit = round2(taxableTotal - totalCost);

  return {
    items: computedItems,
    subtotal,
    billDiscountType,
    billDiscountValue: billDiscountType === "none" ? 0 : round2(billDiscountValue),
    billDiscountAmount,
    taxableTotal,
    cgstTotal,
    sgstTotal,
    gstTotal,
    grandTotal,
    totalCost,
    grossProfit,
  };
}

async function rollbackStockDeductions(deducted) {
  for (const entry of deducted) {
    await Product.updateOne({ _id: entry.productId }, { $inc: { stock: entry.qty } });
  }
}

/**
 * Validates products, calculates totals, atomically decrements stock with rollback protection,
 * generates sequential invoice number, and logs StockMovement entries.
 */
export async function createBillAndDeductStock({ payload, user }) {
  const mergedItems = mergeCartItems(payload.items);
  const productIds = mergedItems.map((i) => i.productId);

  const products = await Product.find({ _id: { $in: productIds }, isActive: true });
  const productMap = new Map(products.map((p) => [p._id.toString(), p]));

  const itemsWithProducts = mergedItems.map((item) => {
    const product = productMap.get(item.productId);
    if (!product) {
      throw new AppError("One or more selected products are unavailable", 404, "PRODUCT_NOT_FOUND");
    }
    if (product.stock < item.qty) {
      throw new AppError(
        `Insufficient stock for ${product.name} (available: ${product.stock} ${product.unit})`,
        409,
        "INSUFFICIENT_STOCK"
      );
    }
    return { product, qty: item.qty, lineDiscount: item.lineDiscount };
  });

  const totals = calculateBillTotals(
    itemsWithProducts,
    payload.billDiscountType,
    payload.billDiscountValue
  );

  // Atomically deduct stock per item; roll back all prior deductions if any race condition fails.
  const deducted = [];
  try {
    for (const item of mergedItems) {
      const updated = await Product.findOneAndUpdate(
        { _id: item.productId, isActive: true, stock: { $gte: item.qty } },
        { $inc: { stock: -item.qty } },
        { new: true }
      );

      if (!updated) {
        const latest = await Product.findById(item.productId);
        const available = latest ? latest.stock : 0;
        const name = latest ? latest.name : "Product";
        throw new AppError(
          `Insufficient stock for ${name} (available: ${available})`,
          409,
          "INSUFFICIENT_STOCK"
        );
      }

      deducted.push({
        productId: updated._id,
        qty: item.qty,
        previousStock: updated.stock + item.qty,
        newStock: updated.stock,
      });
    }

    const settings = await ShopSetting.findOneAndUpdate(
      { singletonKey: "default" },
      { $inc: { nextInvoiceSeq: 1 } },
      { new: false, upsert: true }
    );
    const seq = settings?.nextInvoiceSeq || 1;
    const prefix = settings?.invoicePrefix || "INV";
    const year = new Date().getFullYear();
    const invoiceNumber = `${prefix}-${year}-${String(seq).padStart(6, "0")}`;

    const bill = await Bill.create({
      invoiceNumber,
      ...totals,
      paymentMethod: payload.paymentMethod,
      customerName: payload.customerName || "",
      customerPhone: payload.customerPhone || "",
      cashierId: user._id,
      cashierName: user.name,
      billedAt: new Date(),
    });

    await StockMovement.insertMany(
      deducted.map((entry) => ({
        productId: entry.productId,
        type: "SALE",
        quantityChange: -entry.qty,
        previousStock: entry.previousStock,
        newStock: entry.newStock,
        referenceId: invoiceNumber,
        note: `Sold via ${invoiceNumber}`,
        performedBy: user._id,
      }))
    );

    return bill;
  } catch (err) {
    if (deducted.length > 0) {
      await rollbackStockDeductions(deducted).catch((rbErr) => {
        console.error("Stock rollback error:", rbErr);
      });
    }
    throw err;
  }
}
