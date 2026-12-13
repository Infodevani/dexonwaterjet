import {createFileRoute,redirect} from '@tanstack/react-router';
import {useSuspenseQuery} from '@tanstack/react-query';
import Users from '@/components/waterjet/Users';
import {staffQuery} from '@/lib/staff';
export const Route=createFileRoute('/_authenticated/users')({beforeLoad:async({context})=>{const staff=await context.queryClient.ensureQueryData(staffQuery());if(staff.role!=='owner')throw redirect({to:'/entry'});},head:()=>({meta:[{title:'Staff | Waterjet Production'},{name:'description',content:'Manage production staff and access permissions.'},{property:'og:title',content:'Waterjet Production Staff'},{property:'og:description',content:'Owner-only staff account management.'},{property:'og:type',content:'website'},{name:'twitter:card',content:'summary'}]}),component:UsersPage});
function UsersPage(){const {data:staff}=useSuspenseQuery(staffQuery());return <Users me={staff.uid}/>;}
