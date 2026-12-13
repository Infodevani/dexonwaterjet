import { render,screen,fireEvent,cleanup } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach,describe,it,expect,vi } from 'vitest';
vi.mock('@tanstack/react-start',()=>({useServerFn:()=>vi.fn()}));
vi.mock('@/lib/waterjet.functions',()=>({extractRegister:vi.fn()}));
import EntryPage from '@/components/waterjet/Entry';
afterEach(()=>{cleanup();vi.restoreAllMocks();});
describe('Production date confirmation',()=>{
 it('requires choosing the actual date before allowing entry',()=>{
  const change=vi.fn();
  render(<QueryClientProvider client={new QueryClient()}><EntryPage date="2026-12-13" onDateChange={change}/></QueryClientProvider>);
  expect(screen.queryByRole('button',{name:'✎ Manual / હાથથી'})).toBeNull();
  expect(screen.getByRole('button',{name:'Continue to entry'})).toBeDisabled();
  fireEvent.change(screen.getByLabelText('Production date / ઉત્પાદન તારીખ'),{target:{value:'2026-12-13'}});
  fireEvent.click(screen.getByRole('button',{name:'Continue to entry'}));
  expect(change).toHaveBeenCalledWith('2026-12-13');
  expect(screen.getByRole('button',{name:'✎ Manual / હાથથી'})).toBeVisible();
 });
});
describe('Deleting added reports',()=>{
 function openEntry(){
  render(<QueryClientProvider client={new QueryClient()}><EntryPage date="2026-12-13" onDateChange={vi.fn()}/></QueryClientProvider>);
  fireEvent.change(screen.getByLabelText('Production date / ઉત્પાદન તારીખ'),{target:{value:'2026-12-13'}});
  fireEvent.click(screen.getByRole('button',{name:'Continue to entry'}));
  fireEvent.click(screen.getByRole('button',{name:'✎ Manual / હાથથી'}));
 }
 it('removes only the selected report after confirmation',()=>{
  const confirm=vi.spyOn(window,'confirm').mockReturnValue(true);
  openEntry();
  fireEvent.change(screen.getByLabelText('Lot number'),{target:{value:'101'}});
  fireEvent.click(screen.getByRole('button',{name:'✎ Manual / હાથથી'}));
  fireEvent.change(screen.getAllByLabelText('Lot number')[1]!,{target:{value:'202'}});
  fireEvent.click(screen.getByRole('button',{name:/^Delete added report 1$/}));
  expect(confirm).toHaveBeenCalledWith('Delete added report 1 and its 1 row(s)? This only removes unsaved entries.');
  expect(screen.getByLabelText('Lot number')).toHaveValue('202');
 });
 it('keeps the report when deletion is cancelled',()=>{
  vi.spyOn(window,'confirm').mockReturnValue(false);
  openEntry();
  fireEvent.change(screen.getByLabelText('Lot number'),{target:{value:'101'}});
  fireEvent.click(screen.getByRole('button',{name:/^Delete added report 1$/}));
  expect(screen.getByLabelText('Lot number')).toHaveValue('101');
 });
 it('removes the save option when the last added report is deleted',()=>{
  vi.spyOn(window,'confirm').mockReturnValue(true);
  openEntry();
  fireEvent.click(screen.getByRole('button',{name:/^Delete added report 1$/}));
  expect(screen.queryByLabelText('Lot number')).toBeNull();
  expect(screen.queryByRole('button',{name:'Save production / સેવ કરો'})).toBeNull();
  expect(screen.getByRole('button',{name:'✎ Manual / હાથથી'})).toBeVisible();
 });
});
