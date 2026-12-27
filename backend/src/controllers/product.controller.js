import { Product } from "../models/Product.js";
import { StockMovement } from "../models/StockMovement.js";
import { AppError } from "../utils/AppError.js";
import { escapeRegex } from "../validators/product.schema.js";

export async function listProducts(req, res, next) {
  try {
    const { q, category, lowStock, page, limit } = req.query;
    const filter = { isActive: true };

    if (category) {
      filter.category = category;
    }

    if (q) {
      const pattern = new RegExp(escapeRegex(q), "i");
      filter.$or = [{ name: pattern }, { sku: pattern }, { category: pattern }];
    }

    if (lowStock) {
      filter.$expr = { $lte: ["$stock", "$reorderLevel"] };
    }

    const skip = (page - 1) * limit;

    const [products, total, categories, stockStats] = await Promise.all([
      Product.find(filter).sort({ name: 1 }).skip(skip).limit(limit),
      Product.countDocuments(filter),
      Product.distinct("category", { isActive: true }),
      Product.aggregate([
        { $match: { isActive: true } },
        {
          $group: {
            _id: null,
            totalProducts: { $sum: 1 },
            lowStockCount: {
              $sum: { $cond: [{ $lte: ["$stock", "$reorderLevel"] }, 1, 0] },
            },
            outOfStockCount: {
              $sum: { $cond: [{ $eq: ["$stock", 0] }, 1, 0] },
            },
          },
        },
      ]),
    ]);

    const summary = stockStats[0] || {
      totalProducts: 0,
      lowStockCount: 0,
      outOfStockCount: 0,
    };

    res.json({
      products: products.map((p) => p.toRoleObject(req.user.role)),
      categories: categories.sort((a, b) => a.localeCompare(b)),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
      summary: {
        totalProducts: summary.totalProducts,
        lowStockCount: summary.lowStockCount,
        outOfStockCount: summary.outOfStockCount,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function getProduct(req, res, next) {
  try {
    const product = await Product.findOne({ _id: req.params.id, isActive: true });
    if (!product) {
      throw new AppError("Product not found", 404, "PRODUCT_NOT_FOUND");
    }
    res.json({ product: product.toRoleObject(req.user.role) });
  } catch (err) {
    next(err);
  }
}

export async function createProduct(req, res, next) {
  try {
    const existingSku = await Product.findOne({ sku: req.body.sku });
    if (existingSku) {
      throw new AppError(
        `A product with SKU ${req.body.sku} already exists`,
        409,
        "DUPLICATE_SKU"
      );
    }

    const product = await Product.create(req.body);

    if (product.stock > 0) {
      await StockMovement.create({
        productId: product._id,
        type: "STOCK_IN",
        quantityChange: product.stock,
        previousStock: 0,
        newStock: product.stock,
        unitCost: product.costPrice,
        note: "Opening stock on product creation",
        performedBy: req.user._id,
      });
    }

    res.status(201).json({ product: product.toRoleObject(req.user.role) });
  } catch (err) {
    next(err);
  }
}

export async function updateProduct(req, res, next) {
  try {
    const product = await Product.findOne({ _id: req.params.id, isActive: true });
    if (!product) {
      throw new AppError("Product not found", 404, "PRODUCT_NOT_FOUND");
    }

    if (req.body.sku && req.body.sku !== product.sku) {
      const duplicate = await Product.findOne({ sku: req.body.sku, _id: { $ne: product._id } });
      if (duplicate) {
        throw new AppError(
          `A product with SKU ${req.body.sku} already exists`,
          409,
          "DUPLICATE_SKU"
        );
      }
    }

    const previousStock = product.stock;
    Object.assign(product, req.body);
    await product.save();

    if (req.body.stock !== undefined && product.stock !== previousStock) {
      await StockMovement.create({
        productId: product._id,
        type: "ADJUSTMENT",
        quantityChange: product.stock - previousStock,
        previousStock,
        newStock: product.stock,
        note: "Stock updated from product editor",
        performedBy: req.user._id,
      });
    }

    res.json({ product: product.toRoleObject(req.user.role) });
  } catch (err) {
    next(err);
  }
}

export async function deleteProduct(req, res, next) {
  try {
    const product = await Product.findOneAndUpdate(
      { _id: req.params.id, isActive: true },
      { isActive: false },
      { new: true }
    );

    if (!product) {
      throw new AppError("Product not found", 404, "PRODUCT_NOT_FOUND");
    }

    res.json({
      message: "Product archived successfully",
      id: product._id.toString(),
    });
  } catch (err) {
    next(err);
  }
}
