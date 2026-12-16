"""Run the composed project against an explicitly selected private demo state."""
import argparse
import json
import os
from pathlib import Path

import psycopg
from psycopg.conninfo import conninfo_to_dict
import uvicorn



def configure_reviewer_environment(runtime):
    token=os.getenv('MIRQAB_REVIEW_TOKEN','').strip()
    name=os.getenv('MIRQAB_REVIEWER_NAME','').strip()
    if bool(token)!=bool(name):
        raise ValueError('Configure reviewer token and name together')
    review_file=runtime/'reviewer.private.json'
    if not token and review_file.exists():
        review=json.loads(review_file.read_text(encoding='utf-8'))
        if len(review['token'])<32 or not review['reviewer_name'].strip():
            raise ValueError('Invalid local reviewer configuration')
        os.environ.update(MIRQAB_REVIEW_TOKEN=review['token'],MIRQAB_REVIEWER_NAME=review['reviewer_name'])


def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--runtime',type=Path,required=True)
    parser.add_argument('--port',type=int,default=8036)
    parser.add_argument('--ui-origin',default='http://127.0.0.1:5196')
    parser.add_argument('--chat-mode',choices=['local_tools','groq'],default='local_tools')
    parser.add_argument('--env-file',type=Path)
    options=parser.parse_args()
    if options.env_file:
        from dotenv import load_dotenv
        load_dotenv(options.env_file,override=False)
    if options.chat_mode=='groq' and not (os.getenv('GROQ_API_KEY') and os.getenv('GROQ_MODEL')):
        raise ValueError('Set GROQ_API_KEY and GROQ_MODEL server-side before selecting Groq mode')
    state=json.loads((options.runtime/'state.private.json').read_text(encoding='utf-8'))
    marker=json.loads((options.runtime/'owned-runtime.json').read_text(encoding='utf-8'))
    info=conninfo_to_dict(state['app_dsn'])
    if state['purpose']!='mirqab-completion-demo' or marker['marker']!=state['marker'] or info['host']!='127.0.0.1' or info['dbname']!='mirqab_completion_demo':
        raise ValueError('Not the explicit private completion runtime')
    if state.get('pg_bin'):
        import subprocess
        import re
        binary=Path(state['pg_bin']);data=Path(state['pgdata']).resolve()
        if not data.is_relative_to(options.runtime.resolve()):
            raise ValueError('Private PostgreSQL data must stay inside its runtime')
        control=subprocess.run([str(binary/'pg_controldata.exe'),str(data)],capture_output=True,text=True,
                               check=True,env={**os.environ,'LC_ALL':'C'})
        identifier=re.search(r'Database system identifier:\s*(\d+)',control.stdout)
        if not identifier or identifier[1]!=state['system_identifier']:
            raise ValueError('PostgreSQL directory identity changed')
        result=subprocess.run([str(binary/'pg_ctl.exe'),'-D',str(data),'status'],capture_output=True)
        if result.returncode==3:
            subprocess.run([str(binary/'pg_ctl.exe'),'-D',str(data),'-l',str(options.runtime/'private-postgres.log'),
                            '-o',f"-h 127.0.0.1 -p {state['port']}",'-w','start'],check=True,
                           creationflags=subprocess.CREATE_NO_WINDOW)
        elif result.returncode!=0:
            raise RuntimeError('Unable to inspect private database status')
    with psycopg.connect(state['owner_dsn']) as c:
        if str(c.execute('select system_identifier from pg_control_system()').fetchone()[0])!=state['system_identifier']:
            raise ValueError('Database server identity changed')
    settings={'MIRQAB_DSN':state['app_dsn'],'MIRQAB_ACCESS_SCOPE':'local-course-demo',
              'API_ORIGIN':options.ui_origin,'MIRQAB_CHAT_MODE':options.chat_mode,'MIRQAB_RAG_MODE':state['rag_mode'],
              'MIRQAB_CORPUS':state['corpus_version'],'MIRQAB_CORPUS_DATASET':state['corpus_dataset'],
              'MIRQAB_NETWORK':state['network_version']}
    configure_reviewer_environment(options.runtime)
    os.environ.update(settings)
    if state.get('embedding_model'):
        os.environ.update(EMBEDDING_MODEL=state['embedding_model'],EMBEDDING_REVISION=state['embedding_revision'],
                          EMBEDDING_DIMENSIONS=str(state['embedding_dimensions']),HF_HOME=state['hf_home'],
                          MIRQAB_MIN_SIMILARITY=str(state['min_similarity']))
    uvicorn.run('backend.app.runtime:create_runtime_app',factory=True,host='127.0.0.1',port=options.port)


if __name__=='__main__':
    main()
