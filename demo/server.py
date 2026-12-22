"""Single-origin UI and API. Runtime connections only use the restricted app role."""
import hashlib
import os
from pathlib import Path
import uvicorn
from fastapi.staticfiles import StaticFiles
from demo.seed import connection, INDEX, ROOT
from fastapi.responses import FileResponse


def serve(keys, dist, host, db_port, bind, port):
    history=INDEX['history_version']
    version=hashlib.sha256((INDEX['osm']['sha256']+':simulation-v1-seed-41').encode()).hexdigest()
    os.environ.update(
        MIRQAB_DSN=connection(host,db_port,'mirqab_local',(keys/'app.txt').read_text().strip()),
        MIRQAB_ACCESS_SCOPE='local-course-demo',MIRQAB_REVIEWER_NAME='Municipality · Demo',
        MIRQAB_REVIEW_TOKEN=(keys/'reviewer.txt').read_text().strip(),
        MIRQAB_CHAT_MODE='local_tools',MIRQAB_RAG_MODE='lexical',
        MIRQAB_NETWORK='simulation-network-'+version[:12],MIRQAB_CORPUS_DATASET=history,
        MIRQAB_CORPUS='historical-package-'+history[:16],API_ORIGIN=f'http://127.0.0.1:{port}')
    from backend.app.runtime import create_runtime_app
    app=create_runtime_app()
    @app.get('/demo/roads.geojson',include_in_schema=False)
    def offline_roads():
        return FileResponse(ROOT/'data/demo/roads.geojson.gz',media_type='application/geo+json',
                            headers={'Content-Encoding':'gzip'})

    app.mount('/',StaticFiles(directory=dist, html=True),name='web')
    uvicorn.run(app,host=bind,port=port,access_log=False)


if __name__=='__main__':
    serve(Path('/keys'), ROOT/'frontend/dist','db',5432,'0.0.0.0',5197)
