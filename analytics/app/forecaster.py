import math
from datetime import date
from typing import Dict, List
import pandas as pd

from .schemas import ForecastRequest, ForecastResponse, ForecastSummary, ProductForecast


def compute_forecasts(payload: ForecastRequest) -> ForecastResponse:
    """
    Computes 7-day and 30-day demand predictions per product using a pandas
    rolling moving average over a continuous zero-filled daily time series.
    Returns 'Not enough data' when product sales history is shorter than
    the configured thresholds.
    """
    as_of_str = payload.asOfDate or date.today().isoformat()
    as_of_ts = pd.to_datetime(as_of_str).normalize()

    if payload.dailySales:
        sales_df = pd.DataFrame([s.model_dump() for s in payload.dailySales])
        sales_df["date"] = pd.to_datetime(sales_df["date"]).dt.normalize()
        sales_df = (
            sales_df.groupby(["productId", "date"], as_index=False)["qty"].sum()
        )
    else:
        sales_df = pd.DataFrame(columns=["productId", "date", "qty"])

    grouped_sales: Dict[str, pd.DataFrame] = {}
    if not sales_df.empty:
        for pid, grp in sales_df.groupby("productId"):
            grouped_sales[str(pid)] = grp.sort_values("date")

    forecasts: List[ProductForecast] = []

    for prod in payload.products:
        grp = grouped_sales.get(prod.productId)

        if grp is None or grp.empty:
            forecasts.append(
                ProductForecast(
                    productId=prod.productId,
                    sku=prod.sku,
                    name=prod.name,
                    category=prod.category,
                    unit=prod.unit,
                    currentStock=prod.currentStock,
                    reorderLevel=prod.reorderLevel,
                    historyDays=0,
                    activeSaleDays=0,
                    needsReorder=prod.currentStock <= prod.reorderLevel,
                    status="not_enough_data",
                    message="Not enough data",
                )
            )
            continue

        first_sale_ts = grp["date"].min()
        end_ts = max(as_of_ts, grp["date"].max())
        history_span_days = int((end_ts - first_sale_ts).days) + 1
        active_sale_days = int((grp["qty"] > 0).sum())

        if (
            history_span_days < payload.minHistoryDays
            or active_sale_days < payload.minActiveDays
        ):
            forecasts.append(
                ProductForecast(
                    productId=prod.productId,
                    sku=prod.sku,
                    name=prod.name,
                    category=prod.category,
                    unit=prod.unit,
                    currentStock=prod.currentStock,
                    reorderLevel=prod.reorderLevel,
                    historyDays=history_span_days,
                    activeSaleDays=active_sale_days,
                    needsReorder=prod.currentStock <= prod.reorderLevel,
                    status="not_enough_data",
                    message="Not enough data",
                )
            )
            continue

        # Reindex to a complete daily series so non-sale days count as 0 demand
        full_index = pd.date_range(start=first_sale_ts, end=end_ts, freq="D")
        daily_series = (
            grp.set_index("date")["qty"]
            .reindex(full_index, fill_value=0.0)
            .astype(float)
        )

        # Rolling moving average over the trailing windowDays
        rolling_ma = daily_series.rolling(
            window=payload.windowDays, min_periods=1
        ).mean()
        avg_daily = max(0.0, round(float(rolling_ma.iloc[-1]), 2))

        predicted_7d = round(avg_daily * 7.0, 1)
        predicted_30d = round(avg_daily * 30.0, 1)

        days_left = (
            round(prod.currentStock / avg_daily, 1) if avg_daily > 0 else 999.0
        )

        safety_buffer = avg_daily * payload.safetyStockDays
        target_stock = max(prod.reorderLevel, predicted_30d + safety_buffer)
        suggested_reorder = max(0, int(math.ceil(target_stock - prod.currentStock)))
        needs_reorder = (
            prod.currentStock <= prod.reorderLevel
            or prod.currentStock < (predicted_7d + safety_buffer)
        )

        forecasts.append(
            ProductForecast(
                productId=prod.productId,
                sku=prod.sku,
                name=prod.name,
                category=prod.category,
                unit=prod.unit,
                currentStock=prod.currentStock,
                reorderLevel=prod.reorderLevel,
                historyDays=history_span_days,
                activeSaleDays=active_sale_days,
                avgDailyDemand=avg_daily,
                predicted7d=predicted_7d,
                predicted30d=predicted_30d,
                daysOfStockLeft=days_left,
                suggestedReorderQty=suggested_reorder,
                needsReorder=needs_reorder,
                status="ok",
                message="Moving average forecast ready",
            )
        )

    # Sort urgent reorders first, then highest 30-day predicted demand
    forecasts.sort(
        key=lambda f: (
            0 if f.status == "ok" else 1,
            0 if f.needsReorder else 1,
            -(f.predicted30d or 0.0),
        )
    )

    forecasted_count = sum(1 for f in forecasts if f.status == "ok")
    insufficient_count = len(forecasts) - forecasted_count
    reorder_count = sum(
        1 for f in forecasts if f.status == "ok" and (f.suggestedReorderQty or 0) > 0
    )

    return ForecastResponse(
        asOfDate=as_of_ts.date().isoformat(),
        method=f"{payload.windowDays}-day simple moving average (pandas)",
        windowDays=payload.windowDays,
        forecasts=forecasts,
        summary=ForecastSummary(
            totalProducts=len(forecasts),
            forecastedProducts=forecasted_count,
            insufficientDataProducts=insufficient_count,
            reorderRecommendedCount=reorder_count,
        ),
    )
