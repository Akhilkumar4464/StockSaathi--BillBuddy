import bcrypt from "bcryptjs";
import { ShopSetting } from "../models/ShopSetting.js";
import { User } from "../models/User.js";
import { AppError } from "../utils/AppError.js";

export async function listUsers(_req, res, next) {
  try {
    const users = await User.find().sort({ createdAt: -1 });
    res.json({ users: users.map((u) => u.toSafeObject()) });
  } catch (err) {
    next(err);
  }
}

export async function createUser(req, res, next) {
  try {
    const { name, email, password, role } = req.body;
    const existing = await User.findOne({ email });
    if (existing) {
      throw new AppError("A user with this email already exists", 409, "DUPLICATE_EMAIL");
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await User.create({
      name,
      email,
      passwordHash,
      role,
      isActive: true,
    });

    res.status(201).json({ user: user.toSafeObject() });
  } catch (err) {
    next(err);
  }
}

export async function updateUserStatus(req, res, next) {
  try {
    const { id } = req.params;
    const { isActive } = req.body;

    if (id === req.user._id.toString() && !isActive) {
      throw new AppError("You cannot deactivate your own active owner account", 400, "SELF_DEACTIVATE");
    }

    const user = await User.findByIdAndUpdate(
      id,
      { isActive },
      { new: true, runValidators: true }
    );

    if (!user) {
      throw new AppError("User not found", 404, "USER_NOT_FOUND");
    }

    res.json({ user: user.toSafeObject() });
  } catch (err) {
    next(err);
  }
}

export async function getShopSettings(_req, res, next) {
  try {
    const shopSettings = await ShopSetting.getOrCreate();
    res.json({ shopSettings });
  } catch (err) {
    next(err);
  }
}

export async function updateShopSettings(req, res, next) {
  try {
    const settings = await ShopSetting.getOrCreate();
    const { shopName, gstin, address, phone, invoicePrefix } = req.body;
    settings.shopName = shopName;
    settings.gstin = gstin;
    settings.address = address;
    settings.phone = phone;
    settings.invoicePrefix = invoicePrefix;
    await settings.save();

    res.json({ shopSettings: settings });
  } catch (err) {
    next(err);
  }
}
