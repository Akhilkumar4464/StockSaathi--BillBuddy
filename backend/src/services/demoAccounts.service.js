import bcrypt from "bcryptjs";
import { ShopSetting } from "../models/ShopSetting.js";
import { User } from "../models/User.js";

export const DEMO_ACCOUNTS = {
  owner: {
    name: "Demo Shop Owner",
    email: "owner.demo@stocksaathi.in",
    password: "Demo@123",
    role: "owner",
  },
  cashier: {
    name: "Demo Cashier",
    email: "cashier.demo@stocksaathi.in",
    password: "Demo@123",
    role: "cashier",
  },
};

/**
 * Ensures both demo accounts (owner and cashier) and default shop settings exist.
 */
export async function ensureDemoAccounts() {
  const results = {};

  for (const key of ["owner", "cashier"]) {
    const spec = DEMO_ACCOUNTS[key];
    let user = await User.findOne({ email: spec.email });
    if (!user) {
      const passwordHash = await bcrypt.hash(spec.password, 10);
      user = await User.create({
        name: spec.name,
        email: spec.email,
        passwordHash,
        role: spec.role,
        isActive: true,
        isDemo: true,
      });
    } else if (!user.isActive) {
      user.isActive = true;
      user.isDemo = true;
      await user.save();
    }
    results[key] = user;
  }

  const shopSettings = await ShopSetting.getOrCreate();
  return { ...results, shopSettings };
}
