"""
Local development entry point.

Run:  python run.py
Or:   uvicorn api.main:app --reload --port 8000
"""
import os
import sys
from dotenv import load_dotenv

load_dotenv(override=True)

missing = [k for k in ["GEMINI_API_KEY", "TAVILY_API_KEY"] if not os.getenv(k)]
if missing:
    print(f"[ERROR] Missing required env vars: {', '.join(missing)}")
    print("Copy backend/.env.example to backend/.env and fill in your keys.")
    sys.exit(1)

if not os.getenv("SUPABASE_URL"):
    print("[WARN] SUPABASE_URL not set — auth and debate history will be disabled")

import uvicorn
if __name__ == "__main__":
    uvicorn.run(
        "api.main:app",
        host="0.0.0.0",
        port=8000,
        reload=True,
        log_level="info",
    )
