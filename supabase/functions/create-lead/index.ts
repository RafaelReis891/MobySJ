import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { corsHeaders } from '../_shared/cors.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders });
  try {
    const body = await req.json();
    if (!body.name?.trim() || !body.phone?.trim()) throw new Error('Nome e telefone são obrigatórios');
    const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
    const { data, error } = await supabase.from('leads').insert({ name: body.name.trim(), phone: body.phone.trim(), email: body.email?.trim() || null, message: body.message?.trim() || null, product_id: body.product_id || null, source: body.source || 'website' }).select('id,code').single();
    if (error) throw error;
    return new Response(JSON.stringify({ id: data.code, lead_id: data.id }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  } catch (error) { return new Response(JSON.stringify({ error: error instanceof Error ? error.message : 'Erro interno' }), { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }); }
});
