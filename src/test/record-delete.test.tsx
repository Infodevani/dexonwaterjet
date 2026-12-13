import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Role } from '@/lib/logic';

const mocks=vi.hoisted(()=>({select:vi.fn(),eq:vi.fn(),remove:vi.fn()}));
vi.mock('@/integrations/supabase/client',()=>({supabase:{from:()=>({delete:mocks.remove})}}));
import Reports from '@/components/waterjet/Reports';

const row={id:'11111111-1111-4111-8111-111111111111',production_date:'2026-12-13',lot_no:'101',machine_no:1,gray_meters:100,quality:'Cotton',defect:'',mark:'',created_by:'owner',created_at:'2026-12-13T08:00:00Z'};
function openReports(role:Role='owner'){
 const client=new QueryClient({defaultOptions:{queries:{staleTime:Infinity}}});
 client.setQueryData(['production','2026-12-13','2026-12-13','2026-12-13'],{rows:[row],month:[row]});
 const invalidate=vi.spyOn(client,'invalidateQueries').mockResolvedValue();
 render(<QueryClientProvider client={client}><Reports date="2026-12-13" from="2026-12-13" to="2026-12-13" role={role} uid="owner" tab="Register" change={vi.fn()}/></QueryClientProvider>);
 return invalidate;
}
beforeEach(()=>{
 mocks.remove.mockReturnValue({eq:mocks.eq});mocks.eq.mockReturnValue({select:mocks.select});
 mocks.select.mockResolvedValue({data:[{id:row.id}],error:null});
});
afterEach(()=>{cleanup();vi.restoreAllMocks();vi.clearAllMocks();});
describe('Saved lot deletion',()=>{
 it('deletes the confirmed lot by id and refreshes reports',async()=>{
  const confirm=vi.spyOn(window,'confirm').mockReturnValue(true);
  const invalidate=openReports();
  fireEvent.click(screen.getByRole('button',{name:'Delete lot 101'}));
  await waitFor(()=>expect(screen.getByRole('status')).toHaveTextContent('Lot 101 deleted.'));
  expect(confirm).toHaveBeenCalledWith('Delete saved lot 101 for 13-12-2026? This cannot be undone.');
  expect(mocks.eq).toHaveBeenCalledWith('id',row.id);
  expect(mocks.select).toHaveBeenCalledWith('id');
  expect(invalidate).toHaveBeenCalledWith({queryKey:['production']});
 });
 it('does not delete a saved record when cancelled',()=>{
  vi.spyOn(window,'confirm').mockReturnValue(false);openReports();
  fireEvent.click(screen.getByRole('button',{name:'Delete lot 101'}));
  expect(mocks.remove).not.toHaveBeenCalled();
 });
 it.each(['operator','supervisor'] as const)('keeps saved deletion owner-only for %s',role=>{
  openReports(role);
  expect(screen.queryByRole('button',{name:'Delete lot 101'})).toBeNull();
  expect(screen.getByText('Only the Owner can delete saved production records.')).toBeVisible();
 });
 it('does not report success when no record was deleted',async()=>{
  mocks.select.mockResolvedValue({data:[],error:null});
  vi.spyOn(window,'confirm').mockReturnValue(true);const invalidate=openReports();
  fireEvent.click(screen.getByRole('button',{name:'Delete lot 101'}));
  await waitFor(()=>expect(screen.getByRole('status')).toHaveTextContent('This record was not deleted.'));
  expect(invalidate).not.toHaveBeenCalled();
 });
 it('reports a failed deletion without refreshing reports',async()=>{
  mocks.select.mockResolvedValue({data:null,error:{message:'denied'}});
  vi.spyOn(window,'confirm').mockReturnValue(true);const invalidate=openReports();
  fireEvent.click(screen.getByRole('button',{name:'Delete lot 101'}));
  await waitFor(()=>expect(screen.getByRole('status')).toHaveTextContent('Could not delete this record. Please try again.'));
  expect(invalidate).not.toHaveBeenCalled();
 });
});