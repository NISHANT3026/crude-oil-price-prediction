"""
Oil Price Prediction - ML Training Pipeline
Uses GradientBoosting (production-grade, no TF dependency) + VADER NLP
"""
import os, sys, json, joblib
import numpy as np
import pandas as pd
from sklearn.preprocessing import MinMaxScaler
from sklearn.ensemble import GradientBoostingRegressor
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.decomposition import PCA
from vaderSentiment.vaderSentiment import SentimentIntensityAnalyzer
import warnings
warnings.filterwarnings("ignore")

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DATASET_PATH = os.path.join(BASE_DIR, "..", "dataset", "oil_dataset.csv")
MODEL_DIR = os.path.join(BASE_DIR, "..", "models")
os.makedirs(MODEL_DIR, exist_ok=True)

# ─── 1. LOAD & PREPROCESS ────────────────────────────────────────────────────
print("📂 Loading dataset...")
df = pd.read_csv(DATASET_PATH, parse_dates=["date"])
df.sort_values("date", inplace=True)
df.reset_index(drop=True, inplace=True)

# Fill missing prices forward then backward
df["wti_price"] = df["wti_price"].ffill().bfill()
df["brent_price"] = df["brent_price"].ffill().bfill()

# Fill lag/rolling features
for col in ["lag_1", "lag_3", "lag_7", "rolling_7"]:
    df[col] = df[col].ffill().fillna(0)

df["article_titles"] = df["article_titles"].fillna("No news today")
df["avg_sentiment"] = df["avg_sentiment"].fillna(0)
df["total_impact"] = df["total_impact"].fillna(0)
df["max_impact_score"] = df["max_impact_score"].fillna(0)
df["event_count"] = df["event_count"].fillna(0)

print(f"✅ Loaded {len(df)} rows ({df['date'].min().date()} → {df['date'].max().date()})")

# ─── 2. NLP PROCESSING ───────────────────────────────────────────────────────
print("🔤 Running NLP sentiment analysis...")
analyzer = SentimentIntensityAnalyzer()

def clean_text(text):
    if pd.isna(text): return ""
    text = str(text).lower()
    text = text.replace("||", " ")
    # keep alphanumeric and spaces
    import re
    text = re.sub(r"[^a-z0-9\s]", "", text)
    return text.strip()

df["clean_titles"] = df["article_titles"].apply(clean_text)

def get_vader_sentiment(text):
    if not text: return 0.0
    scores = analyzer.polarity_scores(text)
    return scores["compound"]

df["vader_sentiment"] = df["clean_titles"].apply(get_vader_sentiment)
df["impact_from_nlp"] = df["vader_sentiment"].abs()

# TF-IDF vectorizer on titles
print("📊 Building TF-IDF features...")
tfidf = TfidfVectorizer(max_features=50, stop_words="english", ngram_range=(1,2))
tfidf_matrix = tfidf.fit_transform(df["clean_titles"].fillna("")).toarray()
tfidf_df = pd.DataFrame(tfidf_matrix, columns=[f"tfidf_{i}" for i in range(tfidf_matrix.shape[1])])

# PCA to reduce TF-IDF to 10 components
pca = PCA(n_components=10)
tfidf_pca = pca.fit_transform(tfidf_matrix)
tfidf_pca_df = pd.DataFrame(tfidf_pca, columns=[f"tfidf_pca_{i}" for i in range(10)])

# Encode categorical
from sklearn.preprocessing import LabelEncoder
le_impact = LabelEncoder()
le_event = LabelEncoder()
le_region = LabelEncoder()
df["impact_type_enc"] = le_impact.fit_transform(df["impact_type"].fillna("neutral"))
df["event_type_enc"] = le_event.fit_transform(df["event_type"].fillna("no_event"))
df["region_enc"] = le_region.fit_transform(df["affected_region"].fillna("global"))

# ─── 3. FEATURE ENGINEERING ──────────────────────────────────────────────────
print("⚙️  Engineering features...")

# Time features
df["day_of_week"] = df["date"].dt.dayofweek
df["month"] = df["date"].dt.month
df["quarter"] = df["date"].dt.quarter

