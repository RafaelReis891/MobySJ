import { isSupabaseConfigured, config } from '../config/supabase.js';
import { brand } from '../config/brand.js';

async function getSupabase() {
  if (!isSupabaseConfigured) throw new Error('Supabase não configurado.');
  const module = await import('./supabase.js');
  return module.supabase;
}

function validProductPrice(value) {
  if (value == null || value === '') return null;
  const amount = Number(value);
  return Number.isFinite(amount) && amount > 0 ? amount : null;
}

function getProductDisplayPrice(product) {
  return validProductPrice(product.promotional_price) ?? validProductPrice(product.price);
}

function mapProductColors(colors = [], activeOnly = true) {
  return (colors || [])
    .filter(color => !activeOnly || color?.is_active !== false)
    .slice()
    .sort((a, b) => Number(a.sort_order || 0) - Number(b.sort_order || 0) || String(a.id).localeCompare(String(b.id)));
}

const missingProductColorsSchema = error => ['PGRST200', 'PGRST205', '42P01'].includes(error?.code);

async function loadProductColors(supabase, productId) {
  const { data, error } = await supabase.from('product_colors').select('*')
    .eq('product_id', productId).order('sort_order').order('id');
  if (error) {
    if (missingProductColorsSchema(error)) return [];
    throw error;
  }
  return data || [];
}

let publicAvailabilityCache;
let publicAvailabilityCachedAt = 0;
let publicAvailabilityRequest;
const PUBLIC_AVAILABILITY_CACHE_MS = 15000;

async function getPublicAvailability(productId = null) {
  const supabase = await getSupabase();
  const { data, error } = await supabase.rpc('get_public_product_availability', { p_product_id: productId });
  if (error) throw error;
  return new Map((data || []).map(row => [row.product_id, Boolean(row.is_available)]));
}

async function getPublicAvailabilitySnapshot() {
  if (publicAvailabilityCache && Date.now() - publicAvailabilityCachedAt < PUBLIC_AVAILABILITY_CACHE_MS) {
    return publicAvailabilityCache;
  }
  if (!publicAvailabilityRequest) {
    publicAvailabilityRequest = getPublicAvailability().then(availability => {
      publicAvailabilityCache = availability;
      publicAvailabilityCachedAt = Date.now();
      return availability;
    }).finally(() => { publicAvailabilityRequest = null; });
  }
  return publicAvailabilityRequest;
}

export const products = [
  { id:'vlt-city-01', name:'City 01', model:'VLT-C01', category:'Urbana', brand:brand.name, price:14990, range:'80 km', speed:'55 km/h', stock:8, image:'https://images.unsplash.com/photo-1558981806-ec527fa84c39?auto=format&fit=crop&w=1200&q=85', accent:'lime', description:'A elétrica compacta para transformar o trajeto diário em liberdade.', specs:{Bateria:'Lítio 72V 20Ah', 'Tempo de recarga':'5 horas', 'Peso':'78 kg', Freios:'Disco hidráulico'} },
  { id:'vlt-cross-02', name:'Cross 02', model:'VLT-X02', category:'Performance', brand:brand.name, price:21990, range:'120 km', speed:'75 km/h', stock:4, image:'https://images.unsplash.com/photo-1558980664-10ea1c7f7b3b?auto=format&fit=crop&w=1200&q=85', accent:'orange', description:'Torque imediato e presença marcante para quem escolhe ir além.', specs:{Bateria:'Lítio 72V 35Ah', 'Tempo de recarga':'6 horas', 'Peso':'96 kg', Freios:'CBS combinado'} },
  { id:'vlt-urban-03', name:'Urban 03', model:'VLT-U03', category:'Scooter', brand:brand.name, price:17990, range:'100 km', speed:'65 km/h', stock:12, image:'https://images.unsplash.com/photo-1558980394-0c3c5e1f5e2b?auto=format&fit=crop&w=1200&q=85', accent:'blue', description:'Conforto, espaço e silêncio para a cidade que não para.', specs:{Bateria:'Lítio 72V 30Ah', 'Tempo de recarga':'6 horas', 'Peso':'88 kg', Freios:'Disco dianteiro'} }
];

function mapPublicProduct(p, isAvailable = false) {
  const specificationRows = [...(p.product_specifications || [])].sort((a, b) => a.sort_order - b.sort_order);
  const specifications = Object.fromEntries(specificationRows.map(spec => [spec.label, spec.value]));
  const findSpecification = pattern => specificationRows.find(spec => pattern.test(spec.label))?.value || '—';
  return {
    ...p,
    category: p.categories?.name || 'Modelo',
    brand: p.brands?.name || brand.name,
    price: getProductDisplayPrice(p),
    range: findSpecification(/autonomia|alcance/i),
    speed: findSpecification(/velocidade máxima|velocidade maxima|max speed/i),
    is_available: Boolean(isAvailable),
    images: [...new Set((p.product_images || []).slice().sort((a, b) => Number(b.is_primary) - Number(a.is_primary) || a.sort_order - b.sort_order).map(image => image.public_url).filter(Boolean))],
    image: p.product_images?.find(image => image.is_primary)?.public_url || p.product_images?.[0]?.public_url || 'assets/images/product-placeholder.jpg',
    specs: specifications,
    colors: mapProductColors(p.product_colors)
  };
}

