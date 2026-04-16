"""
Vector store — ChromaDB for per-debate document storage.
Each debate gets its own collection (isolated, auto-cleaned after 24h).
"""
import os
import chromadb
from chromadb.config import Settings

_client = None
_PERSIST_DIR = os.getenv("CHROMA_PERSIST_DIR", "./chroma_data")


def _get_client() -> chromadb.Client:
    global _client
    if _client is None:
        _client = chromadb.PersistentClient(
            path=_PERSIST_DIR,
            settings=Settings(anonymized_telemetry=False),
        )
    return _client


def get_collection(debate_id: str):
    """Get or create a ChromaDB collection for this debate."""
    client = _get_client()
    collection_name = f"debate_{debate_id.replace('-', '_')}"
    return client.get_or_create_collection(
        name=collection_name,
        metadata={"hnsw:space": "cosine"},
    )


def delete_collection(debate_id: str):
    """Clean up after a debate is done (optional, saves disk)."""
    try:
        client = _get_client()
        collection_name = f"debate_{debate_id.replace('-', '_')}"
        client.delete_collection(collection_name)
    except Exception:
        pass


def list_collections() -> list:
    return [c.name for c in _get_client().list_collections()]
