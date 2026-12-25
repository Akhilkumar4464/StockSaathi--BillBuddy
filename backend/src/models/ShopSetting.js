import mongoose from "mongoose";

const shopSettingSchema = new mongoose.Schema(
  {
    singletonKey: {
      type: String,
      default: "default",
      unique: true,
    },
    shopName: {
      type: String,
      default: "StockSaathi Kirana & General Store",
      trim: true,
    },
    gstin: {
      type: String,
      default: "",
      trim: true,
      uppercase: true,
    },
    address: {
      type: String,
      default: "Main Market Road, India",
      trim: true,
    },
    phone: {
      type: String,
      default: "",
      trim: true,
    },
    invoicePrefix: {
      type: String,
      default: "INV",
      trim: true,
      uppercase: true,
    },
    nextInvoiceSeq: {
      type: Number,
      default: 1,
      min: 1,
    },
  },
  { timestamps: true }
);

shopSettingSchema.statics.getOrCreate = async function getOrCreate() {
  let settings = await this.findOne({ singletonKey: "default" });
  if (!settings) {
    settings = await this.create({ singletonKey: "default" });
  }
  return settings;
};

export const ShopSetting = mongoose.model("ShopSetting", shopSettingSchema);
