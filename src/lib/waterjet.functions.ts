import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { registerPrompt } from './register-prompt';
import { cleanBlocks } from './logic';

export const extractRegister = createServerFn({ method: 'POST' })
 .middleware([requireSupabaseAuth])
 .inputValidator(z.object({ image: z.string().startsWith('data:image/').max(8_000_000) }))
 .handler(async ({ data, context }) => {
  const { data: role, error } = await context.supabase.rpc('my_role');
  if (error || !['owner','supervisor','operator'].includes(role ?? '')) throw new Error('Your account is not approved yet.');
  const { streamChatCompletion, GatewayError } = await import('@lovable.dev/ai-gateway');
  try {
   const stream = await streamChatCompletion({ model: 'google/gemini-3.7-flash', response_format: { type: 'json_object' }, messages: [{ role: 'user', content: [{ type: 'text', text: registerPrompt }, { type: 'image_url', image_url: { url: data.image } }] }] });
   let text = '';
   for await (const event of stream) {
    if ('choices' in event) text += event.choices?.[0]?.delta?.content ?? '';
   }
   return { blocks: cleanBlocks(JSON.parse(text.replace(/^```(?:json)?\s*|```\s*$/g, '').trim())) };
  } catch (err) {
   if (err instanceof GatewayError) console.error('Register reading failed', err.code, err.httpStatus, err.ids);
   throw new Error('Could not read this photo. Please check the photo and try again.');
  }
 });

export const inviteStaff = createServerFn({ method: 'POST' })
 .middleware([requireSupabaseAuth])
 .inputValidator(z.object({ email: z.email(), name: z.string().trim().min(2).max(30), role: z.enum(['operator','supervisor']), redirectTo: z.url() }))
 .handler(async ({ data, context }) => {
  const { data: role } = await context.supabase.rpc('my_role');
  if (role !== 'owner') throw new Error('Only the Owner can do this.');
  const { getRequest } = await import('@tanstack/react-start/server');
  if (new URL(data.redirectTo).origin !== new URL(getRequest().url).origin) throw new Error('Invalid invitation destination.');
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  const made = await supabaseAdmin.auth.admin.inviteUserByEmail(data.email, { data: { name: data.name }, redirectTo: data.redirectTo });
  if (made.error || !made.data.user) throw new Error('Could not invite this email. Check whether the account already exists.');
  const updated = await supabaseAdmin.from('user_roles').update({ role: data.role }).eq('user_id', made.data.user.id);
  if (updated.error) throw new Error('Invitation sent, but staff access could not be set. Please update the role.');
  return { ok: true };
 });

export const listStaff = createServerFn({method:'GET'}).middleware([requireSupabaseAuth]).handler(async({context})=>{
 const {data:role}=await context.supabase.rpc('my_role');if(role!=='owner')throw new Error('Only the Owner can do this.');
 // Roles have a separate auth-user relation; read them explicitly rather than relying on an inferred join.
 const profiles=await context.supabase.from('profiles').select('id,name').order('name');
 const roles=await context.supabase.from('user_roles').select('user_id,role');
 if(profiles.error||roles.error)throw new Error('Could not load staff.');
 return profiles.data.map(p=>({...p,role:roles.data.find(r=>r.user_id===p.id)?.role??'pending'}));
});
export const resetStaff = createServerFn({method:'POST'}).middleware([requireSupabaseAuth])
 .inputValidator(z.object({id:z.uuid(),redirectTo:z.url()})).handler(async({context,data})=>{
 const {data:role}=await context.supabase.rpc('my_role');if(role!=='owner')throw new Error('Only the Owner can do this.');
 const {getRequest}=await import('@tanstack/react-start/server');
 if(new URL(data.redirectTo).origin!==new URL(getRequest().url).origin)throw new Error('Invalid reset destination.');
 const {supabaseAdmin}=await import('@/integrations/supabase/client.server');
 const {data:user,error}=await supabaseAdmin.auth.admin.getUserById(data.id);
 if(error||!user.user.email)throw new Error('No email available for this staff member.');
 const reset=await context.supabase.auth.resetPasswordForEmail(user.user.email,{redirectTo:data.redirectTo});
 if(reset.error)throw new Error('Could not send the password reset email.');return {ok:true};
 });
