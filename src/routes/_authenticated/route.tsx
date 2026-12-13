import { createFileRoute, redirect, Outlet, Link, useRouterState, useNavigate } from '@tanstack/react-router';
import { useSuspenseQuery, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { supabase } from '@/integrations/supabase/client';
import { staffQuery } from '@/lib/staff';
import { today } from '@/lib/logic';
import EntryPage from '@/components/waterjet/Entry';
export const Route = createFileRoute('/_authenticated')({
 ssr:false,
 validateSearch:z.object({date:z.string().optional()}),
 beforeLoad:async()=>{const {data:{user}}=await supabase.auth.getUser();if(!user)throw redirect({to:'/auth'});},
 loader:({context})=>context.queryClient.ensureQueryData(staffQuery()),
 component:StaffLayout,
});
function StaffLayout(){
 const {data:staff}=useSuspenseQuery(staffQuery());const queryClient=useQueryClient();const navigate=Route.useNavigate();const stay=useNavigate();
 const search=Route.useSearch();const date=search.date && /^\d{4}-\d{2}-\d{2}$/.test(search.date)?search.date:today();
 const pathname=useRouterState({select:s=>s.location.pathname});
 async function logout(){await queryClient.cancelQueries();queryClient.clear();await supabase.auth.signOut();await navigate({to:'/auth',replace:true});}
 if(staff.role==='pending')return <main><p className="info">Your account is blocked. Please contact the Owner.</p><button onClick={logout}>Sign out</button></main>;
 return <><header><strong>💧 Waterjet Production</strong><label>Date / તારીખ <input type="date" value={date} onChange={e=>e.target.value&&stay({to:'.',search:{...search,date:e.target.value}})}/></label><span>{staff.name} · {staff.role}</span><button onClick={logout}>Sign out</button></header>
 <nav><Link to="/entry" search={search} className={pathname==='/entry'?'on':''}>Entry / એન્ટ્રી</Link><Link to="/reports" search={search} className={pathname==='/reports'?'on':''}>Reports / રિપોર્ટ</Link>{staff.role==='owner'&&<Link to="/users" search={search} className={pathname==='/users'?'on':''}>Users / યુઝર</Link>}</nav>
 <main><div hidden={pathname!=='/entry'}><EntryPage key={staff.uid} date={date} onDateChange={value=>{stay({to:'.',search:{...search,date:value}});}}/></div><Outlet/></main></>;
}
