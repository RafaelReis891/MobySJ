import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { corsHeaders } from '../_shared/cors.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders });
  try {
    const body = await req.json();
    if (!body.name?.trim() || !body.phone?.trim()) throw new Error('Nome e telefone são obrigatórios');
    const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
    let message = body.message?.trim() || '';
    if (body.product_id) {
      const { data: product, error: productError } = await supabase.from('products')
        .select('id,name,price,promotional_price').eq('id', body.product_id)
        .eq('is_active', true).eq('is_published', true).maybeSingle();
      if (productError) throw productError;
      if (!product) throw new Error('Este produto não está disponível. Atualize a página e tente novamente.');

      const promotionalPrice = Number(product.promotional_price);
      const normalPrice = Number(product.price);
      const basePrice = Number.isFinite(promotionalPrice) && promotionalPrice > 0
        ? promotionalPrice
        : Number.isFinite(normalPrice) && normalPrice > 0 ? normalPrice : null;
      let color: { id: string; name: string; additional_price: number | string } | null = null;
      if (body.color_id) {
        const { data: selectedColor, error: colorError } = await supabase.from('product_colors')
          .select('id,name,additional_price').eq('id', body.color_id)
          .eq('product_id', product.id).eq('is_active', true).maybeSingle();
        if (colorError) throw colorError;
        if (!selectedColor) throw new Error('A cor escolhida não está mais disponível. Atualize a página e tente novamente.');
        color = selectedColor;
      }
      const additionalPrice = color ? Number(color.additional_price) : 0;
      const finalPrice = basePrice == null ? null : basePrice + additionalPrice;
      const formatMoney = (value: number | null): string => value == null
        ? 'Preço sob consulta'
        : new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);
      const details = [
        `Produto: ${product.name} (${product.id})`,
        ...(color ? [`Cor: ${color.name}`, `ID da variação: ${color.id}`, `Adicional da cor: ${formatMoney(additionalPrice)}`] : []),
        `Preço final: ${formatMoney(finalPrice)}`
      ].join('\n');
      message = [message, details].filter(Boolean).join('\n\n');
    }
    const { data, error } = await supabase.from('leads').insert({ name: body.name.trim(), phone: body.phone.trim(), email: body.email?.trim() || null, message: message || null, product_id: body.product_id || null, source: body.source || 'website' }).select('id,code').single();
    if (error) throw error;
    return new Response(JSON.stringify({ id: data.code, lead_id: data.id }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  } catch (error) { return new Response(JSON.stringify({ error: error instanceof Error ? error.message : 'Erro interno' }), { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }); }
});
