"""Acquire a reproducible map snapshot; this does not approve access or conditions."""
import argparse
from datetime import datetime, UTC
import hashlib
import json
from pathlib import Path
from urllib.request import Request, urlopen

URL='https://api.openstreetmap.org/api/0.6/map.json?bbox=35.210,32.210,35.258,32.240'


def fetch(directory):
    directory.mkdir(parents=True,exist_ok=True)
    target=directory/'map.json'
    if target.exists():
        raise ValueError('Choose a new snapshot directory; existing data is preserved')
    request=Request(URL,headers={'User-Agent':'Mirqab-GIS-course/0.1 (local educational snapshot)'})
    with urlopen(request,timeout=60) as response:
        body=response.read(32*1024*1024+1)
    if len(body)>32*1024*1024:
        raise ValueError('Snapshot exceeds the acquisition limit')
    data=json.loads(body)
    if not isinstance(data.get('elements'),list) or not data['elements']:
        raise ValueError('No OSM elements received')
    metadata={'url':URL,'retrieved_at':datetime.now(UTC).isoformat(),
              'sha256':hashlib.sha256(body).hexdigest(),'elements':len(data['elements']),
              'attribution':'© OpenStreetMap contributors',
              'license':'ODbL 1.0','license_url':'https://www.openstreetmap.org/copyright',
              'extent_role':'acquisition bounding box, not an approved study corridor',
              'field_verified':False}
    target.write_bytes(body)
    (directory/'map.url').write_text(URL+'\n',encoding='utf-8')
    (directory/'map.metadata.json').write_text(json.dumps(metadata,indent=2)+'\n',encoding='utf-8')
    return metadata


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--output-dir',type=Path,required=True)
    print(json.dumps(fetch(parser.parse_args().output_dir),indent=2))