function mapCatalogProduct(product) {
  const rangeCandidates = [product.autonomy_range?.[0], product.reach_range?.[0]]
    .filter(specification => specification && specification.value != null && String(specification.value).trim())
    .sort((a, b) => Number(a.sort_order || 0) - Number(b.sort_order || 0));
  const range = rangeCandidates[0]?.value || '—';
  return {
    ...product,
    category: product.categories?.name || 'Modelo',
    price: getProductDisplayPrice(product),
    range,
    image: product.product_images?.[0]?.public_url || 'assets/images/product-placeholder.jpg'
  };
}

function filterDemoProducts({ search, category, availableOnly }) {
  const normalizedSearch = search.trim().toLocaleLowerCase('pt-BR');
  return products.filter(product => {
    const text = `${product.name} ${product.model}`.toLocaleLowerCase('pt-BR');
    return (!normalizedSearch || text.includes(normalizedSearch))
      && (!category || product.category === category)
      && (!availableOnly || product.stock > 0);
  });
}

export async function getCatalogProducts({ offset = 0, limit = 12, search = '', category = '', availableOnly = false, includeCount = true, signal } = {}) {
  const pageOffset = Math.max(0, Number(offset) || 0);
  const pageLimit = Math.max(1, Number(limit) || 12);
  const filters = { search: String(search), category: String(category), availableOnly: Boolean(availableOnly) };

  if (!isSupabaseConfigured || config.usePublicBackend !== true) {
    const filtered = filterDemoProducts(filters);
    const page = filtered.slice(pageOffset, pageOffset + pageLimit);
    return { products: page, count: filtered.length, hasMore: pageOffset + page.length < filtered.length };
  }

  const supabase = await getSupabase();
  let availableIds;
  if (filters.availableOnly) {
    const availability = await getPublicAvailabilitySnapshot();
    availableIds = [...availability].filter(([, isAvailable]) => isAvailable).map(([id]) => id);
    if (!availableIds.length) return { products: [], count: 0, hasMore: false };
  }
  const categoryRelation = filters.category ? 'categories!inner(name)' : 'categories(name)';
  const selection = [
    'id', 'name', 'model', 'price', 'promotional_price',
    categoryRelation,
    'product_images(public_url)',
    'autonomy_range:product_specifications(label,value,sort_order)',
    'reach_range:product_specifications(label,value,sort_order)'
  ].join(',');

  let request = supabase.from('products').select(selection, includeCount ? { count: 'exact' } : {})
    .eq('is_active', true)
    .eq('is_published', true);
  if (filters.category) request = request.eq('categories.name', filters.category);
  if (filters.availableOnly) request = request.in('id', availableIds);
  if (filters.search.trim()) {
    const searchValue = `"%${filters.search.trim().replace(/\\/g, '\\\\').replace(/"/g, '\\"')}%"`;
    request = request.or(`name.ilike.${searchValue},model.ilike.${searchValue}`);
  }

  const { data, error, count } = await request
    .order('created_at', { ascending: false })
    .order('id', { ascending: true })
    .order('is_primary', { ascending: false, referencedTable: 'product_images' })
    .order('sort_order', { ascending: true, referencedTable: 'product_images' })
    .limit(1, { referencedTable: 'product_images' })
    .ilike('autonomy_range.label', '%autonomia%')
    .order('sort_order', { ascending: true, referencedTable: 'autonomy_range' })
    .limit(1, { referencedTable: 'autonomy_range' })
    .ilike('reach_range.label', '%alcance%')
    .order('sort_order', { ascending: true, referencedTable: 'reach_range' })
    .limit(1, { referencedTable: 'reach_range' })
    .abortSignal(signal)
    .range(pageOffset, pageOffset + pageLimit - 1);
  if (error) throw error;
  const items = (data || []).map(mapCatalogProduct);
  const total = count ?? items.length;
  return { products: items, count: total, hasMore: pageOffset + items.length < total };
}