# Price spread
df["price_spread"] = df["brent_price"] - df["wti_price"]

# Momentum
df["price_momentum"] = df["wti_price"].diff(5).fillna(0)
df["price_volatility"] = df["wti_price"].rolling(7).std().fillna(0)

# Additional lag features
for lag in [1, 3, 7, 14]:
    df[f"wti_lag_{lag}"] = df["wti_price"].shift(lag).bfill()
    df[f"brent_lag_{lag}"] = df["brent_price"].shift(lag).bfill()

# Rolling averages
df["rolling_14"] = df["wti_price"].rolling(14).mean().bfill()
df["rolling_30"] = df["wti_price"].rolling(30).mean().bfill()

# Concatenate TF-IDF PCA
df = pd.concat([df.reset_index(drop=True), tfidf_pca_df.reset_index(drop=True)], axis=1)

# ─── 4. DEFINE FEATURES & TARGET ─────────────────────────────────────────────
FEATURE_COLS = [
    "brent_price", "event_count", "total_impact", "max_impact_score",
    "avg_sentiment", "vader_sentiment", "impact_from_nlp",
    "lag_1", "lag_3", "lag_7", "rolling_7",
    "impact_type_enc", "event_type_enc", "region_enc",
    "day_of_week", "month", "quarter",
    "price_spread", "price_momentum", "price_volatility",
    "wti_lag_1", "wti_lag_3", "wti_lag_7", "wti_lag_14",
    "brent_lag_1", "brent_lag_3", "brent_lag_7", "brent_lag_14",
    "rolling_14", "rolling_30",
] + [f"tfidf_pca_{i}" for i in range(10)]

TARGET_COL = "wti_price"

# Target: next-day price (shift -1)
df["target_price"] = df["wti_price"].shift(-1)
df["target_trend"] = (df["target_price"] > df["wti_price"]).astype(int)
df.dropna(subset=["target_price"], inplace=True)

X = df[FEATURE_COLS].fillna(0).values
y = df["target_price"].values

# ─── 5. SCALE ────────────────────────────────────────────────────────────────
scaler_X = MinMaxScaler()
scaler_y = MinMaxScaler()

X_scaled = scaler_X.fit_transform(X)
y_scaled = scaler_y.fit_transform(y.reshape(-1, 1)).ravel()

# Train/test split (80/20 temporal)
split = int(len(X_scaled) * 0.8)
X_train, X_test = X_scaled[:split], X_scaled[split:]
y_train, y_test = y_scaled[:split], y_scaled[split:]
y_test_actual = y[split:]

print(f"📐 Train size: {len(X_train)}, Test size: {len(X_test)}")

# ─── 6. TRAIN MODEL ──────────────────────────────────────────────────────────
print("🧠 Training GradientBoosting model...")
model = GradientBoostingRegressor(
    n_estimators=300,
    learning_rate=0.05,
    max_depth=5,
    subsample=0.8,
    min_samples_split=5,
    random_state=42,
    verbose=0
)
model.fit(X_train, y_train)

# ─── 7. EVALUATE ─────────────────────────────────────────────────────────────
y_pred_scaled = model.predict(X_test)
y_pred = scaler_y.inverse_transform(y_pred_scaled.reshape(-1, 1)).ravel()

mae = mean_absolute_error(y_test_actual, y_pred)
rmse = np.sqrt(mean_squared_error(y_test_actual, y_pred))
r2 = r2_score(y_test_actual, y_pred)
mape = np.mean(np.abs((y_test_actual - y_pred) / (y_test_actual + 1e-8))) * 100

print(f"\n📈 Model Performance:")
print(f"   MAE:  ${mae:.2f}")
print(f"   RMSE: ${rmse:.2f}")
print(f"   R²:   {r2:.4f}")
print(f"   MAPE: {mape:.2f}%")
print(f"   Accuracy: {100-mape:.1f}%")

# ─── 7.5 PLOT GRAPHS ─────────────────────────────────────────────
import matplotlib.pyplot as plt

