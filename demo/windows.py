"""Windows x64 bootstrap. All mutable files are confined to this checkout."""
from pathlib import Path
import hashlib
import json
import os
import shutil
import subprocess
import sys
import zipfile

ROOT = Path(__file__).resolve().parents[1]
STATE = ROOT/'.mirqab'
SOURCES = json.loads((ROOT/'demo/downloads.json').read_text('utf-8'))
PG = STATE/'postgres'
PY = Path(sys.executable)
WEB = STATE/'web'


def digest(path):
    with path.open('rb') as f:
        return hashlib.file_digest(f,'sha256').hexdigest()


def download(key):
    entry = SOURCES[key]
    target = STATE/'downloads'/('pip.whl' if key=='pip' else key+'.zip')
    if target.exists() and digest(target)==entry['sha256']:
        return target
    partial = target.with_suffix('.part')
    print('Downloading',key,flush=True)
    subprocess.run(['curl.exe','--proto','=https','--proto-redir','=https','-fSL',
                    '--retry','3',entry['url'],'-o',partial],check=True)
    if digest(partial)!=entry['sha256']:
        raise ValueError('Download differs from the pinned release: '+key)
    partial.replace(target)
    return target


def install_archive(key, dest, allowed=None):
    with zipfile.ZipFile(download(key)) as z:
        for item in z.infolist():
            parts = Path(item.filename).parts[1:]
            if not parts or item.is_dir() or (allowed and parts[0] not in allowed):
                continue
            # OSGeo's alternate curl requires DLLs absent from the Windows archive.
            # Keep the libcurl delivered with this PostgreSQL distribution.
            if key=='spatial' and parts==('bin','libcurl.dll'):
                continue
            path = dest.joinpath(*parts)
            if not path.resolve().is_relative_to(dest.resolve()):
                raise ValueError('Unexpected archive path')
            path.parent.mkdir(exist_ok=True,parents=True)
            with z.open(item) as src, path.open('wb') as out:
                shutil.copyfileobj(src,out)


def changed(name, value, action):
    stamp=STATE/(name+'.version')
    if not stamp.exists() or stamp.read_text('utf8')!=value:
        print('Preparing',name,flush=True)
        action()
        stamp.write_text(value,encoding='utf8')


def dependencies():
    def python_packages():
        download('pip')
        subprocess.run([PY,'-B','-m','pip','install','--disable-pip-version-check',
                        '--only-binary=:all:','--no-compile','--upgrade',
                        '--target',STATE/'packages','-r',ROOT/'requirements.txt'],check=True)
    changed('backend',digest(ROOT/'requirements.txt'),python_packages)
    # The embedded distribution does not process target-directory .pth files.
    # MCP subprocesses also need PyWin32's DLL and module search paths.
    hook = STATE/'python/sitecustomize.py'
    if not hook.exists():
        hook.write_text("from pathlib import Path\nimport site\nsite.addsitedir(str(Path(__file__).resolve().parents[1]/'packages'))\n",encoding='utf8')
    import importlib
    importlib.invalidate_caches()
    import site
    if not any(Path(entry)==STATE/'packages/win32' for entry in sys.path):
        site.addsitedir(str(STATE/'packages'))
    def postgres():
        for name in ['postgres','spatial']:
            install_archive(name,PG,{'bin','lib','share'})
    changed('database','2-'+SOURCES['postgres']['sha256']+SOURCES['spatial']['sha256'],postgres)
    frontend=ROOT/'frontend'
    src=hashlib.sha256()
    for folder in ['src','public']:
        for f in sorted((frontend/folder).rglob('*')):
            if f.is_file():
                src.update(f.relative_to(frontend).as_posix().encode())
                src.update(f.read_bytes())
    for f in ['package.json','package-lock.json','index.html','vite.config.ts','tsconfig.json']:
        src.update((frontend/f).read_bytes())
    def website():
        node=STATE/'node'
        changed('node',SOURCES['node']['sha256'],lambda:install_archive('node',node))
        env=dict(os.environ,PATH=str(node)+os.pathsep+os.environ['PATH'],
                 VITE_API_BASE_URL='same-origin',npm_config_cache=str(STATE/'npm-cache'))
        # Run npm inside an isolated copy so a developer's node_modules is untouched.
        WEB.mkdir(exist_ok=True)
        for f in ['package.json','package-lock.json','index.html','tsconfig.json','vite.config.ts']:
            shutil.copyfile(frontend/f,WEB/f)
        for folder in ['src','public']:
            shutil.copytree(frontend/folder,WEB/folder,dirs_exist_ok=True)
        subprocess.run([node/'node.exe',node/'node_modules/npm/bin/npm-cli.js','ci',
                        '--no-audit','--no-fund'],cwd=WEB,env=env,check=True)
        subprocess.run([node/'node.exe','node_modules/vite/bin/vite.js','build'],cwd=WEB,env=env,check=True)
    changed('frontend',src.hexdigest(),website)


def main():
    os.chdir(ROOT)
    os.environ['PIP_CACHE_DIR']=str(STATE/'pip-cache')
    first_run=not (STATE/'backend.version').exists()
    dependencies()
    if first_run and os.environ.get('MIRQAB_INSTALL_ONLY')!='1':
        # Start a fresh interpreter with the new packages and PyWin32 .pth loaded.
        raise SystemExit(subprocess.call([PY,'-B','-X','utf8','-m','demo.windows']))
    if os.environ.get('MIRQAB_INSTALL_ONLY')=='1':
        return
    from demo.local import launch
    launch(STATE,PG,WEB/'dist')


if __name__=='__main__':
    main()
