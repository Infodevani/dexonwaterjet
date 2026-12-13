import { createFileRoute } from '@tanstack/react-router';
import Login from '@/components/waterjet/Login';
export const Route=createFileRoute('/auth')({head:()=>({meta:[{title:'Sign in | Waterjet Production'},{name:'description',content:'Sign in securely to Waterjet Production.'},{property:'og:title',content:'Waterjet Production'},{property:'og:description',content:'Sign in to your production register.'},{property:'og:type',content:'website'},{name:'twitter:card',content:'summary'}]}),component:Login});