GRAPH_DIR = os.path.join(BASE_DIR, "..", "graphs")
os.makedirs(GRAPH_DIR, exist_ok=True)

# Graph 1: Actual vs Predicted
plt.figure(figsize=(10,5))
plt.plot(y_test_actual, label="Actual Price")
plt.plot(y_pred, label="Predicted Price")
plt.xlabel("Test Samples")
plt.ylabel("WTI Price ($)")
plt.title("Actual vs Predicted Oil Prices")
plt.legend()
plt.tight_layout()
plt.savefig(os.path.join(GRAPH_DIR, "actual_vs_predicted.png"), dpi=300)
plt.show()

# Graph 2: Error Distribution
errors = y_test_actual - y_pred

plt.figure(figsize=(8,5))
plt.hist(errors, bins=30)
plt.xlabel("Prediction Error")
plt.ylabel("Frequency")
plt.title("Error Distribution")
plt.tight_layout()
plt.savefig(os.path.join(GRAPH_DIR, "error_distribution.png"), dpi=300)
plt.show()

# Graph 3: Feature Importance
importances = model.feature_importances_

importance_df = pd.DataFrame({
    "Feature": FEATURE_COLS,
    "Importance": importances
}).sort_values(by="Importance", ascending=False).head(10)

plt.figure(figsize=(10,6))
plt.barh(importance_df["Feature"], importance_df["Importance"])
plt.xlabel("Importance")
plt.title("Top 10 Feature Importance")
plt.gca().invert_yaxis()
plt.tight_layout()
plt.savefig(os.path.join(GRAPH_DIR, "feature_importance.png"), dpi=300)
plt.show()

# ─── 8. SAVE ─────────────────────────────────────────────────────────────────
print("\n💾 Saving models & artifacts...")
joblib.dump(model, os.path.join(MODEL_DIR, "price_model.pkl"))
joblib.dump(scaler_X, os.path.join(MODEL_DIR, "scaler_X.pkl"))
joblib.dump(scaler_y, os.path.join(MODEL_DIR, "scaler_y.pkl"))
joblib.dump(tfidf, os.path.join(MODEL_DIR, "tfidf_vectorizer.pkl"))
joblib.dump(pca, os.path.join(MODEL_DIR, "tfidf_pca.pkl"))
joblib.dump(le_impact, os.path.join(MODEL_DIR, "le_impact.pkl"))
joblib.dump(le_event, os.path.join(MODEL_DIR, "le_event.pkl"))
joblib.dump(le_region, os.path.join(MODEL_DIR, "le_region.pkl"))

# Save feature column list
with open(os.path.join(MODEL_DIR, "feature_cols.json"), "w") as f:
    json.dump(FEATURE_COLS, f)

# Save model metadata
meta = {
    "mae": round(mae, 4),
    "rmse": round(rmse, 4),
    "r2": round(r2, 4),
    "mape": round(mape, 4),
    "accuracy": round(100 - mape, 1),
    "train_size": len(X_train),
    "test_size": len(X_test),
    "features": len(FEATURE_COLS),
    "model_type": "GradientBoostingRegressor",
    "trained_at": pd.Timestamp.now().isoformat()
}
with open(os.path.join(MODEL_DIR, "model_meta.json"), "w") as f:
    json.dump(meta, f, indent=2)

# Save test predictions for dashboard
test_df = df.iloc[split:].copy()
test_df["predicted_price"] = y_pred
test_df["prediction_error"] = (test_df["target_price"] - test_df["predicted_price"]).abs()
test_results = test_df[["date", "wti_price", "target_price", "predicted_price", "vader_sentiment", "rolling_7"]].copy()
test_results["date"] = test_results["date"].astype(str)
test_results.to_json(os.path.join(MODEL_DIR, "test_predictions.json"), orient="records", indent=2)

print("✅ All artifacts saved to models/")
print(f"\n🎯 Final Model Accuracy: {100-mape:.1f}% (MAPE-based)")
print("=" * 50)
print("Training complete! Backend server is ready to start.")
