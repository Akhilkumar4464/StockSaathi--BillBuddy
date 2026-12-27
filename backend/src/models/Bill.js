import mongoose from "mongoose";

export const PAYMENT_METHODS = ["CASH", "UPI", "CARD", "CREDIT"];
export const DISCOUNT_TYPES = ["none", "flat", "percent"];

const billItemSchema = new mongoose.Schema(
  {
    productId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Product",
      required: true,
    },
    sku: { type: String, required: true },
    name: { type: String, required: true },
    category: { type: String, required: true },
    unit: { type: String, required: true },
    qty: { type: Number, required: true, min: 1 },
    unitPrice: { type: Number, required: true, min: 0 },
    costPriceSnapshot: { type: Number, required: true, min: 0 },
    gstRate: { type: Number, required: true, min: 0 },
    lineDiscount: { type: Number, default: 0, min: 0 },
    allocatedBillDiscount: { type: Number, default: 0, min: 0 },
    taxableAmount: { type: Number, required: true, min: 0 },
    cgst: { type: Number, required: true, min: 0 },
    sgst: { type: Number, required: true, min: 0 },
    lineTotal: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const billSchema = new mongoose.Schema(
  {
    invoiceNumber: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    items: {
      type: [billItemSchema],
      required: true,
      validate: [(arr) => arr.length > 0, "Bill must contain at least one item"],
    },
    subtotal: { type: Number, required: true, min: 0 },
    billDiscountType: {
      type: String,
      enum: DISCOUNT_TYPES,
      default: "none",
    },
    billDiscountValue: { type: Number, default: 0, min: 0 },
    billDiscountAmount: { type: Number, default: 0, min: 0 },
    taxableTotal: { type: Number, required: true, min: 0 },
    cgstTotal: { type: Number, required: true, min: 0 },
    sgstTotal: { type: Number, required: true, min: 0 },
    gstTotal: { type: Number, required: true, min: 0 },
    grandTotal: { type: Number, required: true, min: 0 },
    totalCost: { type: Number, required: true, min: 0 },
    grossProfit: { type: Number, required: true },
    paymentMethod: {
      type: String,
      enum: PAYMENT_METHODS,
      default: "CASH",
    },
    customerName: { type: String, trim: true, maxlength: 100, default: "" },
    customerPhone: { type: String, trim: true, maxlength: 20, default: "" },
    cashierId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    cashierName: { type: String, default: "" },
    billedAt: {
      type: Date,
      default: Date.now,
      index: true,
    },
    isDemo: {
      type: Boolean,
      default: false,
      index: true,
    },
  },
  { timestamps: true }
);

/**
 * Serializes bill for API responses, hiding cost/profit fields from cashiers.
 */
billSchema.methods.toRoleObject = function toRoleObject(role = "cashier") {
  const items = this.items.map((item) => {
    const baseItem = {
      productId: item.productId.toString(),
      sku: item.sku,
      name: item.name,
      category: item.category,
      unit: item.unit,
      qty: item.qty,
      unitPrice: item.unitPrice,
      gstRate: item.gstRate,
      lineDiscount: item.lineDiscount,
      allocatedBillDiscount: item.allocatedBillDiscount,
      taxableAmount: item.taxableAmount,
      cgst: item.cgst,
      sgst: item.sgst,
      lineTotal: item.lineTotal,
    };
    if (role === "owner") {
      baseItem.costPriceSnapshot = item.costPriceSnapshot;
    }
    return baseItem;
  });

  const base = {
    id: this._id.toString(),
    invoiceNumber: this.invoiceNumber,
    items,
    subtotal: this.subtotal,
    billDiscountType: this.billDiscountType,
    billDiscountValue: this.billDiscountValue,
    billDiscountAmount: this.billDiscountAmount,
    taxableTotal: this.taxableTotal,
    cgstTotal: this.cgstTotal,
    sgstTotal: this.sgstTotal,
    gstTotal: this.gstTotal,
    grandTotal: this.grandTotal,
    paymentMethod: this.paymentMethod,
    customerName: this.customerName,
    customerPhone: this.customerPhone,
    cashierId: this.cashierId?.toString(),
    cashierName: this.cashierName,
    billedAt: this.billedAt,
    isDemo: this.isDemo,
  };

  if (role === "owner") {
    base.totalCost = this.totalCost;
    base.grossProfit = this.grossProfit;
  }

  return base;
};

export const Bill = mongoose.model("Bill", billSchema);
