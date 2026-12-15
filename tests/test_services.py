import pytest

from ai_engine.cache import key
from ai_engine.chat import authorize, render
from gis.services import rank
from rag.evidence import chunks
from shared.domain import DomainError


def test_missing_and_ties():
    rows = [
        {"evidence_id": i, "asset_id": i, "condition": v, "accessibility": None}
        for i, v in zip("cba", [None, 0, 0])
    ]
    items, excluded = rank(rows, {"condition": 1, "accessibility": 0})
    assert excluded == ["c"] and [r["asset_id"] for r in items] == ["a", "b"]
    with pytest.raises(DomainError):
        rank([], {"condition": 0.8})


def test_versions():
    context = {
        "arguments": {"weights": [1, 0]},
        "dataset": "1",
        "network": "1",
        "method": "2",
        "aoi": "a",
        "access": "x",
        "schema": "1",
        "prompt": "1",
        "model": "m",
        "embedding": "e",
        "corpus": "c",
    }
    assert key(context) == key(dict(reversed(context.items())))
    for k in context:
        assert key(context) != key({**context, k: None})


def test_grounding():
    assert render([], [], "ar")[0] == "insufficient_evidence"
    with pytest.raises(DomainError):
        authorize("execute_sql", {}, {}, {})
    assert list(chunks("a", "p1", "abc")) != list(chunks("a", "p2", "abc"))
    assert list(chunks("a", "p1", "abc")) == list(chunks("a", "p1", "abc"))


def test_retrieve_threshold(monkeypatch):
    from rag import evidence
    from shared.validation import validate

    monkeypatch.setattr(evidence, "config", lambda: ("m", "revision", 2))
    monkeypatch.setattr(evidence, "vector", lambda text: "[1,0]")
    monkeypatch.setenv("MIRQAB_MIN_SIMILARITY", "0.8")

    class Corpus:
        def execute(self, sql, params):
            assert params == ("[1,0]", "dataset", "corpus", "m", "revision", 2, 1)
            return self

        def fetchall(self):
            return [
                {
                    "chunk_id": "1",
                    "text_content": "Example",
                    "score": 0.85,
                    "source_id": "s",
                    "source_title": "title",
                    "source_url": None,
                    "publication_year": 2020,
                    "locator": "PDF p26",
                    "observation_period_raw": None,
                    "evidence_class": "historical_documented_unmatched",
                }
            ]

    args = {"corpus_version": "corpus", "top_k": 1, "question": "what"}
    status, data, citations, _warnings = evidence.retrieve(Corpus(), args, "dataset")
    validate("Citation", citations[0])
    assert (
        status == "completed"
        and data["passages"][0]["citation"]["locator"] == "PDF p26"
    )
    monkeypatch.setenv("MIRQAB_MIN_SIMILARITY", "0.9")
    assert evidence.retrieve(Corpus(), args, "dataset")[0] == "insufficient_evidence"


def test_provider_missing(monkeypatch):
    import asyncio

    from ai_engine.chat import generate

    monkeypatch.delenv("GROQ_API_KEY", raising=False)
    with pytest.raises(DomainError) as exc:
        asyncio.run(generate({}, {}, ""))
    assert exc.value.code == "PROVIDER_UNAVAILABLE"


def test_migrations_parse():
    from pathlib import Path

    from pglast import parse_sql

    for file in Path("database/migrations").glob("*.sql"):
        parse_sql(file.read_text())
