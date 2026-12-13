import { queryOptions } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import type { Entry } from './logic';
import { mtdRanges } from './reports';
export type SavedEntry=Entry & { id:string;created_by:string|null;created_at:string };
async function fetchRange(from:string,to:string):Promise<SavedEntry[]>{
 const all:SavedEntry[]=[];
 for(let start=0;;start+=1000){
  const {data,error}=await supabase.from('production_entries').select('*').gte('production_date',from).lte('production_date',to).order('production_date').order('lot_no').range(start,start+999);
  if(error)throw new Error(error.message);all.push(...data);if(data.length<1000)return all;
 }
}
export const productionQuery=(date:string,from:string,to:string)=>queryOptions({queryKey:['production',date,from,to],queryFn:async()=>{const r=mtdRanges(date);const [rows,month]=await Promise.all([fetchRange(from,to),fetchRange(r.prevFrom,r.to)]);return {rows,month};}});
