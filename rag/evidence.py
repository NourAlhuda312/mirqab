"""Reviewed pages only. A fixed model revision is required for each corpus."""

import hashlib
import json
import math
import os
import re
import zipfile
from functools import lru_cache
from xml.etree import ElementTree

from shared.domain import DomainError, citation, source_fields


def pages(path):
    if path.suffix.lower() == ".pdf":
        from pypdf import PdfReader

        for i, page in enumerate(PdfReader(path).pages, 1):
            yield f"PDF p{i}", page.extract_text()
    elif path.suffix.lower() == ".pptx":
        with zipfile.ZipFile(path) as z:
            slides = {
                int(m[1]): name
                for name in z.namelist()
                if (m := re.fullmatch(r"ppt/slides/slide(\d+)\.xml", name))
            }
            for n, name in sorted(slides.items()):
                yield (
                    f"slide {n}",
                    " ".join(
                        t.text or ""
                        for t in ElementTree.fromstring(z.read(name)).iter("{*}t")
                    ),
                )
    else:
        raise ValueError("PDF or PPTX required")


def chunks(source, locator, text):
    clean = " ".join(text.split())
    for offset in range(0, len(clean), 1200):
        part = clean[offset : offset + 1200]
        identity = json.dumps([source, locator, offset, part], ensure_ascii=False)
        yield hashlib.sha256(identity.encode()).hexdigest(), part


def config():
    model, rev, dim = [
        os.getenv("EMBEDDING_" + key, "") for key in ("MODEL", "REVISION", "DIMENSIONS")
    ]
    if (
        not model
        or not re.fullmatch("[0-9a-f]{40}", rev)
        or not dim.isdigit()
        or not 1 <= int(dim) <= 16000
    ):
        raise DomainError()
    return model, rev, int(dim)


@lru_cache(maxsize=1)
def encoder(model, revision):
    import torch
    from sentence_transformers import SentenceTransformer
    torch.set_num_threads(4)
    return SentenceTransformer(
        model, revision=revision, local_files_only=True, trust_remote_code=False
    )


def vector(text):
    model, rev, dim = config()
    values = encoder(model, rev).encode(text, normalize_embeddings=True).tolist()
    if len(values) != dim or not all(map(math.isfinite, values)) or not any(values):
        raise DomainError()
    return json.dumps(values)


def index_reviewed(c, dataset, corpus, source, locator, text, evidence_class):
    model, rev, dim = config()
    for key, part in chunks([dataset, corpus, source, model, rev], locator, text):
        c.execute(
            """insert into geofix.knowledge_chunk values
            (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s::vector)""",
            (
                key,
                source,
                dataset,
                corpus,
                locator,
                hashlib.sha256(part.encode()).hexdigest(),
                part,
                evidence_class,
                model,
                rev,
                dim,
                vector(part),
            ),
        )


def retrieve(c, a, dataset):
    if os.getenv('MIRQAB_RAG_MODE')=='lexical':
        return retrieve_lexical(c,a,dataset)
    model, rev, dim = config()
    try:
        threshold = float(os.environ["MIRQAB_MIN_SIMILARITY"])
    except (KeyError, ValueError):
        raise DomainError() from None
    if not 0 < threshold <= 1:
        raise DomainError()
    rows = c.execute(
        f"""select k.chunk_id,k.text_content,k.source_locator locator,k.evidence_class,
      {source_fields},1-(embedding <=> %s::vector) score from geofix.knowledge_chunk k
      join geofix.source_document s using(source_id)
      where dataset_id=%s and corpus_version=%s and embedding_model=%s and embedding_revision=%s
      and embedding_dimensions=%s and embedding is not null and s.publication_year is not null
      and btrim(source_locator)<>'' and k.evidence_class like 'historical%%'
      order by score desc,k.chunk_id limit %s""",
        (
            vector(a["question"]),
            dataset,
            a["corpus_version"],
            model,
            rev,
            dim,
            a["top_k"],
        ),
    ).fetchall()
    passages = [
        {
            "chunk_id": r["chunk_id"],
            "text": r["text_content"],
            "citation": citation(r),
            "retrieval_score": r["score"],
        }
        for r in rows
        if r["score"] >= threshold
    ]
    return (
        ("completed" if passages else "insufficient_evidence"),
        {"passages": passages},
        [p["citation"] for p in passages],
        ["Historical evidence only"],
    )


def retrieve_lexical(c,a,dataset):
    # Explicit offline retrieval. This does not claim semantic/vector similarity.
    stop={'what','is','the','of','a','an','for','in','and','how','are','show','me',
          'ما','هي','هو','في','عن','من','على','كيف','شو','اعرض'}
    terms=[word for word in re.findall(r'[^\W_]+',a['question'].lower()) if word not in stop]
    query=' | '.join(terms)
    rows=c.execute(f"""select p.passage_id chunk_id,p.text_content,p.locator,p.evidence_class,
      {source_fields},ts_rank_cd(p.tokens,to_tsquery('simple',%s)) score
      from geofix.document_passage p join geofix.source_document s using(source_id)
      where p.dataset_id=%s and p.corpus_version=%s and p.tokens @@ to_tsquery('simple',%s)
      order by score desc,p.passage_id limit %s""",(query,dataset,a['corpus_version'],query,a['top_k'])).fetchall() if query else []
    passages=[{'chunk_id':r['chunk_id'],'text':r['text_content'],'citation':citation(r),
               'retrieval_score':min(1.0,max(0.0,float(r['score'])))} for r in rows]
    return ('completed' if passages else 'insufficient_evidence',{'passages':passages},
            [p['citation'] for p in passages],
            ['Historical evidence only','Offline full-text retrieval; semantic/vector retrieval is not active.'])