export async function getCatalogCategories() {
  if (!isSupabaseConfigured || config.usePublicBackend !== true) {
    return [...new Set(products.map(product => product.category))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
  }
  const supabase = await getSupabase();
  const { data, error } = await supabase.from('categories')
    .select('name,products!inner(id)')
    .eq('products.is_active', true)
    .eq('products.is_published', true)
    .order('name')
    .limit(1, { referencedTable: 'products' });
  if (error) throw error;
  return [...new Set((data || []).map(category => category.name))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
}

export async function getFeaturedProducts(limit = 3) {
  const result = await getCatalogProducts({ offset: 0, limit, includeCount: false });
  return result.products;
}

export async function getProductById(id) {
  if (!id) return null;
  if (!isSupabaseConfigured || config.usePublicBackend !== true) return products.find(product => String(product.id) === String(id)) || null;
  const supabase = await getSupabase();
  const { data, error } = await supabase.from('products')
    .select('*, categories(name), brands(name), product_images(*), product_specifications(*)')
    .eq('id', id).eq('is_active', true).eq('is_published', true).maybeSingle();
  if (error) throw error;
  if (!data) return null;
  data.product_colors = await loadProductColors(supabase, id);
  const availability = await getPublicAvailability(id);
  return mapPublicProduct(data, availability.get(id) || false);
}

export async function getAdminProducts() {
  const supabase = await getSupabase();
  const { data, error } = await supabase.from('products').select('*, categories(id,name), brands(id,name), product_images(*), product_specifications(*), inventory(*)').order('created_at', { ascending:false });
  if (error) throw error;
  return data.map(p => ({ ...p, product_specifications: [...(p.product_specifications || [])].sort((a, b) => a.sort_order - b.sort_order), category: p.categories?.name || '—', brand: p.brands?.name || '—', stock: p.inventory?.quantity || 0, image: p.product_images?.find(i=>i.is_primary)?.public_url || p.product_images?.[0]?.public_url || '' }));
}

const adminPageSize = value => [10,25,50,100].includes(Number(value)) ? Number(value) : 10;
const adminSearchPattern = value => `"%${String(value||'').trim().replace(/\\/g,'\\\\').replace(/"/g,'\\"')}%"`;
const isUuid = value => /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(String(value||''));

export async function getAdminProductPage(filters = {}) {
  const supabase = await getSupabase();
  const page = Math.max(1, Number(filters.page)||1), size = adminPageSize(filters.pageSize), search = String(filters.search||'').trim();
  let query = supabase.from('products').select('id,name,sku,model,version,category_id,brand_id,price,promotional_price,stock_minimum,is_active,is_published,created_at,categories(name),brands(name),inventory(quantity),product_images(public_url,is_primary,sort_order)', { count:'exact' });
  if (search) {
    const pattern=adminSearchPattern(search),terms=[`name.ilike.${pattern}`,`sku.ilike.${pattern}`,`model.ilike.${pattern}`,`version.ilike.${pattern}`];
    if (isUuid(search)) terms.push(`id.eq.${search}`);
    query=query.or(terms.join(','));
  }
  if (filters.category) query=query.eq('category_id',filters.category);
  if (filters.brand) query=query.eq('brand_id',filters.brand);
  if (filters.status==='archived') query=query.eq('is_active',false);
  if (filters.status==='published') query=query.eq('is_active',true).eq('is_published',true);
  if (filters.status==='draft') query=query.eq('is_active',true).eq('is_published',false);
  const ascending=filters.sortDirection==='asc';
  if (filters.sortBy==='quantity') query=query.order('quantity',{ascending,referencedTable:'inventory'});
  else if (filters.sortBy==='status') query=query.order('is_active',{ascending}).order('is_published',{ascending});
  else if (['name','sku','price','created_at'].includes(filters.sortBy)) query=query.order(filters.sortBy,{ascending});
  else query=query.order('name',{ascending:true});
  const {data,error,count}=await query.order('id',{ascending:true}).range((page-1)*size,page*size-1);
  if(error)throw error;
  const items=(data||[]).map(product=>{
    const images=Array.isArray(product.product_images)?product.product_images:[product.product_images].filter(Boolean);
    const image=images.sort((a,b)=>Number(b.is_primary)-Number(a.is_primary)||a.sort_order-b.sort_order)[0]?.public_url||'';
    const inventory=Array.isArray(product.inventory)?product.inventory[0]:product.inventory;
    return {...product,category:product.categories?.name||'—',brand:product.brands?.name||'—',stock:Number(inventory?.quantity||0),image};
  });
  return {items,total:count||0,page,pageSize:size};
}

export async function getAdminProductOptions() {
  const supabase=await getSupabase();
  const {data,error}=await supabase.from('products').select('id,name,sku').order('name').order('id');
  if(error)throw error;
  return data||[];
}

export async function getAdminProductById(id) {
  const supabase=await getSupabase();
  const {data,error}=await supabase.from('products').select('*,categories(id,name),brands(id,name),product_images(*),product_specifications(*),inventory(*)').eq('id',id).maybeSingle();
  if(error)throw error;
  if(!data)return null;
  data.product_colors=await loadProductColors(supabase,id);
  return {...data,product_specifications:[...(data.product_specifications||[])].sort((a,b)=>a.sort_order-b.sort_order),product_colors:mapProductColors(data.product_colors,false),category:data.categories?.name||'—',brand:data.brands?.name||'—',stock:data.inventory?.quantity||0,image:data.product_images?.find(image=>image.is_primary)?.public_url||data.product_images?.[0]?.public_url||''};
}

export async function getProductColors(productId) {
  const supabase = await getSupabase();
  const { data, error } = await supabase.from('product_colors').select('id,product_id,name,hex_code,image_url,additional_price,is_active,sort_order')
    .eq('product_id', productId).eq('is_active', true).order('sort_order').order('id');
  if (error) {
    if (missingProductColorsSchema(error)) throw new Error('Aplique as migrations de cores de produto antes de registrar vendas com variações.');
    throw error;
  }
  return data || [];
}

export async function saveProductColors(productId, colors) {
  const supabase = await getSupabase();
  const normalized = (colors || []).map((color, sort_order) => {
    const name = String(color.name || '').trim();
    const hex_code = String(color.hex_code || '').trim();
    const additional_price = Number(color.additional_price || 0);
    const image_url = String(color.image_url || '').trim() || null;
    if (!name) throw new Error('Informe o nome de cada cor cadastrada.');
    if (!/^#[0-9a-f]{6}$/i.test(hex_code)) throw new Error(`Código hexadecimal inválido para a cor ${name}.`);
    if (!Number.isFinite(additional_price) || additional_price < 0) throw new Error(`O adicional da cor ${name} não pode ser negativo.`);
    if (image_url) {
      let parsed;
      try { parsed = new URL(image_url); } catch { throw new Error(`URL de imagem inválida para a cor ${name}.`); }
      if (!['http:', 'https:'].includes(parsed.protocol)) throw new Error('Use URLs http:// ou https:// nas imagens das cores.');
    }
    const row = { product_id: productId, name, hex_code, image_url, additional_price, is_active: color.is_active === true, sort_order };
    if (color.id) row.id = color.id;
    return row;
  });
  const names = normalized.map(color => color.name.toLocaleLowerCase('pt-BR'));
  if (new Set(names).size !== names.length) throw new Error('Cada cor deve ter um nome único neste produto.');

  const { data: current, error: currentError } = await supabase.from('product_colors').select('id').eq('product_id', productId);
  if (currentError) {
    if (normalized.length === 0 && missingProductColorsSchema(currentError)) return [];
    if (missingProductColorsSchema(currentError)) throw new Error('Aplique a migration 012_product_colors.sql no Supabase antes de cadastrar cores.');
    throw currentError;
  }
  const currentIds = new Set((current || []).map(color => color.id));
  const requestedIds = normalized.map(color => color.id).filter(Boolean);
  if (requestedIds.some(id => !currentIds.has(id))) throw new Error('Uma das cores não pertence a este produto. Recarregue o cadastro e tente novamente.');
  const keepIds = new Set(normalized.map(color => color.id).filter(Boolean));
  const removedIds = (current || []).map(color => color.id).filter(id => !keepIds.has(id));
  if (removedIds.length) {
    const { error } = await supabase.from('product_colors').delete().in('id', removedIds);
    if (error) throw error;
  }
  const updates = normalized.filter(color => color.id);
  const inserts = normalized.filter(color => !color.id).map(({ id, ...color }) => color);
  for (const color of updates) {
    const { id, ...values } = color;
    const { error } = await supabase.from('product_colors').update(values).eq('id', id).eq('product_id', productId);
    if (error) throw error;
  }
  let inserted = [];
  if (inserts.length) {
    const { data, error } = await supabase.from('product_colors').insert(inserts).select('*');
    if (error) throw error;
    inserted = data || [];
  }
  return mapProductColors([...updates, ...inserted], false);
}

export async function getProductOptions() {
  const supabase = await getSupabase();
  const [{ data: categories, error: ce }, { data: brands, error: be }] = await Promise.all([
    supabase.from('categories').select('id,name').eq('is_active', true).order('name'),
    supabase.from('brands').select('id,name').eq('is_active', true).order('name')
  ]);
  if (ce) throw ce; if (be) throw be; return { categories, brands };
}

export async function saveProduct(form) {
  const supabase = await getSupabase();
  const { data: product, error } = await supabase.from('products').upsert({
    id: form.id || undefined, name: form.name, sku: form.sku, model: form.model || null,
    category_id: form.category_id || null, brand_id: form.brand_id || null, year: form.year ? Number(form.year) : null,
    version: form.version || null, short_description: form.short_description || null, description: form.description || null,
    price: Number(form.price), promotional_price: form.promotional_price ? Number(form.promotional_price) : null,
    stock_minimum: Number(form.stock_minimum || 1), is_active: form.is_active === true, is_published: form.is_published === true,
    updated_at: new Date().toISOString()
  }).select().single();
  if (error) throw error;
  if (!form.id) {
    const { error: inventoryError } = await supabase.from('inventory').upsert({ product_id: product.id, quantity: Math.max(0, Number(form.stock || 0)), updated_at: new Date().toISOString() });
    if (inventoryError) throw inventoryError;
  }
  return product;
}

export async function archiveProduct(id) {
  const supabase = await getSupabase();
  const { error } = await supabase.from('products').update({ is_active: false, is_published: false, updated_at: new Date().toISOString() }).eq('id', id);
  if (error) throw error;
}

export async function saveProductSpecifications(productId, specs) {
  const supabase = await getSupabase();
  const { error: deleteError } = await supabase.from('product_specifications').delete().eq('product_id', productId);
  if (deleteError) throw deleteError;
  const rows = Object.entries(specs).filter(([, value]) => String(value || '').trim()).map(([label, value], sort_order) => ({ product_id: productId, label, value: String(value).trim(), sort_order }));
  if (!rows.length) return;
  const { error } = await supabase.from('product_specifications').insert(rows);
  if (error) throw error;
}

export async function uploadProductImages(productId, files) {
  const supabase = await getSupabase();
  const selectedFiles = Array.from(files || []);
  if (!selectedFiles.length) return;
  const { error: resetPrimaryError } = await supabase.from('product_images').update({ is_primary: false }).eq('product_id', productId);
  if (resetPrimaryError) throw resetPrimaryError;
  for (const [index, file] of selectedFiles.entries()) {
    const safeName = `${crypto.randomUUID()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, '-')}`;
    const path = `${productId}/${safeName}`;
    const { error: uploadError } = await supabase.storage.from('product-images').upload(path, file, { upsert: false, contentType: file.type });
    if (uploadError) throw uploadError;
    const { data } = supabase.storage.from('product-images').getPublicUrl(path);
    const { error } = await supabase.from('product_images').insert({ product_id: productId, storage_path: path, public_url: data.publicUrl, is_primary: index === 0 });
    if (error) throw error;
  }
}

export async function saveProductImages(productId, keepImageIds, urls, files, primaryImageId) {
  const supabase = await getSupabase();
  const normalized = [...new Set(Array.from(urls || [], value => String(value).trim()).filter(Boolean))];
  for (const url of normalized) {
    let parsed;
    try { parsed = new URL(url); } catch { throw new Error(`URL de imagem inválida: ${url}`); }
    if (!['http:', 'https:'].includes(parsed.protocol)) throw new Error('Use URLs de imagem começando com http:// ou https://.');
  }

  const { data: currentImages, error: currentError } = await supabase.from('product_images').select('*').eq('product_id', productId).order('sort_order');
  if (currentError) throw currentError;
  const keep = new Set(keepImageIds || []);
  const retained = [];
  const removed = [];
  const seenUrls = new Set();
  for (const image of currentImages) {
    if (!keep.has(image.id) || seenUrls.has(image.public_url)) removed.push(image);
    else { retained.push(image); seenUrls.add(image.public_url); }
  }
  const removedPaths = removed.map(image => image.storage_path).filter(Boolean);
  if (removedPaths.length) {
    const { error } = await supabase.storage.from('product-images').remove(removedPaths);
    if (error) throw error;
  }
  if (removed.length) {
    const { error } = await supabase.from('product_images').delete().in('id', removed.map(image => image.id));
    if (error) throw error;
  }

  let primaryAssigned = retained.some(image => image.is_primary);
  if (!primaryAssigned && retained.length) {
    const { error } = await supabase.from('product_images').update({ is_primary: true }).eq('id', retained[0].id);
    if (error) throw error;
    retained[0].is_primary = true;
    primaryAssigned = true;
  }
  const additions = normalized.filter(url => !seenUrls.has(url)).map(public_url => {
    seenUrls.add(public_url);
    const row = { product_id: productId, storage_path: null, public_url, is_primary: !primaryAssigned, sort_order: retained.length };
    primaryAssigned ||= row.is_primary;
    retained.push(row);
    return row;
  });
  if (additions.length) {
    const { data, error } = await supabase.from('product_images').insert(additions).select();
    if (error) throw error;
    retained.splice(retained.length - additions.length, additions.length, ...data);
  }

  const selectedFiles = Array.from(files || []);
  for (const file of selectedFiles) {
    const safeName = `${crypto.randomUUID()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, '-')}`;
    const path = `${productId}/${safeName}`;
    const { error: uploadError } = await supabase.storage.from('product-images').upload(path, file, { upsert: false, contentType: file.type });
    if (uploadError) throw uploadError;
    const { data: publicData } = supabase.storage.from('product-images').getPublicUrl(path);
    const { data, error } = await supabase.from('product_images').insert({ product_id: productId, storage_path: path, public_url: publicData.publicUrl, is_primary: !primaryAssigned, sort_order: retained.length }).select().single();
    if (error) throw error;
    primaryAssigned ||= data.is_primary;
    retained.push(data);
  }
  const { data: savedImages, error: savedImagesError } = await supabase.from('product_images').select('id,is_primary').eq('product_id', productId).order('sort_order');
  if (savedImagesError) throw savedImagesError;
  if (savedImages.length) {
    const primary = savedImages.find(image => image.id === primaryImageId) || savedImages.find(image => image.is_primary) || savedImages[0];
    const { error: clearPrimaryError } = await supabase.from('product_images').update({ is_primary: false }).eq('product_id', productId);
    if (clearPrimaryError) throw clearPrimaryError;
    const { error: setPrimaryError } = await supabase.from('product_images').update({ is_primary: true }).eq('id', primary.id);
    if (setPrimaryError) throw setPrimaryError;
  }
  const { data: refreshedImages, error: refreshError } = await supabase.from('product_images').select('*').eq('product_id', productId).order('sort_order');
  if (refreshError) throw refreshError;
  return refreshedImages;
}

export async function getLeads({ search = '', status = '', productId = '', dateFrom = '', dateTo = '', page = 1, pageSize = 10, sortBy = 'created_at', sortDirection = 'desc' } = {}) {
  const supabase = await getSupabase();
  const pageNumber = Math.max(1, Number(page) || 1);
  const pageLimit = [10, 25, 50, 100].includes(Number(pageSize)) ? Number(pageSize) : 10;
  const offset = (pageNumber - 1) * pageLimit;
  const trimmedSearch = String(search).trim();
  const escapedSearch = `"%${trimmedSearch.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}%"`;
  const validUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(trimmedSearch);
  const startDate = dateFrom ? new Date(`${dateFrom}T00:00:00`) : null;
  const endDateExclusive = dateTo ? new Date(`${dateTo}T00:00:00`) : null;
  if (startDate && Number.isNaN(startDate.getTime())) throw new Error('A data inicial informada é inválida.');
  if (endDateExclusive && Number.isNaN(endDateExclusive.getTime())) throw new Error('A data final informada é inválida.');
  if (startDate && endDateExclusive && startDate > endDateExclusive) throw new Error('A data inicial deve ser anterior à data final.');
  if (endDateExclusive) endDateExclusive.setDate(endDateExclusive.getDate() + 1);

  const applyFilters = query => {
    if (trimmedSearch) {
      const terms = [`name.ilike.${escapedSearch}`, `email.ilike.${escapedSearch}`, `phone.ilike.${escapedSearch}`, `code.ilike.${escapedSearch}`];
      if (validUuid) terms.push(`id.eq.${trimmedSearch}`);
      query = query.or(terms.join(','));
    }
    if (status) query = query.eq('status', status);
    if (productId) query = query.eq('product_id', productId);
    if (startDate) query = query.gte('created_at', startDate.toISOString());
    if (endDateExclusive) query = query.lt('created_at', endDateExclusive.toISOString());
    return query;
  };

  const selection = 'id,code,name,email,phone,message,customer_id,product_id,status,source,assigned_to,created_at,updated_at,products(name,sku),profiles:assigned_to(full_name)';
  let listQuery = applyFilters(supabase.from('leads').select(selection, { count: 'exact' }));
  const ascending = sortDirection === 'asc';
  if (sortBy === 'product') listQuery = listQuery.order('name', { ascending, referencedTable: 'products' });
  else if (['code', 'name', 'phone', 'status', 'created_at'].includes(sortBy)) listQuery = listQuery.order(sortBy, { ascending });
  else listQuery = listQuery.order('created_at', { ascending: false });
  const { data, error, count } = await listQuery.order('id', { ascending: true }).range(offset, offset + pageLimit - 1);
  if (error) throw error;

  const countFor = async statuses => {
    if (status && !statuses.includes(status)) return 0;
    let query = applyFilters(supabase.from('leads').select('id', { count: 'exact', head: true }));
    if (!status) query = statuses.length === 1 ? query.eq('status', statuses[0]) : query.in('status', statuses);
    const result = await query;
    if (result.error) throw result.error;
    return result.count || 0;
  };
  const [newCount, activeCount, convertedCount, lostCount] = await Promise.all([
    countFor(['NOVO']),
    countFor(['EM_ATENDIMENTO', 'AGUARDANDO_RETORNO', 'EM_NEGOCIACAO']),
    countFor(['CONVERTIDO']),
    countFor(['PERDIDO'])
  ]);
  return {
    items: data || [],
    total: count || 0,
    page: pageNumber,
    pageSize: pageLimit,
    stats: { total: count || 0, new: newCount, active: activeCount, converted: convertedCount, lost: lostCount }
  };
}

export async function getLeadProductOptions() {
  const supabase = await getSupabase();
  const { data, error } = await supabase.from('products').select('id,name').order('name');
  if (error) throw error;
  return data || [];
}

export async function updateLead(id, changes) {
  const supabase = await getSupabase();
  const { data, error } = await supabase.from('leads').update({ ...changes, updated_at: new Date().toISOString() }).eq('id', id).select('id').maybeSingle();
  if (error) throw error;
  if (!data) throw new Error('O lead não foi encontrado ou você não tem permissão para atualizá-lo.');
}

export async function getCustomers() {
  const supabase = await getSupabase();
  const { data, error } = await supabase.from('customers').select('*').order('created_at', { ascending: false });
  if (error) throw error; return data;
}

export async function getCustomerAdminPage(filters = {}) {
  const supabase=await getSupabase(),page=Math.max(1,Number(filters.page)||1),size=adminPageSize(filters.pageSize),search=String(filters.search||'').trim();
  if(filters.dateFrom&&filters.dateTo&&filters.dateFrom>filters.dateTo)throw new Error('A data inicial deve ser anterior à data final.');
  let query=supabase.from('customers').select('id,full_name,phone,whatsapp,email,city,state,created_at',{count:'exact'});
  if(search){const pattern=adminSearchPattern(search),terms=[`full_name.ilike.${pattern}`,`phone.ilike.${pattern}`,`whatsapp.ilike.${pattern}`,`email.ilike.${pattern}`,`city.ilike.${pattern}`,`state.ilike.${pattern}`];if(isUuid(search))terms.push(`id.eq.${search}`);query=query.or(terms.join(','));}
  let from=null,to=null;
  if(filters.dateFrom){from=new Date(`${filters.dateFrom}T00:00:00`);if(Number.isNaN(from.getTime()))throw new Error('A data inicial é inválida.');query=query.gte('created_at',from.toISOString());}
  if(filters.dateTo){to=new Date(`${filters.dateTo}T00:00:00`);if(Number.isNaN(to.getTime()))throw new Error('A data final é inválida.');to.setDate(to.getDate()+1);query=query.lt('created_at',to.toISOString());}
  const sortBy=['full_name','phone','created_at'].includes(filters.sortBy)?filters.sortBy:'created_at',ascending=filters.sortDirection==='asc';
  const {data,error,count}=await query.order(sortBy,{ascending}).order('id',{ascending:true}).range((page-1)*size,page*size-1);
  if(error)throw error;
  return {items:data||[],total:count||0,page,pageSize:size};
}

export async function getMasterDataPage(kind,filters={}){
  if(!['categories','brands'].includes(kind))throw new Error('Tipo de cadastro inválido.');
  const supabase=await getSupabase(),page=Math.max(1,Number(filters.page)||1),size=adminPageSize(filters.pageSize),search=String(filters.search||'').trim();
  let query=supabase.from(kind).select('id,name,description,is_active,created_at',{count:'exact'});
  if(search){const pattern=adminSearchPattern(search),terms=[`name.ilike.${pattern}`,`description.ilike.${pattern}`];if(isUuid(search))terms.push(`id.eq.${search}`);query=query.or(terms.join(','));}
  if(filters.status==='active')query=query.eq('is_active',true);
  if(filters.status==='inactive')query=query.eq('is_active',false);
  const sortBy=['created_at','is_active'].includes(filters.sortBy)?filters.sortBy:'name',ascending=filters.sortDirection==='desc'?false:true;
  const {data,error,count}=await query.order(sortBy,{ascending}).order('id',{ascending:true}).range((page-1)*size,page*size-1);
  if(error)throw error;
  return {items:data||[],total:count||0,page,pageSize:size};
}

export async function getAdminPaymentMethodsPage(filters={}){
  const supabase=await getSupabase(),page=Math.max(1,Number(filters.page)||1),size=adminPageSize(filters.pageSize),search=String(filters.search||'').trim();
  let query=supabase.from('payment_methods').select('id,name,is_active',{count:'exact'});
  if(search){const pattern=adminSearchPattern(search),terms=[`name.ilike.${pattern}`];if(isUuid(search))terms.push(`id.eq.${search}`);query=query.or(terms.join(','));}
  if(filters.status==='active')query=query.eq('is_active',true);
  if(filters.status==='inactive')query=query.eq('is_active',false);
  const ascending=filters.sortDirection!=='desc',sortBy=filters.sortBy==='status'?'is_active':'name';
  const {data,error,count}=await query.order(sortBy,{ascending}).order('id',{ascending:true}).range((page-1)*size,page*size-1);
  if(error)throw error;
  return {items:data||[],total:count||0,page,pageSize:size};
}

export async function saveCustomer(payload) {
  const supabase = await getSupabase();
  const { data, error } = await supabase.from('customers').upsert(payload).select().single();
  if (error) throw error; return data;
}

export async function getSales() {
  const supabase = await getSupabase();
  const { data, error } = await supabase.from('sales').select('*, customers(full_name,phone), profiles:seller_id(full_name), payment_methods(name)').order('created_at', { ascending: false });
  if (error) throw error; return data;
}

function salesAdminDateRange(dateFrom, dateTo) {
  const start = dateFrom ? new Date(`${dateFrom}T00:00:00`) : null;
  const end = dateTo ? new Date(`${dateTo}T00:00:00`) : null;
  if (start && Number.isNaN(start.getTime())) throw new Error('A data inicial informada é inválida.');
  if (end && Number.isNaN(end.getTime())) throw new Error('A data final informada é inválida.');
  if (start && end && start > end) throw new Error('A data inicial deve ser anterior à data final.');
  if (end) end.setDate(end.getDate() + 1);
  return { dateFrom: start?.toISOString() || null, dateToExclusive: end?.toISOString() || null };
}

export async function getSalesAdminOptions() {
  const supabase = await getSupabase();
  const { data, error } = await supabase.rpc('get_sales_admin_options');
  if (error) throw error;
  return data;
}

export async function getSalesAdminPage(filters = {}) {
  const supabase = await getSupabase();
  const minTotal = filters.minTotal === '' || filters.minTotal == null ? null : Number(filters.minTotal);
  const maxTotal = filters.maxTotal === '' || filters.maxTotal == null ? null : Number(filters.maxTotal);
  if ((minTotal != null && (!Number.isFinite(minTotal) || minTotal < 0)) || (maxTotal != null && (!Number.isFinite(maxTotal) || maxTotal < 0))) {
    throw new Error('Os valores mínimo e máximo devem ser números iguais ou maiores que zero.');
  }
  if (minTotal != null && maxTotal != null && minTotal > maxTotal) throw new Error('O valor mínimo não pode ser maior que o valor máximo.');
  const dates = salesAdminDateRange(filters.dateFrom, filters.dateTo);
  const page = Math.max(1, Number(filters.page) || 1);
  const pageSize = [10, 25, 50, 100].includes(Number(filters.pageSize)) ? Number(filters.pageSize) : 10;
  const { data, error } = await supabase.rpc('get_sales_admin_page', {
    p_search: String(filters.search || '').trim() || null,
    p_status: filters.status || null,
    p_payment_method: filters.paymentMethod || null,
    p_seller: filters.seller || null,
    p_date_from: dates.dateFrom,
    p_date_to_exclusive: dates.dateToExclusive,
    p_min_total: minTotal,
    p_max_total: maxTotal,
    p_sort: filters.sortBy || 'created_at',
    p_direction: filters.sortDirection || 'desc',
    p_page: page,
    p_page_size: pageSize
  });
  if (error) throw error;
  return data;
}

export async function getSaleAdminDetails(saleId) {
  const supabase = await getSupabase();
  const { data, error } = await supabase.rpc('get_sale_admin_details', { p_sale: saleId });
  if (error) throw error;
  return data;
}

export async function cancelSale(saleId, reason) {
  const normalizedReason = String(reason || '').trim();
  if (!normalizedReason) throw new Error('Informe o motivo do cancelamento.');
  if (normalizedReason.length > 2000) throw new Error('O motivo pode ter no máximo 2.000 caracteres.');
  const supabase = await getSupabase();
  const { data, error } = await supabase.rpc('cancel_sale', { p_sale: saleId, p_reason: normalizedReason });
  if (error) throw error;
  return data;
}

export async function getPaymentMethods() {
  const supabase = await getSupabase();
  const { data, error } = await supabase.from('payment_methods').select('*').eq('is_active', true).order('name');
  if (error) throw error; return data;
}

export async function registerSale(payload) {
  const supabase = await getSupabase();
  const { data, error } = await supabase.rpc('register_sale', { p_customer: payload.customer_id, p_seller: payload.seller_id, p_payment: payload.payment_method_id, p_items: payload.items, p_discount: Number(payload.discount || 0), p_lead: payload.lead_id || null });
  if (error) throw error; return data;
}

export async function adjustInventory(productId, delta, reason) {
  const supabase = await getSupabase();
  const { data, error } = await supabase.rpc('adjust_inventory', { p_product: productId, p_delta: Number(delta), p_reason: reason || 'Ajuste manual' });
  if (error) throw error; return data;
}

export async function getInventoryOptions() {
  const supabase = await getSupabase();
  const [{ data: categories, error: categoryError }, { data: brands, error: brandError }] = await Promise.all([
    supabase.from('categories').select('id,name').order('name'),
    supabase.from('brands').select('id,name').order('name')
  ]);
  if (categoryError) throw categoryError;
  if (brandError) throw brandError;
  return { categories, brands };
}

export async function getInventoryPage(filters = {}) {
  const supabase = await getSupabase();
  const { data, error } = await supabase.rpc('get_inventory_page', {
    p_search: filters.search?.trim() || null,
    p_category: filters.category || null,
    p_brand: filters.brand || null,
    p_status: filters.status || 'TODOS',
    p_sort: filters.sort || 'name_asc',
    p_page: Number(filters.page || 1),
    p_page_size: Number(filters.pageSize || 10)
  });
  if (error) throw error;
  return data;
}

export async function getInventoryHistory(productId, filters = {}) {
  const supabase = await getSupabase();
  const { data, error } = await supabase.rpc('get_inventory_history', {
    p_product: productId,
    p_movement_type: filters.movementType || null,
    p_responsible: filters.responsible || null,
    p_date_from: filters.dateFrom || null,
    p_date_to: filters.dateTo || null,
    p_page: Number(filters.page || 1),
    p_page_size: Number(filters.pageSize || 10)
  });
  if (error) throw error;
  return data;
}

export async function manageInventory(payload) {
  const supabase = await getSupabase();
  const { data, error } = await supabase.rpc('manage_inventory', {
    p_product: payload.productId,
    p_operation: payload.operation,
    p_quantity: Number(payload.quantity),
    p_reason: payload.reason,
    p_observation: payload.observation || null,
    p_request_id: payload.requestId
  });
  if (error) throw error;
  return data;
}

export async function updateStockMinimum(productId, minimum) {
  const supabase = await getSupabase();
  const { data, error } = await supabase.from('products')
    .update({ stock_minimum: Number(minimum), updated_at: new Date().toISOString() })
    .eq('id', productId).select('id,stock_minimum').single();
  if (error) throw error;
  return data;
}

export async function getSettings() {
  if (!isSupabaseConfigured || config.usePublicBackend !== true) return {};
  const supabase = await getSupabase();
  const { data, error } = await supabase.from('settings').select('key,value');
  if (error) throw error; return Object.fromEntries(data.map(row => [row.key, row.value]));
}

export async function saveSettings(key, value) {
  const supabase = await getSupabase();
  const { error } = await supabase.from('settings').upsert({ key, value, updated_at: new Date().toISOString() });
  if (error) throw error;
}

export async function createLead(payload) {
  if (!isSupabaseConfigured || config.usePublicBackend !== true) { await new Promise(r => setTimeout(r, 150)); return { id:`LEAD-${Date.now().toString().slice(-6)}` }; }
  const supabase = await getSupabase();
  const { data, error } = await supabase.functions.invoke('create-lead', { body: payload });
  if (error) throw error;
  return data;
}
