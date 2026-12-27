import { Product } from "../models/Product.js";
import { StockMovement } from "../models/StockMovement.js";
import { AppError } from "../utils/AppError.js";

export async function recordStockIn(req, res, next) {
  try {
    const { productId, quantity, unitCost, updateCostPrice, referenceId, note } = req.body;

    const updateDoc = { $inc: { stock: quantity } };
    if (updateCostPrice && unitCost !== undefined) {
      updateDoc.$set = { costPrice: unitCost };
    }

    const updated = await Product.findOneAndUpdate(
      { _id: productId, isActive: true },
      updateDoc,
      { new: true }
    );

    if (!updated) {
      throw new AppError("Active product not found", 404, "PRODUCT_NOT_FOUND");
    }

    const previousStock = updated.stock - quantity;
    const movement = await StockMovement.create({
      productId: updated._id,
      type: "STOCK_IN",
      quantityChange: quantity,
      previousStock,
      newStock: updated.stock,
      unitCost: unitCost ?? updated.costPrice,
      referenceId: referenceId || "",
      note: note || "Supplier stock-in",
      performedBy: req.user._id,
    });

    res.status(201).json({
      product: updated.toRoleObject(req.user.role),
      movement,
    });
  } catch (err) {
    next(err);
  }
}

export async function adjustStock(req, res, next) {
  try {
    const { productId, quantityChange, type, referenceId, note } = req.body;

    const filter = { _id: productId, isActive: true };
    if (quantityChange < 0) {
      filter.stock = { $gte: Math.abs(quantityChange) };
    }

    const updated = await Product.findOneAndUpdate(
      filter,
      { $inc: { stock: quantityChange } },
      { new: true }
    );

    if (!updated) {
      const exists = await Product.findOne({ _id: productId, isActive: true });
      if (!exists) {
        throw new AppError("Active product not found", 404, "PRODUCT_NOT_FOUND");
      }
      throw new AppError(
        `Cannot reduce stock by ${Math.abs(quantityChange)} — only ${exists.stock} ${exists.unit} in stock`,
        409,
        "INSUFFICIENT_STOCK"
      );
    }

    const previousStock = updated.stock - quantityChange;
    const movement = await StockMovement.create({
      productId: updated._id,
      type,
      quantityChange,
      previousStock,
      newStock: updated.stock,
      referenceId: referenceId || "",
      note,
      performedBy: req.user._id,
    });

    res.status(201).json({
      product: updated.toRoleObject(req.user.role),
      movement,
    });
  } catch (err) {
    next(err);
  }
}

export async function listMovements(req, res, next) {
  try {
    const { productId, type, startDate, endDate, page, limit } = req.query;
    const filter = {};

    if (productId) filter.productId = productId;
    if (type) filter.type = type;

    if (startDate || endDate) {
      filter.createdAt = {};
      if (startDate) filter.createdAt.$gte = new Date(startDate);
      if (endDate) {
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        filter.createdAt.$lte = end;
      }
    }

    const skip = (page - 1) * limit;
    const [movements, total] = await Promise.all([
      StockMovement.find(filter)
        .populate("productId", "name sku unit category")
        .populate("performedBy", "name role")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      StockMovement.countDocuments(filter),
    ]);

    res.json({
      movements: movements.map((m) => ({
        id: m._id.toString(),
        product: m.productId
          ? {
              id: m.productId._id.toString(),
              name: m.productId.name,
              sku: m.productId.sku,
              unit: m.productId.unit,
              category: m.productId.category,
            }
          : null,
        type: m.type,
        quantityChange: m.quantityChange,
        previousStock: m.previousStock,
        newStock: m.newStock,
        unitCost: m.unitCost,
        referenceId: m.referenceId,
        note: m.note,
        performedBy: m.performedBy
          ? { name: m.performedBy.name, role: m.performedBy.role }
          : null,
        isDemo: m.isDemo,
        createdAt: m.createdAt,
      })),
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

export async function getLowStockAlerts(req, res, next) {
  try {
    const lowStockProducts = await Product.find({
      isActive: true,
      $expr: { $lte: ["$stock", "$reorderLevel"] },
    }).sort({ stock: 1, name: 1 });

    const alerts = lowStockProducts.map((p) => {
      const obj = p.toRoleObject(req.user.role);
      return {
        ...obj,
        deficit: Math.max(0, p.reorderLevel - p.stock),
        suggestedRestockQty: Math.max(1, p.reorderLevel * 2 - p.stock),
      };
    });

    res.json({
      alerts,
      totalAlerts: alerts.length,
      outOfStockCount: alerts.filter((a) => a.isOutOfStock).length,
    });
  } catch (err) {
    next(err);
  }
}
