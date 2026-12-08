import { createClient } from '@supabase/supabase-js';
export const dynamic = 'force-dynamic';
export async function GET() {
  const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://jjpkwejkgnhrgjmioshh.supabase.co', process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'sb_publishable_862A-N6ABCamX5MbLA1NDQ_z78kH9UI');
  const { data, error } = await sb.from('generators').select('area,connected_on,installed_at,removed_at,created_at,gen_type').order('connected_on');
  return Response.json({ error, data });
}
