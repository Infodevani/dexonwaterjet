import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from '@tanstack/react-router';
import { supabase } from '@/integrations/supabase/client';

export default function Login() {
 const navigate = useNavigate();
 const [mode,setMode] = useState<'login'|'signup'|'reset'|'password'>('login');
 const [msg,setMsg] = useState('');
 const [busy,setBusy] = useState(false);
 useEffect(() => {
  const isLink = /type=(recovery|invite)/.test(window.location.hash) || new URLSearchParams(window.location.search).get('setup') === 'password';
  if(isLink) setMode('password');
  else supabase.auth.getUser().then(({data}) => { if(data.user) navigate({to:'/entry',replace:true}); });
 },[navigate]);
 async function submit(e:FormEvent<HTMLFormElement>) {
  e.preventDefault(); setMsg('');setBusy(true);
  const f = new FormData(e.currentTarget); const email=String(f.get('email')??''),password=String(f.get('password')??'');
  try {
   if(mode==='signup') {
    const {error} = await supabase.auth.signUp({email,password,options:{data:{name:String(f.get('name'))},emailRedirectTo:window.location.origin+'/auth'}});
    if(error) throw error; setMsg('Check your email to verify your account. The first account is the Owner; other accounts need Owner approval.');
   } else if(mode==='reset') {
    const {error} = await supabase.auth.resetPasswordForEmail(email,{redirectTo:window.location.origin+'/auth?setup=password'});
    if(error) throw error; setMsg('Check your email for a link to choose a new password.');
   } else if(mode==='password') {
    const {error} = await supabase.auth.updateUser({password}); if(error) throw error; await navigate({to:'/entry'});
   } else {
    const {error} = await supabase.auth.signInWithPassword({email,password}); if(error) throw new Error('Could not sign in. Check your email and password.'); await navigate({to:'/entry'});
   }
  } catch(e) {setMsg(e instanceof Error?e.message:'Please try again.');} finally{setBusy(false);}
 }
 return <main><form className="login" onSubmit={submit} data-testid="login-ready">
  <div className="logo">💧</div><h1>Waterjet Production</h1>
  <p>{mode==='signup'?'Create account / નવું એકાઉન્ટ':mode==='reset'?'Reset password':mode==='password'?'Choose your new password':'Sign in / લૉગિન'}</p>
  {mode==='signup'&&<label>Name / નામ<input name="name" required minLength={2} maxLength={30} autoComplete="name" /></label>}
  {mode!=='password'&&<label>Email / ઈમેલ<input name="email" type="email" autoComplete="email" required /></label>}
  {mode!=='reset'&&<label>Password / પાસવર્ડ<input name="password" type="password" minLength={8} autoComplete={mode==='login'?'current-password':'new-password'} required /></label>}
  <button className="btn accent" disabled={busy}>{busy?'Please wait…':mode==='signup'?'Create account':mode==='reset'?'Send reset email':mode==='password'?'Save password':'Sign in'}</button>
  {msg&&<p className="info" role="status">{msg}</p>}
  {mode==='login'&&<><button type="button" onClick={()=>{setMode('signup');setMsg('');}}>Create an account</button><button type="button" onClick={()=>{setMode('reset');setMsg('');}}>Forgot password?</button></>}
  {(mode==='signup'||mode==='reset')&&<button type="button" onClick={()=>{setMode('login');setMsg('');}}>Back to sign in</button>}
 </form></main>;
}
