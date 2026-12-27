import mongoose from "mongoose";
import { connectDB } from "../config/db.js";
import { env } from "../config/env.js";
import { Bill } from "../models/Bill.js";
import { Product } from "../models/Product.js";
import { StockMovement } from "../models/StockMovement.js";
import { calculateBillTotals } from "../services/billing.service.js";
import { DEMO_ACCOUNTS, ensureDemoAccounts } from "../services/demoAccounts.service.js";

const DEMO_PRODUCTS = [
  // Fast movers
  { name: "Amul Taaza Milk 1L", sku: "DEMO-MILK-1L", category: "Dairy", unit: "L", costPrice: 58, sellingPrice: 68, gstRate: 0, stock: 18, reorderLevel: 25, avgDaily: 14, trend: 0.25 },
  { name: "Tata Salt 1kg", sku: "DEMO-SALT-1KG", category: "Groceries", unit: "pack", costPrice: 21, sellingPrice: 28, gstRate: 0, stock: 65, reorderLevel: 20, avgDaily: 8, trend: 0.1 },
  { name: "Maggi 2-Min Noodles 280g", sku: "DEMO-MAGGI-4P", category: "Snacks", unit: "pack", costPrice: 44, sellingPrice: 56, gstRate: 12, stock: 12, reorderLevel: 20, avgDaily: 7, trend: 0.3 },
  { name: "Parle-G Gold 1kg", sku: "DEMO-PARLE-1KG", category: "Snacks", unit: "pack", costPrice: 78, sellingPrice: 95, gstRate: 18, stock: 42, reorderLevel: 15, avgDaily: 5, trend: 0.15 },
  { name: "Aashirvaad Atta 5kg", sku: "DEMO-ATTA-5KG", category: "Groceries", unit: "pack", costPrice: 215, sellingPrice: 265, gstRate: 5, stock: 14, reorderLevel: 12, avgDaily: 4, trend: 0.2 },

  // Steady movers
  { name: "Fortune Sunlite Oil 1L", sku: "DEMO-OIL-1L", category: "Groceries", unit: "L", costPrice: 126, sellingPrice: 152, gstRate: 5, stock: 34, reorderLevel: 15, avgDaily: 4, trend: 0.05 },
  { name: "Brooke Bond Red Label 250g", sku: "DEMO-TEA-250G", category: "Beverages", unit: "pack", costPrice: 112, sellingPrice: 140, gstRate: 5, stock: 26, reorderLevel: 10, avgDaily: 3, trend: 0.1 },
  { name: "India Gate Basmati Rice 5kg", sku: "DEMO-RICE-5KG", category: "Groceries", unit: "pack", costPrice: 440, sellingPrice: 540, gstRate: 5, stock: 9, reorderLevel: 10, avgDaily: 2.5, trend: 0.15 },
  { name: "Surf Excel Easy Wash 1kg", sku: "DEMO-SURF-1KG", category: "Household", unit: "pack", costPrice: 108, sellingPrice: 135, gstRate: 18, stock: 28, reorderLevel: 12, avgDaily: 3, trend: 0.0 },
  { name: "Colgate Strong Teeth 200g", sku: "DEMO-COLG-200", category: "Personal Care", unit: "pcs", costPrice: 82, sellingPrice: 105, gstRate: 18, stock: 24, reorderLevel: 10, avgDaily: 2.5, trend: 0.05 },
  { name: "Coca-Cola 750ml", sku: "DEMO-COKE-750", category: "Beverages", unit: "pcs", costPrice: 32, sellingPrice: 42, gstRate: 28, stock: 45, reorderLevel: 15, avgDaily: 5, trend: 0.2 },
  { name: "Amul Butter 500g", sku: "DEMO-BUTR-500", category: "Dairy", unit: "pack", costPrice: 240, sellingPrice: 285, gstRate: 12, stock: 6, reorderLevel: 8, avgDaily: 2, trend: 0.1 },

  // Slow movers
  { name: "Bournvita Jar 500g", sku: "DEMO-BOURN-500", category: "Beverages", unit: "pcs", costPrice: 215, sellingPrice: 260, gstRate: 18, stock: 22, reorderLevel: 6, avgDaily: 0.8, trend: -0.2 },
  { name: "Dettol Handwash Refill 750ml", sku: "DEMO-DETT-750", category: "Personal Care", unit: "pcs", costPrice: 88, sellingPrice: 112, gstRate: 18, stock: 19, reorderLevel: 6, avgDaily: 0.7, trend: -0.15 },
  { name: "Vim Dishwash Gel 750ml", sku: "DEMO-VIM-750", category: "Household", unit: "pcs", costPrice: 138, sellingPrice: 170, gstRate: 18, stock: 16, reorderLevel: 6, avgDaily: 0.9, trend: -0.1 },
  { name: "Haldiram Aloo Bhujia 400g", sku: "DEMO-BHUJ-400", category: "Snacks", unit: "pack", costPrice: 82, sellingPrice: 105, gstRate: 12, stock: 0, reorderLevel: 8, avgDaily: 1.2, trend: 0.0 },

  // Brand-new items with < 4 days history to trigger "Not enough data" in Forecast
  { name: "Organic Jaggery Powder 500g", sku: "DEMO-JAGG-NEW", category: "Groceries", unit: "pack", costPrice: 55, sellingPrice: 75, gstRate: 5, stock: 24, reorderLevel: 8, avgDaily: 2, trend: 0, onlyLastDays: 3 },
  { name: "Cold Brew Coffee Can 250ml", sku: "DEMO-BREW-NEW", category: "Beverages", unit: "pcs", costPrice: 68, sellingPrice: 95, gstRate: 18, stock: 18, reorderLevel: 6, avgDaily: 1.5, trend: 0, onlyLastDays: 2 },
];

