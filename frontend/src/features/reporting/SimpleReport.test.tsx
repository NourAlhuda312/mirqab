import { render,screen,waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect,it,vi } from 'vitest';
import { SimpleReport } from './SimpleReport';
import { LocaleProvider } from '../../i18n';
import { createApiClient } from '../../api/client';
import { reply,errorReply,requestId } from '../../test/fixtures';
vi.mock('./ReportMap',()=>({default:({onPick}:{onPick?:(point:[number,number])=>void})=><button onClick={()=>onPick?.([0.5,0.5])}>Choose test location</button>}));
function view(fetchImpl:typeof fetch){
 localStorage.setItem('mirqab.language','en');const saved=vi.fn();
 render(<LocaleProvider><SimpleReport bounds={[[0,0],[1,1]]} dataset={{dataset_id:'field-notes',version:'TEST_ONLY_V1',state:'provisional',record_count:0,source_ids:['FIELD-NOTES']}} streets={['TEST_ONLY_STREET']} onSaved={saved} onCancel={vi.fn()} client={createApiClient({fetchImpl})}/></LocaleProvider>);return saved;
}
async function review(){
 await userEvent.click(await screen.findByRole('button',{name:'Choose test location'}));
 await userEvent.click(screen.getByRole('button',{name:'Continue'}));
 await userEvent.click(screen.getByRole('button',{name:'Pothole'}));
 await userEvent.type(screen.getByLabelText('Anything else? (optional)'),'TEST_ONLY_DESCRIPTION');
 await userEvent.click(screen.getByRole('button',{name:'Continue'}));
}
it('requires explicit location and category without showing research fields',async()=>{
 view(vi.fn());expect((screen.getByRole('button',{name:'Continue'}) as HTMLButtonElement).disabled).toBe(true);
 expect(screen.queryByLabelText('Source identifier')).toBeNull();expect(screen.queryByLabelText('Dataset')).toBeNull();
 await userEvent.click(await screen.findByRole('button',{name:'Choose test location'}));
 await userEvent.click(screen.getByRole('button',{name:'Continue'}));
 expect((screen.getByRole('button',{name:'Continue'}) as HTMLButtonElement).disabled).toBe(true);
});
it('emits a pending pin only after a matching backend receipt and keeps unknown dates unknown',async()=>{
 const fetchImpl=vi.fn<typeof fetch>().mockImplementation(async(_url,init)=>reply({request_id:requestId,observation_id:JSON.parse(String(init?.body)).observation_id,state:'pending_review'}));
 const saved=view(fetchImpl);await review();expect(saved).not.toHaveBeenCalled();
 await userEvent.click(screen.getByRole('button',{name:'Send report'}));await waitFor(()=>expect(saved).toHaveBeenCalledOnce());
 const value=JSON.parse(String(fetchImpl.mock.calls[0][1]?.body));
 expect(value).toMatchObject({dataset_id:'field-notes',dataset_version:'TEST_ONLY_V1',latitude:0.5,longitude:0.5,verification_status:'unreviewed_field_observation',georeference_status:'candidate',observation_date:null,date_precision:'unknown'});
 expect(value.raw_payload).toMatchObject({entry_mode:'public_report',description:'TEST_ONLY_DESCRIPTION'});
 expect(saved.mock.calls[0][0]).toMatchObject({pending:true,category:'Pothole',point:[0.5,0.5]});
});
it('does not announce or display saved data when the service fails',async()=>{
 const saved=view(vi.fn<typeof fetch>().mockResolvedValue(errorReply('PROVIDER_UNAVAILABLE',503)));await review();
 await userEvent.click(screen.getByRole('button',{name:'Send report'}));
 await waitFor(()=>expect((screen.getByRole('button',{name:'Send report'}) as HTMLButtonElement).disabled).toBe(false));
 expect(saved).not.toHaveBeenCalled();
});

it('submits a free-text location in another language without inventing a point',async()=>{
 const fetchImpl=vi.fn<typeof fetch>().mockImplementation(async(_url,init)=>reply({request_id:requestId,observation_id:JSON.parse(String(init?.body)).observation_id,state:'pending_review'}));
 const saved=view(fetchImpl);
 await userEvent.click(screen.getByRole('button',{name:'Describe the place'}));
 expect((screen.getByRole('button',{name:'Continue'}) as HTMLButtonElement).disabled).toBe(true);
 await userEvent.type(screen.getByLabelText('Street or neighbourhood'),'رفيديا قرب المدخل');
 await userEvent.click(screen.getByRole('button',{name:'Continue'}));
 await userEvent.click(screen.getByRole('button',{name:'Pothole'}));
 expect((screen.getByRole('button',{name:'Continue'}) as HTMLButtonElement).disabled).toBe(true);
 await userEvent.type(screen.getByLabelText('Describe the problem'),'Test description');
 await userEvent.click(screen.getByRole('button',{name:'Continue'}));
 await userEvent.click(screen.getByRole('button',{name:'Send report'}));
 await waitFor(()=>expect(fetchImpl).toHaveBeenCalledOnce());
 expect(JSON.parse(String(fetchImpl.mock.calls[0][1]?.body))).toMatchObject({latitude:null,longitude:null,georeference_status:'unlocated',road_name_raw:'رفيديا قرب المدخل',raw_payload:{location_method:'text'}});
 expect(saved).not.toHaveBeenCalled();
});
