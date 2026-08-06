"""
Oil Price Prediction - FastAPI Backend
Runs on http://localhost:8000
"""
import os, sys, json, re
import numpy as np
import pandas as pd
import joblib
from datetime import datetime, timedelta
from typing import Optional
from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse, JSONResponse
from pydantic import BaseModel
from vaderSentiment.vaderSentiment import SentimentIntensityAnalyzer

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
MODEL_DIR = os.path.join(BASE_DIR, "models")
DATASET_PATH = os.path.join(BASE_DIR, "dataset", "oil_dataset.csv")
FRONTEND_DIR = os.path.join(BASE_DIR, "..", "frontend", "dist")

app = FastAPI(title="Oil Price Prediction API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ─── Load artifacts ───────────────────────────────────────────────────────────
print("🔄 Loading ML artifacts...")
model = joblib.load(os.path.join(MODEL_DIR, "price_model.pkl"))
scaler_X = joblib.load(os.path.join(MODEL_DIR, "scaler_X.pkl"))
scaler_y = joblib.load(os.path.join(MODEL_DIR, "scaler_y.pkl"))
tfidf = joblib.load(os.path.join(MODEL_DIR, "tfidf_vectorizer.pkl"))
pca_model = joblib.load(os.path.join(MODEL_DIR, "tfidf_pca.pkl"))
le_impact = joblib.load(os.path.join(MODEL_DIR, "le_impact.pkl"))
le_event = joblib.load(os.path.join(MODEL_DIR, "le_event.pkl"))
le_region = joblib.load(os.path.join(MODEL_DIR, "le_region.pkl"))
with open(os.path.join(MODEL_DIR, "feature_cols.json")) as f:
    FEATURE_COLS = json.load(f)
with open(os.path.join(MODEL_DIR, "model_meta.json")) as f:
    MODEL_META = json.load(f)

analyzer = SentimentIntensityAnalyzer()

# Load dataset
df = pd.read_csv(DATASET_PATH, parse_dates=["date"])
df.sort_values("date", inplace=True)
df.reset_index(drop=True, inplace=True)
df["wti_price"] = df["wti_price"].ffill().bfill()
df["brent_price"] = df["brent_price"].ffill().bfill()
df["article_titles"] = df["article_titles"].fillna("No news today")
df["avg_sentiment"] = df["avg_sentiment"].fillna(0)
df["total_impact"] = df["total_impact"].fillna(0)
df["max_impact_score"] = df["max_impact_score"].fillna(0)
for col in ["lag_1", "lag_3", "lag_7", "rolling_7"]:
    df[col] = df[col].ffill().fillna(0)

# Precompute vader sentiment on dataset
def clean_text(text):
    if pd.isna(text): return ""
    text = str(text).lower().replace("||", " ")
    text = re.sub(r"[^a-z0-9\s]", "", text)
    return text.strip()

df["clean_titles"] = df["article_titles"].apply(clean_text)
df["vader_sentiment"] = df["clean_titles"].apply(
    lambda t: analyzer.polarity_scores(t)["compound"] if t else 0.0
)
df["impact_from_nlp"] = df["vader_sentiment"].abs()

# Encode categoricals
def safe_encode(le, val, default=0):
    try:
        return int(le.transform([val])[0])
    except:
        return default

df["impact_type_enc"] = df["impact_type"].fillna("neutral").apply(lambda x: safe_encode(le_impact, x))
df["event_type_enc"] = df["event_type"].fillna("no_event").apply(lambda x: safe_encode(le_event, x))
df["region_enc"] = df["affected_region"].fillna("global").apply(lambda x: safe_encode(le_region, x))

# Time features
df["day_of_week"] = df["date"].dt.dayofweek
df["month"] = df["date"].dt.month
df["quarter"] = df["date"].dt.quarter
df["price_spread"] = df["brent_price"] - df["wti_price"]
df["price_momentum"] = df["wti_price"].diff(5).fillna(0)
df["price_volatility"] = df["wti_price"].rolling(7).std().fillna(0)
for lag in [1, 3, 7, 14]:
    df[f"wti_lag_{lag}"] = df["wti_price"].shift(lag).bfill()
    df[f"brent_lag_{lag}"] = df["brent_price"].shift(lag).bfill()
df["rolling_14"] = df["wti_price"].rolling(14).mean().bfill()
df["rolling_30"] = df["wti_price"].rolling(30).mean().bfill()

# TF-IDF PCA
tfidf_matrix = tfidf.transform(df["clean_titles"].fillna("")).toarray()
tfidf_pca = pca_model.transform(tfidf_matrix)
tfidf_pca_df = pd.DataFrame(tfidf_pca, columns=[f"tfidf_pca_{i}" for i in range(10)])
df = pd.concat([df.reset_index(drop=True), tfidf_pca_df.reset_index(drop=True)], axis=1)

# Load test predictions
with open(os.path.join(MODEL_DIR, "test_predictions.json")) as f:
    test_predictions = json.load(f)

print("✅ All artifacts loaded. Server ready!")

# ─── Schemas ─────────────────────────────────────────────────────────────────
class PredictRequest(BaseModel):
    news_text: Optional[str] = ""
    brent_price: Optional[float] = None
    event_count: Optional[int] = 1
    impact_type: Optional[str] = "neutral"
    event_type: Optional[str] = "no_event"
    affected_region: Optional[str] = "global"

# ─── Helper: build feature vector ────────────────────────────────────────────
def build_feature_vector(row: dict) -> np.ndarray:
    last = df.iloc[-1]
    text = clean_text(row.get("news_text", ""))
    sentiment = analyzer.polarity_scores(text)["compound"] if text else float(last["vader_sentiment"])

    brent = row.get("brent_price") or float(last["brent_price"])
    wti_latest = float(last["wti_price"])

    imp_type = safe_encode(le_impact, row.get("impact_type", "neutral"))
    ev_type = safe_encode(le_event, row.get("event_type", "no_event"))
    reg_enc = safe_encode(le_region, row.get("affected_region", "global"))

    tfidf_vec = tfidf.transform([text if text else "oil market"]).toarray()
    pca_vec = pca_model.transform(tfidf_vec)[0]

    feat = {
        "brent_price": brent,
        "event_count": row.get("event_count", 1),
        "total_impact": abs(sentiment),
        "max_impact_score": abs(sentiment),
        "avg_sentiment": sentiment,
        "vader_sentiment": sentiment,
        "impact_from_nlp": abs(sentiment),
        "lag_1": float(last["wti_price"]),
        "lag_3": float(df.iloc[-3]["wti_price"]) if len(df) >= 3 else wti_latest,
        "lag_7": float(df.iloc[-7]["wti_price"]) if len(df) >= 7 else wti_latest,
        "rolling_7": float(df["wti_price"].iloc[-7:].mean()),
        "impact_type_enc": imp_type,
        "event_type_enc": ev_type,
        "region_enc": reg_enc,
        "day_of_week": datetime.now().weekday(),
        "month": datetime.now().month,
        "quarter": (datetime.now().month - 1) // 3 + 1,
        "price_spread": brent - wti_latest,
        "price_momentum": float(df["wti_price"].iloc[-1] - df["wti_price"].iloc[-6]) if len(df) >= 6 else 0,
        "price_volatility": float(df["wti_price"].iloc[-7:].std()) if len(df) >= 7 else 0,
        "wti_lag_1": float(df.iloc[-1]["wti_price"]),
        "wti_lag_3": float(df.iloc[-3]["wti_price"]) if len(df) >= 3 else wti_latest,
        "wti_lag_7": float(df.iloc[-7]["wti_price"]) if len(df) >= 7 else wti_latest,
        "wti_lag_14": float(df.iloc[-14]["wti_price"]) if len(df) >= 14 else wti_latest,
        "brent_lag_1": brent,
        "brent_lag_3": float(df.iloc[-3]["brent_price"]) if len(df) >= 3 else brent,
        "brent_lag_7": float(df.iloc[-7]["brent_price"]) if len(df) >= 7 else brent,
        "brent_lag_14": float(df.iloc[-14]["brent_price"]) if len(df) >= 14 else brent,
        "rolling_14": float(df["wti_price"].iloc[-14:].mean()),
        "rolling_30": float(df["wti_price"].iloc[-30:].mean()),
    }
    for i in range(10):
        feat[f"tfidf_pca_{i}"] = float(pca_vec[i])

    vec = np.array([[feat.get(c, 0) for c in FEATURE_COLS]])
    return vec

# ─── Routes ──────────────────────────────────────────────────────────────────

@app.get("/")
def root():
    return {"status": "ok", "message": "Oil Price Prediction API", "version": "1.0.0"}

@app.get("/api/data")
def get_data(limit: int = Query(200, ge=10, le=1100)):
    """Return historical dataset"""
    recent = df.tail(limit).copy()
    records = []
    for _, row in recent.iterrows():
        records.append({
            "date": str(row["date"].date()),
            "wti_price": round(float(row["wti_price"]), 2),
            "brent_price": round(float(row["brent_price"]), 2),
            "event_count": int(row["event_count"]),
            "total_impact": round(float(row["total_impact"]), 4),
            "avg_sentiment": round(float(row["avg_sentiment"]), 4),
            "vader_sentiment": round(float(row["vader_sentiment"]), 4),
            "impact_type": str(row["impact_type"]),
            "event_type": str(row["event_type"]),
            "affected_region": str(row["affected_region"]),
            "rolling_7": round(float(row["rolling_7"]), 2) if not pd.isna(row["rolling_7"]) else None,
        })
    return {"data": records, "total": len(records)}

@app.get("/api/news")
def get_news(limit: int = Query(50, ge=5, le=200)):
    """Return processed news with sentiment"""
    news_df = df[df["article_titles"] != "No news today"].tail(limit).copy()
    results = []
    for _, row in news_df.iterrows():
        titles = str(row["article_titles"]).split("||")
        urls = str(row["article_urls"]).split("||") if not pd.isna(row["article_urls"]) else []
        for i, title in enumerate(titles):
            title = title.strip()
            if not title: continue
            url = urls[i].strip() if i < len(urls) else "#"
            s = analyzer.polarity_scores(title)
            results.append({
                "date": str(row["date"].date()),
                "title": title,
                "url": url,
                "sentiment_score": round(s["compound"], 4),
                "sentiment_label": "Positive" if s["compound"] > 0.05 else ("Negative" if s["compound"] < -0.05 else "Neutral"),
                "impact_score": round(abs(s["compound"]), 4),
                "event_type": str(row["event_type"]),
                "affected_region": str(row["affected_region"]),
                "wti_price": round(float(row["wti_price"]), 2),
            })
    results.sort(key=lambda x: x["date"], reverse=True)
    return {"news": results[:limit], "total": len(results)}

@app.post("/api/predict")
def predict(req: PredictRequest):
    """Predict next-day WTI oil price"""
    try:
        X_raw = build_feature_vector(req.dict())
        X_scaled = scaler_X.transform(X_raw)
        pred_scaled = model.predict(X_scaled)
        predicted_price = float(scaler_y.inverse_transform(pred_scaled.reshape(-1, 1))[0][0])

        current_price = float(df.iloc[-1]["wti_price"])
        change = predicted_price - current_price
        change_pct = (change / current_price) * 100
        trend = "UP 📈" if change > 0.1 else ("DOWN 📉" if change < -0.1 else "STABLE ➡️")
        trend_raw = "UP" if change > 0.1 else ("DOWN" if change < -0.1 else "STABLE")

        # Confidence interval (±1 RMSE)
        rmse = MODEL_META.get("rmse", 3.68)
        lower = round(predicted_price - rmse, 2)
        upper = round(predicted_price + rmse, 2)

        # Sentiment from input text
        news_text = req.news_text or ""
        sentiment = analyzer.polarity_scores(news_text)["compound"] if news_text else float(df.iloc[-1]["vader_sentiment"])

        return {
            "predicted_price": round(predicted_price, 2),
            "current_price": round(current_price, 2),
            "change": round(change, 2),
            "change_pct": round(change_pct, 2),
            "trend": trend,
            "trend_raw": trend_raw,
            "confidence_lower": lower,
            "confidence_upper": upper,
            "sentiment_used": round(sentiment, 4),
            "model_accuracy": MODEL_META.get("accuracy"),
            "prediction_date": (datetime.now() + timedelta(days=1)).strftime("%Y-%m-%d"),
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/model-stats")
def model_stats():
    """Return model performance metadata"""
    recent_df = df.tail(30)
    volatility = float(recent_df["wti_price"].std())
    return {
        **MODEL_META,
        "current_wti": round(float(df.iloc[-1]["wti_price"]), 2),
        "current_brent": round(float(df.iloc[-1]["brent_price"]), 2),
        "last_date": str(df.iloc[-1]["date"].date()),
        "volatility_30d": round(volatility, 2),
        "dataset_rows": len(df),
    }

@app.get("/api/predictions-history")
def predictions_history():
    """Return test set actual vs predicted"""
    return {"predictions": test_predictions}

@app.get("/api/sentiment-trends")
def sentiment_trends():
    """Return rolling sentiment data for chart"""
    recent = df.tail(180).copy()
    records = []
    for _, row in recent.iterrows():
        records.append({
            "date": str(row["date"].date()),
            "sentiment": round(float(row["vader_sentiment"]), 4),
            "wti_price": round(float(row["wti_price"]), 2),
            "impact": round(float(row["impact_from_nlp"]), 4),
            "event_type": str(row["event_type"]),
        })
    return {"data": records}

# ─── Serve frontend (production) ─────────────────────────────────────────────
if os.path.isdir(FRONTEND_DIR):
    app.mount("/assets", StaticFiles(directory=os.path.join(FRONTEND_DIR, "assets")), name="assets")

    @app.get("/{full_path:path}", include_in_schema=False)
    def serve_frontend(full_path: str):
        index = os.path.join(FRONTEND_DIR, "index.html")
        if os.path.exists(index):
            return FileResponse(index)
        return {"error": "Frontend not built yet. Run: cd frontend && npm run build"}

if __name__ == "__main__":
    import uvicorn
    print("\n🚀 Starting Oil Price Prediction API...")
    print("📍 API docs: http://localhost:8000/docs")
    print("📍 Frontend: http://localhost:8000 (after build)")
    uvicorn.run("server:app", host="0.0.0.0", port=8000, reload=True)
