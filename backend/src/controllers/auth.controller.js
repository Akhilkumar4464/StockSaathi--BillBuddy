import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import { ShopSetting } from "../models/ShopSetting.js";
import { User } from "../models/User.js";
import { DEMO_ACCOUNTS, ensureDemoAccounts } from "../services/demoAccounts.service.js";
import { AppError } from "../utils/AppError.js";

function signToken(user) {
  return jwt.sign({ sub: user._id.toString(), role: user.role }, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn,
  });
}

export async function getSetupStatus(_req, res, next) {
  try {
    const userCount = await User.countDocuments();
    res.json({
      needsOwnerSetup: userCount === 0,
      demoLoginEnabled: env.enableDemoLogin,
      demoCredentials: env.enableDemoLogin
        ? {
            owner: { email: DEMO_ACCOUNTS.owner.email, password: DEMO_ACCOUNTS.owner.password },
            cashier: {
              email: DEMO_ACCOUNTS.cashier.email,
              password: DEMO_ACCOUNTS.cashier.password,
            },
          }
        : null,
    });
  } catch (err) {
    next(err);
  }
}

export async function setupOwner(req, res, next) {
  try {
    const existingCount = await User.countDocuments();
    if (existingCount > 0) {
      throw new AppError(
        "Initial owner setup has already been completed. Please sign in.",
        409,
        "SETUP_ALREADY_COMPLETED"
      );
    }

    const { name, email, password, shopName, gstin, address, phone } = req.body;
    const passwordHash = await bcrypt.hash(password, 10);

    const owner = await User.create({
      name,
      email,
      passwordHash,
      role: "owner",
      isActive: true,
    });

    const settings = await ShopSetting.getOrCreate();
    if (shopName) settings.shopName = shopName;
    if (gstin !== undefined) settings.gstin = gstin;
    if (address !== undefined) settings.address = address;
    if (phone !== undefined) settings.phone = phone;
    await settings.save();

    const token = signToken(owner);
    res.status(201).json({
      token,
      user: owner.toSafeObject(),
      shopSettings: settings,
    });
  } catch (err) {
    next(err);
  }
}

export async function register(req, res, next) {
  try {
    const { name, email, password, role } = req.body;
    const existing = await User.findOne({ email });
    if (existing) {
      throw new AppError("An account with this email already exists", 409, "DUPLICATE_EMAIL");
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await User.create({
      name,
      email,
      passwordHash,
      role,
      isActive: true,
    });

    const shopSettings = await ShopSetting.getOrCreate();
    const token = signToken(user);

    res.status(201).json({
      token,
      user: user.toSafeObject(),
      shopSettings,
    });
  } catch (err) {
    next(err);
  }
}

export async function login(req, res, next) {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email }).select("+passwordHash");

    if (!user) {
      throw new AppError("Invalid email or password", 401, "INVALID_CREDENTIALS");
    }
    if (!user.isActive) {
      throw new AppError("This account has been deactivated by the owner", 403, "ACCOUNT_DISABLED");
    }

    const matches = await bcrypt.compare(password, user.passwordHash);
    if (!matches) {
      throw new AppError("Invalid email or password", 401, "INVALID_CREDENTIALS");
    }

    const shopSettings = await ShopSetting.getOrCreate();
    const token = signToken(user);

    res.json({
      token,
      user: user.toSafeObject(),
      shopSettings,
    });
  } catch (err) {
    next(err);
  }
}

export async function getMe(req, res, next) {
  try {
    const shopSettings = await ShopSetting.getOrCreate();
    res.json({
      user: req.user.toSafeObject(),
      shopSettings,
    });
  } catch (err) {
    next(err);
  }
}

export async function demoLogin(req, res, next) {
  try {
    if (!env.enableDemoLogin) {
      throw new AppError("Demo login is disabled in this environment", 403, "DEMO_DISABLED");
    }

    const { role } = req.body;
    const seeded = await ensureDemoAccounts();
    const user = seeded[role];
    const token = signToken(user);

    res.json({
      token,
      user: user.toSafeObject(),
      shopSettings: seeded.shopSettings,
    });
  } catch (err) {
    next(err);
  }
}
