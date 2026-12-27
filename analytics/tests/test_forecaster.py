from datetime import date, timedelta
import unittest

from app.forecaster import compute_forecasts
from app.schemas import DailySaleInput, ForecastRequest, ProductInput


class ForecasterTests(unittest.TestCase):
    def test_moving_average_and_reorder_calculation(self):
        as_of = date(2026, 12, 20)
        sales = [
            DailySaleInput(
                productId="p1",
                date=(as_of - timedelta(days=i)).isoformat(),
                qty=4.0,
            )
            for i in range(20)
        ]

        req = ForecastRequest(
            products=[
                ProductInput(
                    productId="p1",
                    sku="MILK-1L",
                    name="Amul Milk 1L",
                    category="Dairy",
                    unit="L",
                    currentStock=15,
                    reorderLevel=10,
                )
            ],
            dailySales=sales,
            asOfDate=as_of.isoformat(),
            windowDays=7,
            minHistoryDays=14,
            minActiveDays=5,
            safetyStockDays=5,
        )

        res = compute_forecasts(req)
        self.assertEqual(res.summary.forecastedProducts, 1)
        f = res.forecasts[0]
        self.assertEqual(f.status, "ok")
        self.assertEqual(f.avgDailyDemand, 4.0)
        self.assertEqual(f.predicted7d, 28.0)
        self.assertEqual(f.predicted30d, 120.0)
        # Target = 120 + 4*5 = 140; minus 15 currentStock => 125
        self.assertEqual(f.suggestedReorderQty, 125)
        self.assertTrue(f.needsReorder)

    def test_short_history_returns_not_enough_data(self):
        as_of = date(2026, 12, 20)
        sales = [
            DailySaleInput(
                productId="p2",
                date=(as_of - timedelta(days=i)).isoformat(),
                qty=3.0,
            )
            for i in range(3)
        ]

        req = ForecastRequest(
            products=[
                ProductInput(
                    productId="p2",
                    sku="NEW-TEA",
                    name="New Green Tea",
                    category="Beverages",
                    unit="pack",
                    currentStock=20,
                    reorderLevel=5,
                )
            ],
            dailySales=sales,
            asOfDate=as_of.isoformat(),
            windowDays=7,
            minHistoryDays=14,
            minActiveDays=5,
        )

        res = compute_forecasts(req)
        self.assertEqual(res.summary.insufficientDataProducts, 1)
        f = res.forecasts[0]
        self.assertEqual(f.status, "not_enough_data")
        self.assertEqual(f.message, "Not enough data")
        self.assertIsNone(f.predicted7d)
        self.assertIsNone(f.predicted30d)


if __name__ == "__main__":
    unittest.main()
