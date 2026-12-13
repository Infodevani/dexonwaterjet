import { useState, type FormEvent } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { useSuspenseQuery,useMutation,useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { listStaff,inviteStaff,resetStaff } from '@/lib/waterjet.functions';
import type { Role } from '@/lib/logic';
export default function Users({me}:{me:string}){
 const list=useServerFn(listStaff),invite=useServerFn(inviteStaff),reset=useServerFn(resetStaff);const qc=useQueryClient();
 const {data:people}=useSuspenseQuery({queryKey:['staff'],queryFn:()=>list()});
 const [msg,setMsg]=useState('');const refresh=()=>qc.invalidateQueries({queryKey:['staff']});
 const invitation=useMutation({mutationFn:invite,onSuccess:refresh});const recovery=useMutation({mutationFn:reset});
 async function add(e:FormEvent<HTMLFormElement>){e.preventDefault();const form=e.currentTarget,f=new FormData(form);try{const role=f.get('role')==='supervisor'?'supervisor':'operator';await invitation.mutateAsync({data:{name:String(f.get('name')),email:String(f.get('email')),role,redirectTo:window.location.origin+'/auth?setup=password'}});form.reset();setMsg('Invitation sent. Staff must verify their email and choose a password.');}catch(e){setMsg(e instanceof Error?e.message:'Could not invite staff.');}}
 async function change(id:string,role:Role){const {error}=await supabase.from('user_roles').update({role}).eq('user_id',id);setMsg(error?error.message:'Role updated.');await refresh();}
 async function sendReset(id:string){try{await recovery.mutateAsync({data:{id,redirectTo:window.location.origin+'/auth?setup=password'}});setMsg('Password reset email sent.');}catch(e){setMsg(e instanceof Error?e.message:'Could not reset password.');}}
 return <><form className="card stack" onSubmit={add}><h3>➕ Add staff / નવો યુઝર</h3><label>Name / નામ<input name="name" minLength={2} maxLength={30} required /></label><label>Email / ઈમેલ<input name="email" type="email" required /></label><label>Role<select name="role"><option value="operator">Operator</option><option value="supervisor">Supervisor</option></select></label><button className="btn accent" disabled={invitation.isPending}>Invite staff</button></form>{msg&&<p className="info" role="status">{msg}</p>}{people.map(p=><div className="card person" key={p.id}><b>{p.name||'(no name)'}</b>{p.id===me?<span className="badge">Owner (you)</span>:<><select aria-label={`Role for ${p.name}`} value={p.role} onChange={e=>{const role=e.target.value;if(role==='pending'||role==='operator'||role==='supervisor')change(p.id,role);}}><option value="pending">Blocked</option><option value="operator">Operator</option><option value="supervisor">Supervisor</option></select><button disabled={recovery.isPending} onClick={()=>sendReset(p.id)}>Reset password</button></>}</div>)}</>;
}
