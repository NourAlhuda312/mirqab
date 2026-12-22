"""Download a fixed safe-weight model and index only the private historical corpus."""
import argparse
import hashlib
import json
import os
from pathlib import Path

import psycopg

MODEL='sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2'
REVISION='e8f8c211226b894fcb81acc59f3b34ba3efd5f42'


def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--runtime',type=Path,required=True)
    args=parser.parse_args()
    path=args.runtime.resolve()/'state.private.json'
    state=json.loads(path.read_text(encoding='utf-8'))
    marker=json.loads((path.parent/'owned-runtime.json').read_text())
    if state['purpose']!='mirqab-completion-demo' or marker['marker']!=state['marker']:
        raise ValueError('Not an owned completion runtime')
    home=path.parent/'model-cache'
    os.environ['HF_HOME']=str(home)
    os.environ['HF_HUB_DISABLE_XET']='1'
    os.environ.update(EMBEDDING_MODEL=MODEL,EMBEDDING_REVISION=REVISION,EMBEDDING_DIMENSIONS='384')
    from huggingface_hub import snapshot_download
    snapshot_download(MODEL,revision=REVISION,token=False,cache_dir=home/'hub',
                      allow_patterns=['*.json','*.txt','*.safetensors','1_Pooling/*'])
    from rag.evidence import index_reviewed,vector
    corpus='historical-vector-'+state['archive_sha256'][:12]+'-'+REVISION[:8]
    with psycopg.connect(state['owner_dsn']) as c:
        if str(c.execute('select system_identifier from pg_control_system()').fetchone()[0])!=state['system_identifier']:
            raise ValueError('Cluster identity changed')
        if not c.execute("select 1 from pg_extension where extname='vector'").fetchone():
            raise ValueError('Enable pgvector before indexing')
        if c.execute('select 1 from geofix.knowledge_chunk where corpus_version=%s',(corpus,)).fetchone():
            raise ValueError('This corpus is already indexed; refusing duplicate ingestion')
        records=c.execute("select source_id,locator,text_content,evidence_class from geofix.document_passage where dataset_id='history' order by passage_id").fetchall()
        for source,locator,text,evidence in records:
            index_reviewed(c,'history',corpus,source,locator,text,evidence)
        count=c.execute('select count(*) from geofix.knowledge_chunk where corpus_version=%s',(corpus,)).fetchone()[0]
        # Record measured scores; this is a reproducibility check, not a calibrated benchmark.
        probes={}
        for question in ('PCI pavement condition','penguin antarctic ice ocean','حالة الرصف مؤشر PCI'):
            probes[question]=float(c.execute('select max(1-(embedding <=> %s::vector)) from geofix.knowledge_chunk where corpus_version=%s',
                                            (vector(question),corpus)).fetchone()[0])
    state.update(lexical_corpus_version=state.get('lexical_corpus_version',state['corpus_version']),
                 corpus_version=corpus,embedding_model=MODEL,embedding_revision=REVISION,
                 embedding_dimensions=384,hf_home=str(home),rag_mode='vector',
                 min_similarity=0.30,embedding_probes=probes,knowledge_chunks=count)
    path.write_text(json.dumps(state,indent=2),encoding='utf-8')
    (path.parent/'state.json').write_text(json.dumps({k:v for k,v in state.items() if not k.endswith('dsn')},indent=2),encoding='utf-8')
    print(json.dumps({'model':MODEL,'revision':REVISION,'dimensions':384,'chunks':count,
                      'probe_max_cosine':probes,'threshold':0.30,
                      'note':'Prototype threshold; no current-condition inference'},indent=2))


if __name__=='__main__':
    main()
