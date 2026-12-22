"""Explicit optional live planner smoke check. Never prints keys or provider errors."""
import argparse,asyncio,os
from pathlib import Path
from ai_engine.narrative import explain
from shared.domain import collection

def main():
    parser=argparse.ArgumentParser();parser.add_argument('--env-file',type=Path,default=Path('.env'));parser.add_argument('--live',action='store_true');a=parser.parse_args()
    from dotenv import load_dotenv
    load_dotenv(a.env_file,override=False)
    if not os.getenv('GROQ_API_KEY') or not os.getenv('GROQ_MODEL'):
        print('NOT READY: set GROQ_API_KEY and GROQ_MODEL in the server environment.');return 1
    if not a.live:
        print('Credentials configured; no network request performed. Use --live for a small synthetic check.');return 0
    os.environ['MIRQAB_CHAT_MODE']='groq'
    row=dict(id='SYNTHETIC_SMOKE',asset_id='SYNTHETIC_SMOKE',category='Pothole',street=None,evidence_class='synthetic_test_only',condition=.5,exposure=.5,accessibility=.5,evidence_id='SYNTHETIC_SMOKE')
    args=dict(question='Explain priority',language='en',map_context={'report_id':'SYNTHETIC_SMOKE'})
    base=('completed',{'answer':'','features':collection(),'unlocated_record_ids':[],'tool_trace':[]},[],[])
    result=asyncio.run(explain([row],args,base))
    if result[1]['answer_mode']!='groq':
        print('LIVE CHECK FAILED: inspect key, model access, quota and network locally; no provider error body was printed.');return 1
    print('PASS: Groq returned a validated plan; score and simulation status were rendered locally.');return 0

if __name__=='__main__':raise SystemExit(main())
