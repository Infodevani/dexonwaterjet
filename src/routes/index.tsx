import { createFileRoute } from "@tanstack/react-router";

import Login from '@/components/waterjet/Login';
export const Route = createFileRoute('/')({
 head:()=>({meta:[{title:'Waterjet Production'},{name:'description',content:'Daily waterjet loom production, register photo reading and reports.'},{property:'og:title',content:'Waterjet Production'},{property:'og:description',content:'Daily production entry and reports.'},{property:'og:type',content:'website'},{name:'twitter:card',content:'summary'}]}),
 component:Login,
});
