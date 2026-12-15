"""Control only the marked local review cluster; never discovers normal DB DSNs."""
import argparse
import json
import os
from pathlib import Path
import re
import subprocess
import sys

ROOT=Path(__file__).resolve().parents[1]


def load(runtime):
    root=runtime.resolve()
    state=json.loads((root/'state.json').read_text(encoding='utf-8'))
    marker=json.loads((root/'owned-runtime.json').read_text(encoding='utf-8'))
    if Path(state['runtime']).resolve()!=root or state['purpose']!='mirqab-first-batch-review' or marker['purpose']!=state['purpose'] or state['marker']!=marker['id']:
        raise RuntimeError('Not the owned first-batch review runtime')
    data=(root/'pgdata').resolve()
    if not data.is_relative_to(root) or not (data/'PG_VERSION').is_file():
        raise RuntimeError('Unexpected PostgreSQL data path')
    binary=Path(state['pg_bin'])
    environment={**os.environ,'LC_ALL':'C'}
    info=subprocess.run([str(binary/'pg_controldata.exe'),str(data)],capture_output=True,text=True,check=True,env=environment)
    match=re.search(r'Database system identifier:\s*(\d+)',info.stdout)
    if not match or match[1]!=state['system_identifier']:
        raise RuntimeError('PostgreSQL directory is not the marked review cluster')
    return state,data,binary


def running(binary,data):
    result=subprocess.run([str(binary/'pg_ctl.exe'),'-D',str(data),'status'],capture_output=True)
    if result.returncode not in (0,3):
        raise RuntimeError('Unable to determine review-cluster status')
    return result.returncode==0


def start(state,data,binary):
    if not running(binary,data):
        subprocess.run([str(binary/'pg_ctl.exe'),'-D',str(data),'-l',str(data.parent/'postgres.log'),'-o',
            f"-h 127.0.0.1 -p {state['port']} -c max_connections=20 -c shared_buffers=32MB",'-w','start'],check=True)


def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('action',choices=['status','start-db','stop-db','serve'])
    parser.add_argument('--runtime',type=Path,required=True)
    parser.add_argument('--api-port',type=int,default=8035)
    parser.add_argument('--ui-origin',default='http://127.0.0.1:5195')
    args=parser.parse_args()
    state,data,binary=load(args.runtime)
    if args.action=='status':
        print(json.dumps({'running':running(binary,data),'port':state['port'],'data':str(data),'badri_commit':state['badri_commit']},indent=2));return
    if args.action=='stop-db':
        if running(binary,data):subprocess.run([str(binary/'pg_ctl.exe'),'-D',str(data),'-m','fast','-w','stop'],check=True)
        return
    start(state,data,binary)
    if args.action=='serve':
        if not 1024<=args.api_port<=65535 or not re.fullmatch(r'http://127\.0\.0\.1:\d{2,5}',args.ui_origin):
            raise ValueError('Use an unprivileged API port and explicit loopback UI origin')
        environment={**os.environ,'MIRQAB_FIRST_BATCH_STATE':str(args.runtime.resolve()/'state.private.json'),'API_ORIGIN':args.ui_origin}
        process=subprocess.Popen([sys.executable,'-m','uvicorn','tests.first_batch_support:catalog_app','--factory','--host','127.0.0.1','--port',str(args.api_port)],
            cwd=ROOT,env=environment,creationflags=subprocess.CREATE_NO_WINDOW if os.name=='nt' else 0)
        interrupted=False
        try:process.wait()
        except KeyboardInterrupt:interrupted=True
        finally:
            if process.poll() is None:
                process.terminate()
                try:process.wait(timeout=5)
                except subprocess.TimeoutExpired:process.kill();process.wait(timeout=5)
        if not interrupted and process.returncode:raise SystemExit(process.returncode)


if __name__=='__main__':main()
