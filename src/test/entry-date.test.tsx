import { render,screen,fireEvent,cleanup } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach,describe,it,expect,vi } from 'vitest';
vi.mock('@tanstack/react-start',()=>({useServerFn:()=>vi.fn()}));
vi.mock('@/lib/waterjet.functions',()=>({extractRegister:vi.fn()}));
import EntryPage from '@/components/waterjet/Entry';
afterEach(cleanup);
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
