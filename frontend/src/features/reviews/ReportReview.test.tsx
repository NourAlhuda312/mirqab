import {render,screen,waitFor} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {expect,it,vi} from 'vitest';
import {ReportReview} from './ReportReview';
import {LocaleProvider} from '../../i18n';
import {createApiClient} from '../../api/client';
import {requestId,reply,errorReply} from '../../test/fixtures';
import type {ApiSchemas} from '../../api/client';
vi.mock('../reporting/ReportMap',()=>({default:()=> <div>TEST_MAP</div>}));
const report:ApiSchemas['ReviewRecord']={observation_id:'TEST_REVIEW',category:'Pothole',source_id:'FIELD-NOTES',source_locator:'TEST_ONLY',street:'TEST_STREET',latitude:.5,longitude:.5,description:'TEST_DESCRIPTION',landmark:null,submitted_at:'2026-12-16T00:00:00Z',state:'pending_review',review:null};
function view(fail=false){
 localStorage.setItem('mirqab.language','en');const onReviewed=vi.fn();let saved=false;
 const fetchImpl=vi.fn<typeof fetch>().mockImplementation(async(url,init)=>{
  if(String(url).endsWith('/list'))return reply({request_id:requestId,reviewer_name:'TEST_REVIEWER',reports:saved?[]:[report],has_more:false});
  if(String(url).endsWith('/detail'))return reply({request_id:requestId,reviewer_name:'TEST_REVIEWER',report,duplicate_candidates:[],bounds:[[0,0],[1,1]]});
  if(fail)return errorReply('AUTH_REQUIRED',401);
  saved=true;const body=JSON.parse(String(init?.body));const {observation_id,...review}=body;
  return reply({request_id:requestId,reviewer_name:'TEST_REVIEWER',report:{...report,state:review.decision,review:{...review,reviewer_name:'TEST_REVIEWER',decided_at:'2026-12-16T12:00:00Z'}}});
 });
 render(<LocaleProvider><ReportReview active onReviewed={onReviewed} client={createApiClient({fetchImpl})}/></LocaleProvider>);
 return {onReviewed,fetchImpl};
}
async function open(){
 await userEvent.type(screen.getByLabelText('Local reviewer access key'),'TEST_ONLY_KEY_000000000000000000000');
 await userEvent.click(screen.getByRole('button',{name:'Open review workspace'}));
 await userEvent.click(await screen.findByRole('button',{name:/Pothole.*TEST_STREET/}));
 await screen.findByLabelText('Decision reason');
}
it('blocks approval without checks/evidence/factors, sends authenticated decision only after completion',async()=>{
 const {fetchImpl,onReviewed}=view();await open();
 const save=screen.getByRole('button',{name:'Save review decision'}) as HTMLButtonElement;
 expect(save.disabled).toBe(true);await userEvent.type(screen.getByLabelText('Decision reason'),'TEST_REASON');expect(save.disabled).toBe(true);
 await userEvent.click(screen.getByLabelText('I checked the location and street context'));
 await userEvent.type(screen.getByLabelText('Evidence reviewed and reference'),'TEST_EVIDENCE_REFERENCE');
 await userEvent.click(screen.getByLabelText('I checked the available evidence'));await userEvent.click(screen.getByLabelText('I checked possible duplicates'));
 for(const label of ['Condition need','Exposure','Access impact'])await userEvent.type(screen.getByLabelText(label),'0.5');
 expect(save.disabled).toBe(false);await userEvent.click(save);await waitFor(()=>expect(onReviewed).toHaveBeenCalledOnce());
 const call=fetchImpl.mock.calls.find(([url])=>String(url).endsWith('/decide'))!;const body=JSON.parse(String(call[1]?.body));
 expect(body).toMatchObject({decision:'approved',condition:.5,exposure:.5,accessibility:.5});expect(body.reviewer_name).toBeUndefined();
 expect((call[1]?.headers as Record<string,string>).Authorization).toContain('Bearer TEST_ONLY_KEY');
});
it('allows reasoned rejection without fabricating unknown factors and never announces success on failure',async()=>{
 const {fetchImpl,onReviewed}=view(true);await open();
 await userEvent.click(screen.getByRole('button',{name:'Reject report'}));await userEvent.type(screen.getByLabelText('Decision reason'),'TEST_INSUFFICIENT_EVIDENCE');
 await userEvent.click(screen.getByRole('button',{name:'Save review decision'}));
 await screen.findByText('Reviewer access key is missing or incorrect.');expect(onReviewed).not.toHaveBeenCalled();
 const body=JSON.parse(String(fetchImpl.mock.calls.find(([url])=>String(url).endsWith('/decide'))?.[1]?.body));expect(body.condition).toBeNull();
 expect(screen.queryByText('Review decision saved. The map and assistant now use the recorded status.')).toBeNull();
});
