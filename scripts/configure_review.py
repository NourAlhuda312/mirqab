"""Prepare reviewer access on the explicitly owned local demonstration database."""
import argparse,json,secrets
from pathlib import Path
import psycopg
from psycopg.conninfo import conninfo_to_dict
from shared.validation import ROOT

def main():
 p=argparse.ArgumentParser();p.add_argument('--runtime',type=Path,required=True);p.add_argument('--reviewer-name',required=True);a=p.parse_args()
 name=a.reviewer_name.strip()
 if not name or len(name)>200:raise ValueError('Reviewer name required')
 state=json.loads((a.runtime/'state.private.json').read_text(encoding='utf-8'))
 marker=json.loads((a.runtime/'owned-runtime.json').read_text(encoding='utf-8'))
 info=conninfo_to_dict(state['owner_dsn'])
 if state['purpose']!='mirqab-completion-demo' or marker['marker']!=state['marker'] or info['host']!='127.0.0.1' or info['dbname']!='mirqab_completion_demo':raise ValueError('Not the owned runtime')
 with psycopg.connect(state['owner_dsn']) as c:
  if str(c.execute('select system_identifier from pg_control_system()').fetchone()[0])!=state['system_identifier']:raise ValueError('Database identity changed')
  if not c.execute("select to_regclass('geofix.report_review')").fetchone()[0]:
   c.execute((ROOT/'database/migrations/005_report_review.sql').read_text(encoding='utf-8'))
 credential=a.runtime/'reviewer.private.json'
 if credential.exists():
  existing=json.loads(credential.read_text(encoding='utf-8'))
  if existing['reviewer_name']!=name or len(existing['token'])<32:raise ValueError('Existing reviewer configuration differs')
 else:
  credential.write_text(json.dumps({'reviewer_name':name,'token':secrets.token_urlsafe(48)},indent=2)+'\n',encoding='utf-8')
 print('Reviewer access configured. Private credential file:',credential)

if __name__=='__main__':main()
