from fastapi import FastAPI
from .forecaster import compute_forecasts
from .schemas import ForecastRequest, ForecastResponse

app = FastAPI(
    title="StockSaathi Analytics Service",
    version="1.0.0",
    description="Pandas moving-average demand forecasting for StockSaathi",
)


@app.get("/health")
def health():
    return {"status": "ok", "service": "stocksaathi-analytics"}


@app.post("/forecast", response_model=ForecastResponse)
def forecast(payload: ForecastRequest):
    return compute_forecasts(payload)
