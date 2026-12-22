import {render,screen,waitFor} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {it,expect,vi} from 'vitest';
import {MaintenanceTour} from './MaintenanceTour';
import {LocaleProvider} from '../../i18n';
import {createApiClient} from '../../api/client';
import type {OperationOutput} from '../../api/client';
import {requestId,reply} from '../../test/fixtures';
import {workspace,record} from '../datasets/fixtures';
import type {ReportPin} from './ReportMap';
const pins:ReportPin[]=[{id:'TEST_A',point:[.2,.2],category:'Pothole',pending:false,state:'approved'},{id:'TEST_B',point:[.3,.3],category:'Cracking',pending:false,state:'approved'}];
function view(selected=pins){
 localStorage.setItem('mirqab.language','en');const routing=workspace(record({dataset_id:'osm',version:'TEST_OSM'}));routing.areas=[{aoi_id:'TEST_AREA',version:'a',label:'Test',bounds:[[0,0],[1,1]]}];routing.networks=[{network_version:'osm-maintenance-v1-TEST',modes:['pedestrian'],vertices:[]}];
 const result:OperationOutput<'plan_maintenance_tour'>={request_id:requestId,status:'completed',data:{objective:'priority',mode:'pedestrian',return_to_start:false,algorithm:'fixed-priority-order',ordered_stops:[],legs:[],excluded:[],total_distance_m:120,connection_distance_m:0,features:{type:'FeatureCollection',features:[]}},citations:[],warnings:[],provenance:{dataset_version:'TEST_OSM',method_version:'maintenance-tour-v1',network_version:'osm-maintenance-v1-TEST',aoi_version:'a',corpus_version:null,embedding_version:null,computed_at:'2026-12-16T00:00:00Z',cache_hit:false}};
 const fetchImpl=vi.fn<typeof fetch>().mockImplementation(async(_,init)=>{
   const {objective}=JSON.parse(String(init?.body));
   return reply({...result,data:{...result.data,objective}});
 });const client=createApiClient({fetchImpl});const onResult=vi.fn();
 const renderView=(selection=selected)=><LocaleProvider><MaintenanceTour selected={selection} availableCount={selected.length} routing={routing} onRemove={vi.fn()} onClear={vi.fn()} onResult={onResult} client={client}/></LocaleProvider>;
 return {...render(renderView()),renderView,fetchImpl,onResult};
}
it('requires two stops and submits selected IDs, fixed start and objective to the service',async()=>{
 const {fetchImpl,onResult}=view();await userEvent.click(screen.getByRole('button',{name:'Calculate maintenance tour'}));
 await screen.findByText('120');const input=JSON.parse(String(fetchImpl.mock.calls[0][1]?.body));expect(input).toMatchObject({observation_ids:['TEST_A','TEST_B'],start_observation_id:'TEST_A',objective:'priority',return_to_start:false});
 await waitFor(()=>expect(onResult.mock.lastCall?.[0]?.status).toBe('completed'));
 expect(screen.getByText('120').closest('[data-route]')?.getAttribute('data-route')).toBe('priority');
 await userEvent.selectOptions(screen.getByLabelText('Tour objective'),'distance');await waitFor(()=>expect(onResult.mock.lastCall?.[0]).toBeUndefined());
 expect(screen.queryByText('120')).toBeNull();
 await userEvent.click(screen.getByRole('button',{name:'Calculate maintenance tour'}));
 const distance=await screen.findByText('120');
 expect(distance.closest('[data-route]')?.getAttribute('data-route')).toBe('distance');
});
it('shows a clear explanation and blocks mixed test and regular stops', async () => {
 const {fetchImpl}=view([{...pins[0],testOnly:true},pins[1]]);
 expect(screen.getByRole('alert').textContent).toContain('This tour mixes test and regular reports.');
 const calculate=screen.getByRole('button',{name:'Calculate maintenance tour'}) as HTMLButtonElement;
 expect(calculate.disabled).toBe(true);
 await userEvent.click(calculate);
 expect(fetchImpl).not.toHaveBeenCalled();
});
it('does not allow planning with only one approved report',()=>{
 view([pins[0]]);expect((screen.getByRole('button',{name:'Calculate maintenance tour'}) as HTMLButtonElement).disabled).toBe(true);
 expect(screen.getByText('Choose at least two approved reports from the same group: regular or test.')).toBeTruthy();
});
