"""
RAG Retriever — grounds every agent argument in real web sources.
Uses Tavily for live web search + ChromaDB as the local vector store.
"""
import os
import hashlib
from typing import List
from tavily import TavilyClient
from rag.embedder import embed_text
from rag.vectorstore import get_collection

tavily = TavilyClient(api_key=os.getenv("TAVILY_API_KEY"))


def retrieve_evidence(query: str, debate_id: str, n_results: int = 3) -> List[dict]:
    """
    1. Search Tavily for real web results
    2. Store them in ChromaDB under this debate_id
    3. Return top-k relevant chunks with source URLs
    """
    collection = get_collection(debate_id)

    # Check if we already have cached results for this query
    cached = _query_vectorstore(collection, query, n_results)
    if cached:
        return cached

    # Fresh web search
    try:
        results = tavily.search(
            query=query,
            search_depth="advanced",
            max_results=5,
            include_raw_content=False,
        )
        docs = results.get("results", [])
    except Exception as e:
        print(f"[RAG] Tavily search failed: {e}")
        return []

    # Store in vectorstore
    for doc in docs:
        content = doc.get("content", "").strip()
        url = doc.get("url", "")
        title = doc.get("title", "")
        if not content:
            continue

        doc_id = hashlib.md5(f"{url}{content[:100]}".encode()).hexdigest()
        embedding = embed_text(content)

        try:
            collection.add(
                ids=[doc_id],
                embeddings=[embedding],
                documents=[content],
                metadatas=[{"url": url, "title": title, "query": query}],
            )
        except Exception:
            pass  # duplicate, skip

    return _query_vectorstore(collection, query, n_results)


def _query_vectorstore(collection, query: str, n_results: int) -> List[dict]:
    try:
        count = collection.count()
        if count == 0:
            return []

        embedding = embed_text(query)
        results = collection.query(
            query_embeddings=[embedding],
            n_results=min(n_results, count),
            include=["documents", "metadatas"],
        )

        out = []
        docs = results.get("documents", [[]])[0]
        metas = results.get("metadatas", [[]])[0]

        for doc, meta in zip(docs, metas):
            out.append({
                "content": doc,
                "url": meta.get("url", ""),
                "title": meta.get("title", ""),
            })
        return out
    except Exception as e:
        print(f"[RAG] Vectorstore query failed: {e}")
        return []


def format_evidence_context(evidence: List[dict]) -> str:
    """Format retrieved evidence into a context block for agent prompts."""
    if not evidence:
        return ""

    lines = ["RETRIEVED EVIDENCE (ground your argument in these real sources):"]
    for i, ev in enumerate(evidence, 1):
        lines.append(f"\n[Source {i}] {ev['title']}")
        lines.append(f"URL: {ev['url']}")
        lines.append(f"Content: {ev['content'][:400]}...")

    lines.append("\nYou MUST cite at least one source URL in your evidence field.")
    return "\n".join(lines)
