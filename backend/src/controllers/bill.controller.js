import { Bill } from "../models/Bill.js";
import { createBillAndDeductStock } from "../services/billing.service.js";
import { AppError } from "../utils/AppError.js";
import { escapeRegex } from "../validators/product.schema.js";

export async function createBill(req, res, next) {
  try {
    const bill = await createBillAndDeductStock({
      payload: req.body,
      user: req.user,
    });
    res.status(201).json({ bill: bill.toRoleObject(req.user.role) });
  } catch (err) {
    next(err);
  }
}

export async function listBills(req, res, next) {
  try {
    const { invoice, startDate, endDate, paymentMethod, page, limit } = req.query;
    const filter = {};

    if (req.user.role === "cashier") {
      const startOfToday = new Date();
      startOfToday.setHours(0, 0, 0, 0);
      filter.$or = [
        { cashierId: req.user._id },
        { billedAt: { $gte: startOfToday } },
      ];
    }

    if (invoice) {
      filter.invoiceNumber = new RegExp(escapeRegex(invoice), "i");
    }

    if (paymentMethod) {
      filter.paymentMethod = paymentMethod;
    }

    if (startDate || endDate) {
      filter.billedAt = {};
      if (startDate) filter.billedAt.$gte = new Date(startDate);
      if (endDate) {
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        filter.billedAt.$lte = end;
      }
    }

    const skip = (page - 1) * limit;
    const [bills, total] = await Promise.all([
      Bill.find(filter).sort({ billedAt: -1 }).skip(skip).limit(limit),
      Bill.countDocuments(filter),
    ]);

    res.json({
      bills: bills.map((b) => b.toRoleObject(req.user.role)),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function getBill(req, res, next) {
  try {
    const bill = await Bill.findById(req.params.id);
    if (!bill) {
      throw new AppError("Invoice not found", 404, "BILL_NOT_FOUND");
    }

    if (req.user.role === "cashier") {
      const startOfToday = new Date();
      startOfToday.setHours(0, 0, 0, 0);
      const isOwn = bill.cashierId.toString() === req.user._id.toString();
      const isToday = bill.billedAt >= startOfToday;
      if (!isOwn && !isToday) {
        throw new AppError("You do not have access to this historical invoice", 403, "FORBIDDEN");
      }
    }

    res.json({ bill: bill.toRoleObject(req.user.role) });
  } catch (err) {
    next(err);
  }
}
