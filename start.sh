#!/bin/bash
# ═══════════════════════════════════════════════════════════════
#  PETROL AI — Oil Price Prediction Platform
#  Launch script: trains model → starts backend → starts frontend
# ═══════════════════════════════════════════════════════════════

set -e

ROOT="$(cd "$(dirname "$0")" && pwd)"
BACKEND="$ROOT/backend"
FRONTEND="$ROOT/frontend"
MODELS="$BACKEND/models"

echo ""
echo "╔══════════════════════════════════════════════╗"
echo "║        PETROL AI — OIL INTELLIGENCE          ║"
echo "║        Oil Price Prediction Platform         ║"
echo "╚══════════════════════════════════════════════╝"
echo ""

# ── Step 1: Python deps ──────────────────────────────────────
echo "▶ [1/4] Checking Python dependencies..."
pip install fastapi uvicorn scikit-learn pandas numpy vaderSentiment joblib python-multipart --break-system-packages -q 2>/dev/null || \
  pip install fastapi uvicorn scikit-learn pandas numpy vaderSentiment joblib python-multipart --user -q 2>/dev/null || true

# ── Step 2: Train model if not already trained ──────────────
if [ ! -f "$MODELS/price_model.pkl" ]; then
  echo "▶ [2/4] Training ML model (first run — takes ~60 seconds)..."
  cd "$BACKEND"
  python3 ml/train_model.py
  echo "   ✅ Model trained and saved."
else
  echo "▶ [2/4] ML model already trained. Skipping."
fi

# ── Step 3: Install frontend deps ────────────────────────────
echo "▶ [3/4] Checking frontend dependencies..."
if [ ! -d "$FRONTEND/node_modules" ]; then
  echo "   Installing npm packages (first run)..."
  cd "$FRONTEND"
  npm install -q
fi

# ── Step 4: Start servers ─────────────────────────────────────
echo "▶ [4/4] Starting servers..."
echo ""
echo "   📡 Backend  → http://localhost:8000"
echo "   🌐 Frontend → http://localhost:3000  ← Opens automatically"
echo "   📖 API Docs → http://localhost:8000/docs"
echo ""
echo "   Press Ctrl+C to stop all servers."
echo ""

# Kill any existing processes on those ports
fuser -k 8000/tcp 2>/dev/null || true
fuser -k 3000/tcp 2>/dev/null || true
sleep 1

# Start backend in background
cd "$BACKEND"
python3 -m uvicorn server:app --host 0.0.0.0 --port 8000 --reload &
BACKEND_PID=$!

# Wait for backend to be ready
echo "   ⏳ Waiting for backend..."
for i in {1..20}; do
  if curl -s http://localhost:8000/ > /dev/null 2>&1; then
    echo "   ✅ Backend is ready!"
    break
  fi
  sleep 1
done

# Start frontend (opens browser automatically via vite config)
cd "$FRONTEND"
npm run dev &
FRONTEND_PID=$!

echo ""
echo "╔══════════════════════════════════════════════╗"
echo "║  🚀 PETROL AI IS RUNNING                     ║"
echo "║  Open http://localhost:3000 in your browser  ║"
echo "╚══════════════════════════════════════════════╝"
echo ""

# Wait and handle Ctrl+C
trap 'echo ""; echo "Shutting down..."; kill $BACKEND_PID $FRONTEND_PID 2>/dev/null; exit 0' INT TERM

wait $FRONTEND_PID
