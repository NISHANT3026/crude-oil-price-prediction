# ⬡ PETROL AI — Oil Price Intelligence Platform

[Open the browser demo](https://nishant3026.github.io/crude-oil-price-prediction/) · The demo runs in your browser. Server features require the local setup below.

A full-stack ML + NLP web application for WTI & Brent crude oil price prediction.

## 🚀 Quick Start (VS Code)

### Option 1: Terminal (Recommended)
```bash
# Mac/Linux
bash start.sh

# Windows
start.bat
```

### Option 2: VS Code Task
Press `Ctrl+Shift+P` → **Tasks: Run Build Task** → **🚀 Launch Petrol AI (Full Stack)**

### Option 3: VS Code Keyboard Shortcut
Press `Ctrl+Shift+B` to run the default build task.

This will:
1. Install Python dependencies
2. Train the ML model (~60 seconds on first run)
3. Start FastAPI backend on `http://localhost:8000`
4. Start React frontend on `http://localhost:3000` ← **Opens automatically in browser**

---

## 📂 Project Structure

```
oilprice-app/
├── start.sh                    # Unix launch script
├── start.bat                   # Windows launch script
├── .vscode/
│   ├── tasks.json              # VS Code tasks (Ctrl+Shift+B)
│   ├── launch.json             # VS Code launcher
│   └── settings.json
│
├── backend/
│   ├── server.py               # FastAPI server (port 8000)
│   ├── requirements.txt        # Python dependencies
│   ├── dataset/
│   │   └── oil_dataset.csv     # Historical data (2022–2026)
│   ├── ml/
│   │   └── train_model.py      # ML training pipeline
│   └── models/                 # Generated after first run
│       ├── price_model.pkl     # Trained GBR model
│       ├── scaler_X.pkl        # Feature scaler
│       ├── scaler_y.pkl        # Target scaler
│       ├── tfidf_vectorizer.pkl
│       ├── tfidf_pca.pkl
│       ├── model_meta.json     # Accuracy metrics
│       └── test_predictions.json
│
└── frontend/
    ├── vite.config.js          # Vite + proxy config
    ├── package.json
    └── src/
        ├── App.jsx             # Router + sidebar
        ├── index.css           # Industrial dark theme
        └── pages/
            ├── Home.jsx        # Overview + metrics
            ├── Dashboard.jsx   # Price charts
            ├── Prediction.jsx  # Next-day forecast
            └── News.jsx        # Sentiment analysis
```

---

## 🧠 ML Pipeline

| Stage | Details |
|-------|---------|
| **Data** | 1,085 rows · 2022-01-03 → 2026-04-28 |
| **Features** | 39 features: price, lag, rolling, NLP, time |
| **NLP** | VADER Sentiment + TF-IDF (50 terms) + PCA-10 |
| **Model** | GradientBoostingRegressor (300 estimators) |
| **Accuracy** | 96.0% (MAPE-based) · R² = 0.92 |
| **Output** | Next-day WTI price + UP/DOWN trend |

---

## 🌐 API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/data` | Historical price dataset |
| GET | `/api/news` | Processed news + sentiment |
| GET | `/api/model-stats` | Model performance metrics |
| GET | `/api/predictions-history` | Test set actual vs predicted |
| GET | `/api/sentiment-trends` | 180-day sentiment data |
| POST | `/api/predict` | Predict next-day WTI price |
| GET | `/docs` | Interactive API docs |

---

## 📊 Frontend Pages

- **Home** — System overview, model metrics, architecture
- **Dashboard** — Price charts (WTI vs Brent, actual vs predicted, sentiment)
- **Prediction** — Interactive next-day price forecast with scenario presets
- **News & Sentiment** — NLP sentiment analysis on oil market news

---

## 🛠 Tech Stack

**Backend:** FastAPI · Uvicorn · scikit-learn · VADER · Pandas · NumPy  
**Frontend:** React · Vite · Chart.js · React Router · Axios  
**ML:** GradientBoostingRegressor · MinMaxScaler · TF-IDF · PCA  
**NLP:** VADER Sentiment · TF-IDF (50 features) · PCA-10 reduction  

---

## 🔧 Manual Setup

```bash
# Backend
cd backend
pip install -r requirements.txt
python3 ml/train_model.py   # Train model first
python3 -m uvicorn server:app --port 8000 --reload

# Frontend (separate terminal)
cd frontend
npm install
npm run dev
```

---

## ☁️ Deployment

**Frontend → Netlify/Vercel:**
```bash
cd frontend && npm run build
# Upload dist/ to Netlify or run: netlify deploy --prod --dir=dist
```

**Backend → Render/Railway:**
```bash
# Set build command: pip install -r requirements.txt && python ml/train_model.py
# Set start command: uvicorn server:app --host 0.0.0.0 --port $PORT
```
Update `vite.config.js` proxy target to your deployed backend URL.

---

## 📈 Model Performance

```
MAE:      $2.71   (Mean Absolute Error)
RMSE:     $3.68   (Root Mean Square Error)
R²:       0.9234  (Coefficient of Determination)
MAPE:     3.95%   (Mean Absolute Percentage Error)
Accuracy: 96.0%
```
