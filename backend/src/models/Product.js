import mongoose from "mongoose";

export const PRODUCT_UNITS = ["pcs", "kg", "g", "L", "ml", "pack"];
export const GST_RATES = [0, 5, 12, 18, 28];

const productSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 120,
      index: true,
    },
    sku: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
      maxlength: 40,
    },
    category: {
      type: String,
      required: true,
      trim: true,
      maxlength: 60,
      index: true,
    },
    unit: {
      type: String,
      enum: PRODUCT_UNITS,
      default: "pcs",
      required: true,
    },
    costPrice: {
      type: Number,
      required: true,
      min: 0,
    },
    sellingPrice: {
      type: Number,
      required: true,
      min: 0,
    },
    gstRate: {
      type: Number,
      enum: GST_RATES,
      default: 0,
      required: true,
    },
    stock: {
      type: Number,
      required: true,
      min: 0,
      default: 0,
    },
    reorderLevel: {
      type: Number,
      required: true,
      min: 0,
      default: 10,
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
    isDemo: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

productSchema.index({ isActive: 1, category: 1, name: 1 });

/**
 * Serializes product for API output, hiding costPrice from non-owner roles.
 */
productSchema.methods.toRoleObject = function toRoleObject(role = "cashier") {
  const base = {
    id: this._id.toString(),
    name: this.name,
    sku: this.sku,
    category: this.category,
    unit: this.unit,
    sellingPrice: this.sellingPrice,
    gstRate: this.gstRate,
    stock: this.stock,
    reorderLevel: this.reorderLevel,
    isLowStock: this.stock <= this.reorderLevel,
    isOutOfStock: this.stock === 0,
    isActive: this.isActive,
    isDemo: this.isDemo,
    createdAt: this.createdAt,
    updatedAt: this.updatedAt,
  };

  if (role === "owner") {
    base.costPrice = this.costPrice;
  }

  return base;
};

export const Product = mongoose.model("Product", productSchema);
