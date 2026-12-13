import { queryOptions } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
export const staffQuery = () => queryOptions({ queryKey: ['staff-session'], queryFn: async () => {
 const {data:{user},error} = await supabase.auth.getUser();
 if(error || !user) throw new Error('Please sign in.');
 const [profile, role] = await Promise.all([supabase.from('profiles').select('name').eq('id',user.id).single(),supabase.rpc('my_role')]);
 if(profile.error||role.error||!role.data) throw new Error('Could not load your staff access.');
 return {uid:user.id,name:profile.data.name,role:role.data};
}});