// Simple deterministic PRNG so demo data is reproducible across runs
function createRng(seed = 20261227) {
  let state = seed >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

async function clearDemoData() {
  const [billsRes, movRes, prodRes] = await Promise.all([
    Bill.deleteMany({ isDemo: true }),
    StockMovement.deleteMany({ isDemo: true }),
    Product.deleteMany({ isDemo: true }),
  ]);
  console.log(
    `Cleared existing demo records: ${prodRes.deletedCount} products, ${billsRes.deletedCount} bills, ${movRes.deletedCount} stock movements.`
  );
}

async function seedDemoData() {
  const clearOnly = process.argv.includes("--clear");
  await connectDB(env.mongodbUri);

  await clearDemoData();
  if (clearOnly) {
    await mongoose.disconnect();
    return;
  }

  const { owner, cashier } = await ensureDemoAccounts();
  const rng = createRng();

  const createdProducts = [];
  for (const spec of DEMO_PRODUCTS) {
    const doc = await Product.create({
      name: spec.name,
      sku: spec.sku,
      category: spec.category,
      unit: spec.unit,
      costPrice: spec.costPrice,
      sellingPrice: spec.sellingPrice,
      gstRate: spec.gstRate,
      stock: spec.stock,
      reorderLevel: spec.reorderLevel,
      isActive: true,
      isDemo: true,
    });
    createdProducts.push({ doc, spec });
  }

  const totalDays = 180; // 6 months
  const today = new Date();
  today.setHours(12, 0, 0, 0);

  const billsToInsert = [];
  const movementsToInsert = [];
  const paymentModes = ["CASH", "UPI", "UPI", "CARD", "CASH"];
  let invoiceCounter = 1;

  // Opening demo stock-in records
  for (const { doc, spec } of createdProducts) {
    const startDay = new Date(today);
    startDay.setDate(startDay.getDate() - (spec.onlyLastDays ? spec.onlyLastDays : totalDays));
    movementsToInsert.push({
      productId: doc._id,
      type: "STOCK_IN",
      quantityChange: spec.stock + 100,
      previousStock: 0,
      newStock: spec.stock + 100,
      unitCost: spec.costPrice,
      referenceId: "DEMO-OPENING",
      note: "DEMO DATA: Initial wholesale inventory",
      performedBy: owner._id,
      isDemo: true,
      createdAt: startDay,
      updatedAt: startDay,
    });
  }

  for (let daysAgo = totalDays - 1; daysAgo >= 0; daysAgo--) {
    const dayDate = new Date(today);
    dayDate.setDate(dayDate.getDate() - daysAgo);
    const isWeekend = dayDate.getDay() === 0 || dayDate.getDay() === 6;
    const progress = (totalDays - 1 - daysAgo) / totalDays; // 0 -> 1

    // Determine unit sales per product for this day
    const dayProductSales = [];
    for (const { doc, spec } of createdProducts) {
      if (spec.onlyLastDays && daysAgo >= spec.onlyLastDays) {
        continue;
      }
      const trendFactor = 1 + spec.trend * (progress - 0.5);
      const weekendFactor = isWeekend ? 1.25 : 0.95;
      const noise = 0.55 + rng() * 0.9;
      const expected = spec.avgDaily * trendFactor * weekendFactor * noise;
      const qty = Math.max(0, Math.round(expected));
      if (qty > 0) {
        dayProductSales.push({ product: doc, qty });
      }
    }

    if (dayProductSales.length === 0) continue;

    // Group into 4-8 realistic daily bills
    const billsToday = Math.min(dayProductSales.length, 4 + Math.floor(rng() * 5));
    const buckets = Array.from({ length: billsToday }, () => []);

    dayProductSales.forEach((entry, idx) => {
      buckets[idx % billsToday].push(entry);
    });

    for (const bucket of buckets) {
      if (bucket.length === 0) continue;

      const billTime = new Date(dayDate);
      billTime.setHours(9 + Math.floor(rng() * 12), Math.floor(rng() * 60), Math.floor(rng() * 60));

      const discountRoll = rng();
      const billDiscountType = discountRoll > 0.85 ? "percent" : "none";
      const billDiscountValue = billDiscountType === "percent" ? 5 : 0;

      const totals = calculateBillTotals(
        bucket.map((b) => ({ product: b.product, qty: b.qty, lineDiscount: 0 })),
        billDiscountType,
        billDiscountValue
      );

      const invoiceNumber = `DEMO-${billTime.getFullYear()}-${String(invoiceCounter++).padStart(6, "0")}`;
      const chosenCashier = rng() > 0.25 ? cashier : owner;

      billsToInsert.push({
        invoiceNumber,
        ...totals,
        paymentMethod: paymentModes[Math.floor(rng() * paymentModes.length)],
        customerName: "",
        customerPhone: "",
        cashierId: chosenCashier._id,
        cashierName: chosenCashier.name,
        billedAt: billTime,
        isDemo: true,
        createdAt: billTime,
        updatedAt: billTime,
      });

      for (const entry of bucket) {
        movementsToInsert.push({
          productId: entry.product._id,
          type: "SALE",
          quantityChange: -entry.qty,
          previousStock: entry.product.stock + entry.qty,
          newStock: entry.product.stock,
          referenceId: invoiceNumber,
          note: `DEMO DATA: Sale ${invoiceNumber}`,
          performedBy: chosenCashier._id,
          isDemo: true,
          createdAt: billTime,
          updatedAt: billTime,
        });
      }
    }
  }

  await Bill.insertMany(billsToInsert, { ordered: false });
  await StockMovement.insertMany(movementsToInsert, { ordered: false });

  console.log("====================================================");
  console.log("DEMO DATA SEEDED (6 months, clearly labelled isDemo: true)");
  console.log(`  Products created : ${createdProducts.length} (includes 2 brand-new items for 'Not enough data')`);
  console.log(`  Bills generated  : ${billsToInsert.length}`);
  console.log(`  Stock movements  : ${movementsToInsert.length}`);
  console.log(`  Demo Owner       : ${DEMO_ACCOUNTS.owner.email} / ${DEMO_ACCOUNTS.owner.password}`);
  console.log(`  Demo Cashier     : ${DEMO_ACCOUNTS.cashier.email} / ${DEMO_ACCOUNTS.cashier.password}`);
  console.log("====================================================");

  await mongoose.disconnect();
}

seedDemoData().catch((err) => {
  console.error("Failed to seed 6-month demo data:", err);
  process.exit(1);
});
