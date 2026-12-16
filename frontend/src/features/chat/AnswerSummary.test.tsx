import {render,screen} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {it,expect,vi} from 'vitest';
import {LocaleProvider} from '../../i18n';
import {AnswerSummary} from './AnswerSummary';
import {chatResult} from '../../test/fixtures';
it('shows a compact score, weighted bars, caution and contextual follow-up action',async()=>{
 localStorage.setItem('mirqab.language','en');const result=chatResult();result.data.presentation={kind:'priority',summary:'TEST_GROUNDED_SUMMARY',status_label:'Administratively approved',status_kind:'reviewed',metrics:[{label:'Score',value:'76.8/100'},{label:'Rank',value:'1/1'}],factors:[{label:'Condition',value:.78,weight:.5,contribution:39}],caveat:'TEST_ONE_OF_ONE_BOUNDARY',suggested_questions:['TEST_FOLLOWUP']};
 const onAsk=vi.fn();render(<LocaleProvider><AnswerSummary result={result} onAsk={onAsk} disabled={false} showQuestions/></LocaleProvider>);
 expect(screen.getByText('76.8/100')).toBeTruthy();expect((screen.getByRole('meter',{name:'Condition'}) as HTMLMeterElement).value).toBe(39);
 expect(screen.getByText('TEST_ONE_OF_ONE_BOUNDARY')).toBeTruthy();await userEvent.click(screen.getByRole('button',{name:'TEST_FOLLOWUP'}));expect(onAsk).toHaveBeenCalledWith('TEST_FOLLOWUP');
});
