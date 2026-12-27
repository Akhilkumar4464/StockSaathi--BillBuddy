from typing import List, Literal, Optional
from pydantic import BaseModel, Field


class ProductInput(BaseModel):
    productId: str
    sku: str
    name: str
    category: str
    unit: str = "pcs"
    currentStock: float = Field(ge=0)
    reorderLevel: float = Field(ge=0, default=10)


class DailySaleInput(BaseModel):
    productId: str
    date: str  # YYYY-MM-DD
    qty: float = Field(ge=0)


class ForecastRequest(BaseModel):
    products: List[ProductInput]
    dailySales: List[DailySaleInput]
    asOfDate: Optional[str] = None
    windowDays: int = Field(default=7, ge=3, le=60)
    minHistoryDays: int = Field(default=14, ge=3, le=90)
    minActiveDays: int = Field(default=5, ge=1, le=30)
    safetyStockDays: int = Field(default=5, ge=0, le=30)


class ProductForecast(BaseModel):
    productId: str
    sku: str
    name: str
    category: str
    unit: str
    currentStock: float
    reorderLevel: float
    historyDays: int
    activeSaleDays: int
    avgDailyDemand: Optional[float] = None
    predicted7d: Optional[float] = None
    predicted30d: Optional[float] = None
    daysOfStockLeft: Optional[float] = None
    suggestedReorderQty: Optional[int] = None
    needsReorder: bool = False
    status: Literal["ok", "not_enough_data"]
    message: str


class ForecastSummary(BaseModel):
    totalProducts: int
    forecastedProducts: int
    insufficientDataProducts: int
    reorderRecommendedCount: int


class ForecastResponse(BaseModel):
    asOfDate: str
    method: str
    windowDays: int
    forecasts: List[ProductForecast]
    summary: ForecastSummary
