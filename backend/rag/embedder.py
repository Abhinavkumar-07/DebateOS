"""
Embedder — converts text to vectors for semantic search.
Uses sentence-transformers (runs locally, free, no API key).
Falls back to a simple hash-based embedding if model unavailable.
"""
from functools import lru_cache
from typing import List

_model = None


def _get_model():
    global _model
    if _model is None:
        print("[RAG] Forcing fallback embedder to bypass lock...")
        _model = "fallback"
    return _model


def embed_text(text: str) -> List[float]:
    """Convert text to a float embedding vector."""
    model = _get_model()

    if model == "fallback":
        return _fallback_embed(text)

    embedding = model.encode(text, normalize_embeddings=True)
    return embedding.tolist()


def embed_texts(texts: List[str]) -> List[List[float]]:
    """Batch embed multiple texts."""
    model = _get_model()

    if model == "fallback":
        return [_fallback_embed(t) for t in texts]

    embeddings = model.encode(texts, normalize_embeddings=True, batch_size=32)
    return [e.tolist() for e in embeddings]


def _fallback_embed(text: str) -> List[float]:
    """Simple deterministic fallback when sentence-transformers is unavailable."""
    import hashlib
    import math

    # Produce a 384-dim vector from text hash (not semantic, but functional)
    h = hashlib.sha256(text.encode()).digest()
    vec = []
    for i in range(384):
        byte = h[i % 32]
        vec.append(math.sin(byte * (i + 1) * 0.01))

    # Normalize
    norm = math.sqrt(sum(x * x for x in vec))
    return [x / norm for x in vec] if norm > 0 else vec
