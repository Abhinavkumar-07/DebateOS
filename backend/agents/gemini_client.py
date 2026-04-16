"""
Shared Gemini client — imported by all agents.
Uses the new google-genai SDK (replaces deprecated google-generativeai).
"""
import os
from google import genai
from google.genai import types

# Flash = fast and cheap — good for prosecutor/defender/fallacy (runs per round)
# Pro   = smarter — good for judge/verdict (runs once per debate)
FLASH = "gemini-2.5-flash"
PRO   = "gemini-2.5-flash"


def _get_client() -> genai.Client:
    """Create a fresh Gemini client using the current env var."""
    return genai.Client(api_key=os.getenv("GEMINI_API_KEY"))


def chat(system_prompt: str, user_message: str, model: str = FLASH) -> str:
    """Single-turn chat with a system prompt. Returns the text response."""
    client = _get_client()
    response = client.models.generate_content(
        model=model,
        config=types.GenerateContentConfig(
            system_instruction=system_prompt,
            temperature=0.7,
            max_output_tokens=800,
        ),
        contents=user_message,
    )
    return response.text.strip()
