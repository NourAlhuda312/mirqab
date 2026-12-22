import { render,screen } from '@testing-library/react';
import { expect,it,vi } from 'vitest';
import App from '../../App';
import { LocaleProvider } from '../../i18n';
it('opens directly in the public map without dataset controls or fabricated preview geometry',()=>{
 localStorage.setItem('mirqab.language','en');vi.stubGlobal('fetch',vi.fn());
 render(<LocaleProvider><App/></LocaleProvider>);
 expect(screen.getByRole('heading',{level:1,name:'Map View'})).toBeTruthy();
 expect(screen.queryByRole('combobox',{name:'Dataset'})).toBeNull();
 expect(screen.queryByRole('region',{name:'Interactive campus map'})).toBeNull();
 expect(screen.queryByText('Priority watchlist')).toBeNull();
 expect(screen.queryByRole('group',{name:'Map display mode'})).toBeNull();
});
