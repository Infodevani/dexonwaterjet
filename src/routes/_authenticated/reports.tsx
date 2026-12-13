import { createFileRoute } from '@tanstack/react-router';
import { z } from 'zod';
import { useSuspenseQuery } from '@tanstack/react-query';
import Reports from '@/components/waterjet/Reports';
import { staffQuery } from '@/lib/staff';
import { today } from '@/lib/logic';
import { productionQuery } from '@/lib/production';
export const Route=createFileRoute('/_authenticated/reports')({
 validateSearch:z.object({from:z.string().optional(),to:z.string().optional(),tab:z.string().optional()}),
 loaderDeps:({search})=>({date:search.date,from:search.from,to:search.to}),
 loader:({context,deps})=>{const date=deps.date??today();return context.queryClient.ensureQueryData(productionQuery(date,deps.from??date,deps.to??(date>today()?date:today())));},
 head:()=>({meta:[{title:'Reports | Waterjet Production'},{name:'description',content:'Daily, machine, quality, defect, grade and month-to-date production reports.'},{property:'og:title',content:'Waterjet Production Reports'},{property:'og:description',content:'Production summaries and PDF or Excel exports.'},{property:'og:type',content:'website'},{name:'twitter:card',content:'summary'}]}),
 component:ReportsPage,
});
function ReportsPage(){const search=Route.useSearch();const navigate=Route.useNavigate();const {data:staff}=useSuspenseQuery(staffQuery());const date=search.date??today();const from=search.from??date;const to=search.to??(date>today()?date:today());const tabs=['Day wise','Machine wise','Quality wise','Machine x Quality','Defect wise','Grade wise','Register','Month to date'];const tab=search.tab&&tabs.includes(search.tab)?search.tab:'Day wise';return <Reports date={date} from={from} to={to} tab={tab} role={staff.role} uid={staff.uid} change={patch=>navigate({search:prev=>({...prev,...patch})})}/>;}
