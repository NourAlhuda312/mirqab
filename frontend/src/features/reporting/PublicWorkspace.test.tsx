import {render,screen,waitFor} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {expect,it,vi} from 'vitest';
import {PublicWorkspace} from './PublicWorkspace';
import {LocaleProvider} from '../../i18n';
import {createApiClient} from '../../api/client';
import {reply} from '../../test/fixtures';
import {catalog,record,workspace} from '../datasets/fixtures';
import type {DatasetSelection} from '../datasets/useDatasetSelection';
import type {ReportPin} from './ReportMap';
vi.mock('./ReportMap',()=>({default:({pins,onSelect,onArea}:{pins:ReportPin[];onSelect:(pin:ReportPin)=>void;onArea:(box:number[][])=>void})=><div>{pins.map(pin=><button key={pin.id} onClick={()=>onSelect(pin)}>{pin.id}</button>)}<button onClick={()=>onArea([[0,0],[.5,.5]])}>Test area</button></div>}));
function view(){
 localStorage.setItem('mirqab.language','en');
 const simulation=record({dataset_id:'simulation',version:'SIM_TEST',state:'simulation'});
 const field=record({dataset_id:'field-notes',version:'FIELD_TEST',source_ids:['FIELD-NOTES']});
 const map=workspace(simulation);
 map.areas=[{aoi_id:'AREA_TEST',version:'a1',label:'Test area',bounds:[[0,0],[1,1]]}];
 const base={asset_id:'TEST_ASSET',source_id:'SIMULATION',severity:null,verification_status:'synthetic_test_only',source_station_raw:null,source_direction_raw:null} as const;
 map.observations=[{...base,observation_id:'TEST_A',category_raw:'Pothole',latitude:.2,longitude:.2,street:'Test Street A'},
 {...base,observation_id:'TEST_B',category_raw:'Cracking',latitude:.8,longitude:.8,street:'Test Street B'}];
 const notes=workspace(field);notes.pending_reports=[{observation_id:'TEST_PENDING',category:'Pothole',street:'Test Street A',latitude:.3,longitude:.3,description:'Test description',landmark:null}];
 const fetchImpl=vi.fn<typeof fetch>().mockImplementation(async(_url,init)=>reply(JSON.parse(String(init?.body)).dataset_version==='SIM_TEST'?map:notes));
 const onContext=vi.fn(),onAsk=vi.fn();
 render(<LocaleProvider><PublicWorkspace selection={{state:{status:'success',data:catalog(simulation,field)}} as unknown as DatasetSelection} page="Map View" onNavigate={vi.fn()} onContext={onContext} onAsk={onAsk} client={createApiClient({fetchImpl})}/></LocaleProvider>);
 return {onContext,onAsk};
}
it('keeps selected report, street/category filters, area and visible layers in assistant context',async()=>{
 const {onContext,onAsk}=view();await screen.findByRole('button',{name:'TEST_A'});
 await userEvent.click(screen.getByRole('button',{name:'TEST_A'}));
 await waitFor(()=>expect(onContext.mock.lastCall?.[0].map_context.report_id).toBe('TEST_A'));
 await userEvent.click(screen.getByRole('button',{name:'Ask Mirqab about this report'}));expect(onAsk).toHaveBeenCalledOnce();
 await userEvent.selectOptions(screen.getByRole('combobox',{name:'Filter street'}),'Test Street A');
 expect(screen.queryByRole('button',{name:'TEST_B'})).toBeNull();
 await userEvent.selectOptions(screen.getByRole('combobox',{name:'Filter problem type'}),'Pothole');
 await userEvent.click(screen.getByRole('button',{name:'Test area'}));
 await waitFor(()=>expect(onContext.mock.lastCall?.[0].map_context).toMatchObject({street:'Test Street A',category:'Pothole',bounds:[0,0,.5,.5]}));
 expect(onContext.mock.lastCall?.[0].map_context.report_id).toBeUndefined();
 await userEvent.click(screen.getByRole('checkbox',{name:'Simulated observations'}));
 expect(screen.queryByRole('button',{name:'TEST_A'})).toBeNull();expect(screen.getByRole('button',{name:'TEST_PENDING'})).toBeTruthy();
 await waitFor(()=>expect(onContext.mock.lastCall?.[0].map_context.include_simulation).toBe(false));
});
it('clears a selected report when filters hide it and supports clearing the map scope',async()=>{
 const {onContext}=view();await screen.findByRole('button',{name:'TEST_A'});
 await userEvent.click(screen.getByRole('button',{name:'TEST_A'}));
 await userEvent.selectOptions(screen.getByRole('combobox',{name:'Filter problem type'}),'Cracking');
 await waitFor(()=>expect(onContext.mock.lastCall?.[0].map_context.report_id).toBeUndefined());
 await userEvent.click(screen.getByRole('button',{name:'Clear filters and selection'}));
 expect(screen.getByRole('button',{name:'TEST_A'})).toBeTruthy();
 expect(onContext.mock.lastCall?.[0].map_context.category).toBeUndefined();
});
