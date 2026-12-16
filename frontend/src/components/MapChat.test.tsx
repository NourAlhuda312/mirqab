import {render,screen,waitFor} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {it,expect,vi} from 'vitest';
import {ChatAssistant} from './ChatAssistant';
import {LocaleProvider} from '../i18n';
import {createApiClient} from '../api/client';
import {chatResult,reply} from '../test/fixtures';

it('shows scoped suggestions, sends free text with the selected report and resets after scope changes',async()=>{
 localStorage.setItem('mirqab.language','en');
 const result=chatResult();
 const fetchImpl=vi.fn<typeof fetch>().mockResolvedValue(reply(result));
 const context={dataset_version:result.provenance.dataset_version!,aoi_id:'TEST_AREA',include_historical:false,map_context:{report_id:'TEST_PENDING',include_simulation:true,include_pending:true}};
 const client=createApiClient({fetchImpl});
 const view=(ctx=context)=><LocaleProvider><ChatAssistant open onClose={vi.fn()} context={ctx} client={client}/></LocaleProvider>;
 const screenView=render(view());
 expect(screen.getByText('Selected map report')).toBeTruthy();
 await userEvent.click(screen.getByRole('button',{name:'What is the status of this report?'}));
 expect((screen.getByRole('textbox',{name:'Your question'}) as HTMLTextAreaElement).value).toContain('status');
 await userEvent.clear(screen.getByRole('textbox',{name:'Your question'}));
 await userEvent.type(screen.getByRole('textbox',{name:'Your question'}),'My own status question');
 await userEvent.click(screen.getByRole('button',{name:'Send question'}));
 await waitFor(()=>expect(fetchImpl).toHaveBeenCalledOnce());
 expect(JSON.parse(String(fetchImpl.mock.calls[0][1]?.body))).toMatchObject({...context,question:'My own status question'});
 screenView.rerender(view({...context,map_context:{...context.map_context,report_id:'TEST_OTHER'}}));
 expect(screen.queryByText('My own status question')).toBeNull();
});
