"""Own a private Windows PostgreSQL cluster. Never connect to a development cluster."""
from pathlib import Path
import os
import socket
import subprocess
import threading
import time
import urllib.request
import webbrowser
import psycopg
from demo.seed import secret, connection, prepare
from demo.server import serve


def free(port):
    with socket.socket() as sock:
        sock.bind(('127.0.0.1',port))
        return sock.getsockname()[1]


def launch(state,pg,dist):
    address='127.0.0.1'
    try:
        port=free(int(os.environ.get('MIRQAB_PORT','5197')))
    except OSError as error:
        if 'MIRQAB_PORT' in os.environ or error.errno not in (10048,98):
            raise
        port=free(5207)
        print('Port 5197 is in use. Opening the independent copy on 5207.',flush=True)
    dbdir=state/'db'
    keys=state/'keys'
    pg_env=dict(os.environ)
    pg_env['PROJ_LIB']=pg_env['PROJ_DATA']=str(pg/'share/contrib/postgis-3.7/proj')
    pg_env['PATH']=str(pg/'bin')+os.pathsep+os.environ['PATH']

    def tool(exe,*args,check=True):
        return subprocess.run([pg/'bin'/(exe+'.exe'),*args],cwd=pg/'bin',env=pg_env,
                              check=check,creationflags=subprocess.CREATE_NO_WINDOW).returncode

    pwd=secret(state,'owner.txt')
    if not (dbdir/'PG_VERSION').exists():
        print('Creating a private database inside .mirqab ...',flush=True)
        tool('initdb','-D',dbdir,'--locale=C','--encoding=UTF8','--auth=scram-sha-256',
             '-U','postgres','--pwfile',state/'owner.txt')
    dbport=free(0)
    running=tool('pg_ctl','-D',dbdir,'status',check=False)==0
    if running:
        dbport=int((dbdir/'postmaster.pid').read_text().splitlines()[3])
    else:
        tool('pg_ctl','-D',dbdir,'-l',state/'postgres.log','-o',
             f'-h {address} -p {dbport} -c shared_buffers=48MB -c max_connections=30','-w','start')
    try:
        with psycopg.connect(host=address,port=dbport,user='postgres',password=pwd,
                             dbname='postgres',autocommit=True) as admin:
            if not Path(admin.execute('show data_directory').fetchone()[0]).samefile(dbdir):
                raise RuntimeError('Unexpected database directory')
            if not admin.execute("select 1 from pg_database where datname='mirqab_demo'").fetchone():
                admin.execute("create database mirqab_demo")
        prepare(connection(address,dbport,'postgres',pwd), keys)
        (state/'web-port.txt').write_text(str(port),encoding='ascii')
        url=f'http://{address}:{port}/'
        print('Open '+url+'  |  Ctrl+C stops the demo.',flush=True)
        print('Municipal review: run Copy-Reviewer-Key.cmd then paste in the login box.',flush=True)
        def start_browser():
            for _ in range(45):
                try:
                    with urllib.request.urlopen(url+'readyz',timeout=2) as response:
                        if response.status==200:
                            webbrowser.open(url)
                            return
                except OSError:
                    time.sleep(1)
        if not os.environ.get('MIRQAB_HEADLESS'):
            threading.Thread(target=start_browser,daemon=True).start()
        serve(keys,dist,address,dbport,address,port)
    finally:
        if not running:
            tool('pg_ctl','-D',dbdir,'-m','fast','-w','stop',check=False)
