import {render,screen,waitFor} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {expect,it} from 'vitest';
import {LocaleProvider} from './i18n';
import {ChatAssistant} from './components/ChatAssistant';
import {score} from './Insights';
import type {Report} from './Insights';

it('requires approval to compute the displayed priority',()=>{
 const pending={state:'pending_review',review:{condition:.9,exposure:.8,accessibility:.8}} as Report;
 expect(score(pending)).toBeNull();
 expect(score({...pending,state:'approved'})).toBe(85);
});
it('opens the review answer immediately and keeps device storage opt-in',async()=>{
 localStorage.clear();localStorage.setItem('mirqab.language','en');
 render(<LocaleProvider><ChatAssistant open dock="office:review" guide={{id:'id',question:'Assess?',answer:'Check location first',located:false}} onClose={()=>{}}/></LocaleProvider>);
 expect(await screen.findByText('Check location first')).toBeTruthy();
 const key='mirqab.history.v1.office:review';
 expect(localStorage.getItem(key)).toBeNull();
 await userEvent.click(await screen.findByRole('button',{name:'Chats · 1'}));
 const toggle=screen.getByRole('checkbox');
 await userEvent.click(toggle);await waitFor(()=>expect(localStorage.getItem(key)).toContain('Assess?'));
 await userEvent.click(toggle);expect(localStorage.getItem(key)).toBeNull();
 await userEvent.click(screen.getByText('Clear history'));
 expect(screen.queryByText('Check location first')).toBeNull();
});
