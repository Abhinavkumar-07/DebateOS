"""
Debate of the Day — automated daily cron job.

Runs every morning at 6 AM (set up via Railway cron or any scheduler).
1. Fetches top news headlines from GNews API (free tier: 100 req/day)
2. Uses Gemini to convert the headline into a debate-ready claim
3. Saves to Supabase `debate_of_day` table
4. The frontend reads from this table — always fresh, always real.

Run manually: python -m jobs.daily_debate
Schedule on Railway: set cron to "0 6 * * *" pointing to this file
"""
import os
import json
import asyncio
import httpx
from datetime import date
from dotenv import load_dotenv
from agents.gemini_client import chat, FLASH
from db.supabase_client import get_db

load_dotenv()

GNEWS_API_KEY = os.getenv("GNEWS_API_KEY", "")  # free at gnews.io
NEWS_CATEGORIES = ["technology", "business", "science", "politics", "education"]

CLAIM_GENERATOR_PROMPT = """You are converting a news headline into a structured debate claim.

Rules:
- The claim must be a single clear statement that can be argued FOR and AGAINST
- It must be controversial enough to generate genuine disagreement
- It must be specific enough to be debatable with evidence
- It must be interesting to a general audience

Respond ONLY with valid JSON:
{
  "claim": "The debate claim (one sentence, starts with a noun or proper noun)",
  "category": "tech|business|science|politics|education|society",
  "difficulty": "beginner|intermediate|advanced",
  "why_interesting": "One sentence explaining why this matters"
}"""


async def fetch_top_headlines() -> list[dict]:
    """Fetch today's top headlines from GNews API."""
    if not GNEWS_API_KEY:
        # Fallback: use hardcoded high-quality claims when no API key
        return _fallback_claims()

    headlines = []
    async with httpx.AsyncClient() as client:
        for category in NEWS_CATEGORIES[:3]:  # limit API calls
            try:
                resp = await client.get(
                    "https://gnews.io/api/v4/top-headlines",
                    params={
                        "category": category,
                        "lang": "en",
                        "country": "in",  # India-focused
                        "max": 3,
                        "apikey": GNEWS_API_KEY,
                    },
                    timeout=10,
                )
                data = resp.json()
                for article in data.get("articles", []):
                    headlines.append({
                        "title": article["title"],
                        "description": article.get("description", ""),
                        "category": category,
                    })
            except Exception as e:
                print(f"[DOTD] Failed to fetch {category} headlines: {e}")

    return headlines


def headline_to_claim(headline: dict) -> dict | None:
    """Use Gemini to convert a headline into a debate claim."""
    prompt = f"""Convert this news headline into a debate claim:

Headline: {headline['title']}
Context: {headline['description']}
Category: {headline['category']}"""

    try:
        raw = chat(CLAIM_GENERATOR_PROMPT, prompt, model=FLASH)
        # Strip markdown fences
        if "```" in raw:
            parts = raw.split("```")
            for part in parts:
                part = part.lstrip("json").strip()
                if part.startswith("{"):
                    raw = part
                    break
        start, end = raw.find("{"), raw.rfind("}") + 1
        if start != -1 and end > start:
            raw = raw[start:end]
        data = json.loads(raw)
        return {
            "claim": data["claim"],
            "category": data.get("category", headline["category"]),
            "difficulty": data.get("difficulty", "intermediate"),
            "why_interesting": data.get("why_interesting", ""),
            "source_headline": headline["title"],
        }
    except Exception as e:
        print(f"[DOTD] Gemini claim generation failed: {e}")
        return None


def save_debate_of_day(claim_data: dict) -> bool:
    """Save today's debate claim to Supabase."""
    try:
        db = get_db()
        today = date.today().isoformat()

        # Check if today's claim already exists
        existing = db.table("debate_of_day").select("id").eq("date", today).execute()
        if existing.data:
            print(f"[DOTD] Claim for {today} already exists, skipping.")
            return True

        db.table("debate_of_day").insert({
            "date": today,
            "claim": claim_data["claim"],
            "category": claim_data["category"],
            "difficulty": claim_data["difficulty"],
            "why_interesting": claim_data["why_interesting"],
            "source_headline": claim_data.get("source_headline", ""),
            "pro_wins": 0,
            "def_wins": 0,
            "draws": 0,
            "total_debates": 0,
        }).execute()

        print(f"[DOTD] Saved claim for {today}: {claim_data['claim']}")
        return True
    except Exception as e:
        print(f"[DOTD] Failed to save claim: {e}")
        return False


def _fallback_claims() -> list[dict]:
    """High-quality fallback claims when no news API key is set."""
    import random
    claims = [
        {"title": "AI companies should be regulated like pharmaceutical companies", "description": "", "category": "technology"},
        {"title": "India should make coding mandatory in all schools from Class 6", "description": "", "category": "education"},
        {"title": "Social media platforms should be held liable for misinformation", "description": "", "category": "politics"},
        {"title": "Electric vehicles will make India energy independent by 2035", "description": "", "category": "business"},
        {"title": "Remote work permanently reduces employee productivity", "description": "", "category": "business"},
        {"title": "Cryptocurrency should be legalised and regulated in India", "description": "", "category": "business"},
        {"title": "AI-generated content should require mandatory disclosure labels", "description": "", "category": "technology"},
        {"title": "Private schools should be banned to ensure equal education", "description": "", "category": "education"},
        {"title": "Four-day work week improves productivity more than it reduces it", "description": "", "category": "business"},
        {"title": "Space exploration funding should be redirected to climate change", "description": "", "category": "science"},
    ]
    return [random.choice(claims)]


async def run():
    """Main entry point for the cron job."""
    print(f"[DOTD] Running Debate of the Day job for {date.today()}")

    headlines = await fetch_top_headlines()
    if not headlines:
        print("[DOTD] No headlines found, using fallback")
        headlines = _fallback_claims()

    # Try headlines until one converts successfully
    for headline in headlines[:5]:
        claim_data = headline_to_claim(headline)
        if claim_data and len(claim_data["claim"]) > 20:
            success = save_debate_of_day(claim_data)
            if success:
                print(f"[DOTD] Done! Today's claim: {claim_data['claim']}")
                return

    print("[DOTD] All headline conversions failed")


if __name__ == "__main__":
    asyncio.run(run())
