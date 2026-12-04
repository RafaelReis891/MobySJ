import { requireProfile, signIn, supabase } from './services/supabase.js';
import { getAdminProducts, getProductOptions, saveProduct, saveProductSpecifications, saveProductImages, saveProductColors, getProductColors, archiveProduct, getLeads, getLeadProductOptions, updateLead, getCustomers, getCustomerAdminPage, getMasterDataPage, getAdminPaymentMethodsPage, getSales, getPaymentMethods, registerSale, getSettings, saveSettings, getInventoryOptions, getInventoryPage, getInventoryHistory, manageInventory, updateStockMinimum, getAdminProductPage, getAdminProductOptions, getAdminProductById, getSalesAdminOptions, getSalesAdminPage, getSaleAdminDetails, cancelSale } from './services/store.js?v=sale-colors-1';
import { brand, applyBranding } from './config/brand.js';
import { adminPaginationMarkup, bindAdminPagination, adminTableState } from './admin-list.js';
const page = document.body.dataset.page;
applyBranding(({login:'Entrar',dashboard:'Painel', 'products-admin':'Produtos','categories-admin':'Categorias','brands-admin':'Marcas','inventory-admin':'Estoque','leads-admin':'Leads','customers-admin':'Clientes','sales-admin':'Vendas','sale-form-admin':'Nova venda','payments-admin':'Pagamentos','settings-admin':'Configurações'})[page] || 'Administração');
document.addEventListener('click', event => {
  const menuButton = event.target.closest('.admin-header .menu');
  const adminApp = document.querySelector('.admin-app');
  if (menuButton && adminApp) {
    const isOpen = adminApp.classList.toggle('sidebar-open');
    menuButton.setAttribute('aria-expanded', String(isOpen));
    menuButton.setAttribute('aria-label', isOpen ? 'Fechar menu' : 'Abrir menu');
    return;
  }
  if (adminApp?.classList.contains('sidebar-open') && (!event.target.closest('.sidebar') || event.target.closest('.side-link'))) {
    adminApp.classList.remove('sidebar-open');
    adminApp.querySelector('.admin-header .menu')?.setAttribute('aria-expanded', 'false');
    adminApp.querySelector('.admin-header .menu')?.setAttribute('aria-label', 'Abrir menu');
  }
});
document.addEventListener('keydown', event => {
  if (event.key !== 'Escape') return;
  const adminApp = document.querySelector('.admin-app');
  if (!adminApp?.classList.contains('sidebar-open')) return;
  adminApp.classList.remove('sidebar-open');
  adminApp.querySelector('.admin-header .menu')?.setAttribute('aria-expanded', 'false');
  adminApp.querySelector('.admin-header .menu')?.setAttribute('aria-label', 'Abrir menu');
});
const money = n => new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(Number(n||0));
const productMoney = product => {
const promotionalPrice = Number(product.promotional_price);
const price = Number(product.price);
const value = Number.isFinite(promotionalPrice) && promotionalPrice > 0
? promotionalPrice
: Number.isFinite(price) && price > 0 ? price : null;
return value == null ? 'Preço sob consulta' : money(value);
};
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const status = (text, kind='') => `<span class="status ${kind}"><i></i>${text}</span>`;
function layout(title, body, profile) { return `<div class="admin-app"><aside class="sidebar"><a class="brand" href="../index.html"><span class="brand-mark"><img src="${brand.favicon}" alt="${esc(brand.name)}"></span><span>${esc(brand.name)}<small>admin</small></span></a><div class="side-label">Visão geral</div><a class="side-link ${page==='dashboard'?'active':''}" href="dashboard.html">◈ Dashboard</a><div class="side-label">Cadastros</div><a class="side-link ${page==='products-admin'?'active':''}" href="produtos.html">▧ Produtos</a><a class="side-link ${page==='categories-admin'?'active':''}" href="categorias.html">◫ Categorias</a><a class="side-link ${page==='brands-admin'?'active':''}" href="marcas.html">◉ Marcas</a><a class="side-link ${page==='inventory-admin'?'active':''}" href="estoque.html">▤ Estoque</a><div class="side-label">Comercial</div><a class="side-link ${page==='leads-admin'?'active':''}" href="leads.html">◌ Leads</a><a class="side-link ${page==='customers-admin'?'active':''}" href="clientes.html">◇ Clientes</a><a class="side-link ${page==='sales-admin'?'active':''}" href="vendas.html">◫ Vendas</a><a class="side-link ${page==='sale-form-admin'?'active':''}" href="venda-form.html">＋ Nova venda</a><a class="side-link ${page==='payments-admin'?'active':''}" href="pagamentos.html">▣ Pagamentos</a><div class="side-label">Configuração</div><a class="side-link ${page==='settings-admin'?'active':''}" href="configuracoes.html">⚙ Configurações</a><button class="side-link" id="logout">↩ Sair</button><div class="admin-user"><span class="avatar">${esc((profile.full_name||'A').slice(0,2).toUpperCase())}</span><div><strong>${esc(profile.full_name)}</strong><small>${esc(profile.role)}</small></div></div></aside><section class="admin-main"><header class="admin-header"><button type="button" class="menu" aria-label="Abrir menu" aria-expanded="false">☰</button><div><span class="eyebrow">Operação ${esc(brand.name)}</span><h2>${esc(title)}</h2></div><div class="admin-actions"><span class="avatar">${esc((profile.full_name||'A').slice(0,2).toUpperCase())}</span></div></header>${body}</section></div>`; }
async function login(){ document.querySelector('#app').innerHTML=`<main class="login-page"><div class="login-art"><a class="brand" href="../index.html"><span class="brand-mark"><img src="${brand.favicon}" alt="${esc(brand.name)}"></span><span>${esc(brand.name)}<small>${esc(brand.tagline || 'mobilidade elétrica')}</small></span></a><div><span class="eyebrow">Painel de gestão</span><h1>O movimento<br><em>continua aqui.</em></h1></div></div><div class="login-form"><span class="eyebrow">Acesso restrito</span><h2>Entrar no painel.</h2><p>Use um usuário cadastrado no Supabase Auth.</p><form id="login-form"><label>E-mail<input required name="email" type="email"></label><label>Senha<input required name="password" type="password"></label><button class="button button-dark">Entrar <span>↗</span></button><div id="login-status"></div></form></div></main>`;document.querySelector('#login-form').onsubmit=async e=>{e.preventDefault();const d=Object.fromEntries(new FormData(e.target)),out=document.querySelector('#login-status');out.textContent='Entrando…';try{await signIn(d.email,d.password);location.href='dashboard.html';}catch(err){out.textContent=err.message||'Acesso negado.';}}; }
// Versão com recuperação de senha. Ela substitui a versão legada acima no
// dispatcher e também trata o retorno do link enviado pelo Supabase.
async function adminLogin(){
const recovery = location.hash.includes('type=recovery');
const app = document.querySelector('#app');
if (recovery) {
app.innerHTML = `<main class="login-page"><div class="login-art"><a class="brand" href="../index.html"><span class="brand-mark"><img src="${brand.favicon}" alt="${esc(brand.name)}"></span><span>${esc(brand.name)}<small>${esc(brand.tagline || 'mobilidade elétrica')}</small></span></a><div><span class="eyebrow">Painel de gestão</span><h1>Crie uma<br><em>nova senha.</em></h1></div></div><div class="login-form"><span class="eyebrow">Recuperação de acesso</span><h2>Defina sua senha.</h2><p>Escolha uma nova senha para acessar o painel.</p><form id="reset-form"><label>Nova senha<input required name="password" type="password" minlength="6" placeholder="Mínimo de 6 caracteres"></label><button class="button button-dark">Salvar nova senha <span>↗</span></button><div id="login-status"></div></form></div></main>`;
document.querySelector('#reset-form').onsubmit = async event => {
event.preventDefault();
const out = document.querySelector('#login-status');
out.textContent = 'Salvando…';
try {
if (!supabase) throw new Error('Supabase não configurado.');
const { error } = await supabase.auth.updateUser({ password: new FormData(event.target).get('password') });
if (error) throw error;
out.textContent = 'Senha atualizada. Redirecionando…';
setTimeout(() => { location.hash = ''; location.href = 'dashboard.html'; }, 700);
} catch (error) { out.textContent = error.message || 'Não foi possível atualizar a senha.'; }
};
return;
}
app.innerHTML = `<main class="login-page"><div class="login-art"><a class="brand" href="../index.html"><span class="brand-mark"><img src="${brand.favicon}" alt="${esc(brand.name)}"></span><span>${esc(brand.name)}<small>${esc(brand.tagline || 'mobilidade elétrica')}</small></span></a><div><span class="eyebrow">Painel de gestão</span><h1>O movimento<br><em>continua aqui.</em></h1></div></div><div class="login-form"><span class="eyebrow">Acesso restrito</span><h2>Entrar no painel.</h2><p>Use um usuário cadastrado no Supabase Auth.</p><form id="login-form"><label>E-mail<input required name="email" type="email"></label><label>Senha<input required name="password" type="password"></label><div class="form-row"><span></span><a href="#" id="forgot-password">Esqueci minha senha</a></div><button class="button button-dark">Entrar <span>↗</span></button><div id="login-status"></div></form></div></main>`;
document.querySelector('#login-form').onsubmit = async event => {
event.preventDefault();
const data = Object.fromEntries(new FormData(event.target));
const out = document.querySelector('#login-status');
out.textContent = 'Entrando…';
try { await signIn(data.email, data.password); location.href = 'dashboard.html'; }
catch (error) { out.textContent = error.message || 'Acesso negado.'; }
};
document.querySelector('#forgot-password').onclick = async event => {
event.preventDefault();
const email = document.querySelector('[name=email]').value.trim();
const out = document.querySelector('#login-status');
if (!email) { out.textContent = 'Informe seu e-mail primeiro.'; return; }
try {
if (!supabase) throw new Error('Supabase não configurado.');
const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${location.origin}/admin/login.html` });
if (error) throw error;
out.textContent = 'Se o e-mail estiver cadastrado, enviaremos o link de recuperação.';
} catch (error) { out.textContent = error.message || 'Não foi possível enviar o e-mail.'; }
};
}
async function products(){
const {profile}=await requireProfile();
const [formOptionResult,filterOptionResult,choiceResult]=await Promise.allSettled([getProductOptions(),getInventoryOptions(),getAdminProductOptions()]);
const formOptions=formOptionResult.status==='fulfilled'?formOptionResult.value:{categories:[],brands:[]};
const filterOptions=filterOptionResult.status==='fulfilled'?filterOptionResult.value:{categories:[],brands:[]};
const choices=choiceResult.status==='fulfilled'?choiceResult.value:[];
const optionsError=[formOptionResult,filterOptionResult,choiceResult].filter(result=>result.status==='rejected').map(result=>result.reason?.message||'Não foi possível carregar algumas opções.').join(' ');
const state={page:1,pageSize:10,search:'',category:'',brand:'',status:'',sortBy:'name',sortDirection:'asc',items:[],total:0,loading:false,error:'',requestId:0};
let editingProduct=null,searchTimer,productSaved=false;
const option=(items,value)=>items.map(item=>`<option value="${esc(item.id)}" ${item.id===value?'selected':''}>${esc(item.name)}</option>`).join('');
const productChoices=choices.map(item=>`<option value="${esc(item.id)}">${esc(item.name)} — ${esc(item.sku)}</option>`).join('');
document.querySelector('#app').innerHTML=layout('Produtos',`<div class="admin-content admin-list-content">
<div class="admin-list-heading"><div><span class="eyebrow">Catálogo</span><h1>Produtos</h1></div><button class="button button-dark" id="new-product">+ Novo produto</button></div>
<section class="admin-list-filters"><label class="admin-list-search"><span>⌕</span><input id="product-search" type="search" placeholder="Buscar por nome, SKU, modelo ou identificador"></label><label class="admin-list-filter">Categoria<select id="product-filter-category"><option value="">Todas</option>${option(filterOptions.categories||[])}</select></label><label class="admin-list-filter">Marca<select id="product-filter-brand"><option value="">Todas</option>${option(filterOptions.brands||[])}</select></label><label class="admin-list-filter">Status<select id="product-filter-status"><option value="">Todos</option><option value="published">Publicado</option><option value="draft">Rascunho</option><option value="archived">Arquivado</option></select></label><button class="admin-list-clear" id="product-clear" type="button">Limpar filtros</button><div class="admin-list-chips" id="product-chips"></div></section>
<div class="admin-list-feedback" id="product-feedback" role="status"></div>
<section class="admin-list-panel"><div class="admin-list-table-wrap"><table class="admin-data-table"><thead><tr><th><button data-product-sort="name">Produto <span></span></button></th><th><button data-product-sort="sku">SKU <span></span></button></th><th>Categoria</th><th><button data-product-sort="price">Preço <span></span></button></th><th><button data-product-sort="quantity">Estoque <span></span></button></th><th><button data-product-sort="status">Status <span></span></button></th><th>Ações</th></tr></thead><tbody id="product-rows"></tbody></table></div><div class="admin-list-pagination" id="products-pagination"></div></section>
</div>
<div class="modal hidden" id="product-modal"><div class="modal-card product-form-card"><button class="modal-close">×</button><span class="eyebrow">Catálogo</span><h2 id="product-title">Novo produto</h2><form id="product-form"><div class="clone-product-row"><label>Clonar de um produto existente<select id="clone-product-source"><option value="">Selecione um modelo (opcional)</option>${productChoices}</select></label><button type="button" class="table-action" id="clone-product-action">Usar como modelo</button></div><input type="hidden" name="id"><div class="form-grid"><label>Nome comercial<input required name="name"></label><label>SKU / código<input required name="sku"></label><label>Modelo<input name="model"></label><label>Versão<input name="version"></label><label>Categoria<select name="category_id"><option value="">Selecione</option>${option(formOptions.categories)}</select></label><label>Marca<select name="brand_id"><option value="">Selecione</option>${option(formOptions.brands)}</select></label><label>Ano<input name="year" type="number"></label><label>Preço<input required name="price" type="number" step="0.01"></label><label>Preço promocional<input name="promotional_price" type="number" step="0.01"></label><label>Estoque inicial<input name="stock" type="number" min="0" value="0"><small>Após cadastrar, use a tela Estoque para registrar entradas, saídas e ajustes.</small></label><label>Estoque mínimo<input name="stock_minimum" type="number" min="0" value="1"></label><section class="product-spec-editor"><div class="product-spec-editor-head"><h3>Parâmetros técnicos</h3><button type="button" class="table-action" id="add-product-spec">+ Adicionar característica</button></div><div id="product-spec-list"></div></section></div><section class="product-spec-editor product-color-editor"><div class="product-spec-editor-head"><div><h3>Cores e adicionais</h3><small>Adicional somado ao preço base na página do produto.</small></div><button type="button" class="table-action" id="add-product-color">+ Adicionar cor</button></div><div id="product-color-list"></div></section><label>Descrição curta<textarea name="short_description"></textarea></label><label>Descrição completa<textarea name="description"></textarea></label><label>URLs das imagens externas<textarea name="image_urls" placeholder="https://exemplo.com/imagem-1.jpg&#10;https://exemplo.com/imagem-2.jpg"></textarea><small>Uma URL http:// ou https:// por linha. As URLs já cadastradas aparecem aqui ao editar.</small></label><label>Enviar imagens do dispositivo<input name="images" type="file" accept="image/*" multiple></label><section class="product-status-section"><h3>Status do produto</h3><div class="product-status-options"><label class="product-status-option active-option"><input name="is_active" type="checkbox" checked><span class="product-status-copy"><strong>Ativo no sistema</strong><small>O produto permanece disponível para administração e vendas.</small></span><span class="product-status-pill"><span class="status-on">Ativo</span><span class="status-off">Inativo</span></span></label><label class="product-status-option published-option"><input name="is_published" type="checkbox"><span class="product-status-copy"><strong>Publicado na vitrine</strong><small>O produto aparece para os visitantes no catálogo do site.</small></span><span class="product-status-pill"><span class="status-on">Publicado</span><span class="status-off">Rascunho</span></span></label></div></section><button type="submit" class="button button-dark">Salvar produto <span>↗</span></button><div id="product-message"></div></form></div></div>`,profile);
document.querySelector('#logout').onclick=async()=>{await supabase.auth.signOut();location.href='login.html';};
const modal=document.querySelector('#product-modal'),form=document.querySelector('#product-form'),rows=document.querySelector('#product-rows'),feedback=document.querySelector('#product-feedback');
const filters=()=>({search:document.querySelector('#product-search').value,category:document.querySelector('#product-filter-category').value,brand:document.querySelector('#product-filter-brand').value,status:document.querySelector('#product-filter-status').value,sortBy:state.sortBy,sortDirection:state.sortDirection,page:state.page,pageSize:state.pageSize});
const chipMarkup=()=>{const values=[];if(filters().search.trim())values.push(`Busca: ${esc(filters().search.trim())}`);for(const [key,id,label] of [['category','#product-filter-category','Categoria'],['brand','#product-filter-brand','Marca'],['status','#product-filter-status','Status']])if(filters()[key])values.push(`${label}: ${esc(document.querySelector(id).selectedOptions[0].textContent)}`);document.querySelector('#product-chips').innerHTML=values.map(value=>`<span class="admin-list-chip">${value}</span>`).join('');};
const render=()=>{document.querySelector('#product-feedback').textContent=state.loading?'Carregando produtos…':state.error||optionsError;document.querySelector('#product-feedback').classList.toggle('error',Boolean(state.error||optionsError));chipMarkup();document.querySelectorAll('[data-product-sort]').forEach(button=>{const active=button.dataset.productSort===state.sortBy;button.querySelector('span').textContent=active?(state.sortDirection==='asc'?'↑':'↓'):'';button.parentElement.setAttribute('aria-sort',active?(state.sortDirection==='asc'?'ascending':'descending'):'none');});if(state.loading)rows.innerHTML=adminTableState(7,'Carregando produtos…','');else if(state.error)rows.innerHTML=adminTableState(7,'Não foi possível carregar os produtos.',esc(state.error),'<button type="button" data-product-retry>Tentar novamente</button>');else if(!state.items.length){const filtered=Boolean(filters().search.trim()||filters().category||filters().brand||filters().status);rows.innerHTML=adminTableState(7,filtered?'Nenhum resultado encontrado':'Nenhum produto cadastrado',filtered?'Altere a pesquisa ou os filtros para ver outros produtos.':'Cadastre produtos para começar.');}else rows.innerHTML=state.items.map(p=>`<tr><td><span class="table-product">${p.image?`<img src="${esc(p.image)}" alt="">`:''}<strong>${esc(p.name)}</strong></span></td><td>${esc(p.sku)}</td><td>${esc(p.category)}</td><td>${productMoney(p)}</td><td>${Number(p.stock)}</td><td>${status(p.is_active?(p.is_published?'Publicado':'Rascunho'):'Arquivado',p.is_active&&p.is_published?'success':'warning')}</td><td><button class="table-action" data-edit="${esc(p.id)}">Editar</button><button class="table-action danger" data-delete="${esc(p.id)}">Arquivar</button></td></tr>`).join('');document.querySelector('#products-pagination').innerHTML=adminPaginationMarkup('products',state.total,state.page,state.pageSize);};
const load=async()=>{const requestId=++state.requestId;state.loading=true;state.error='';render();try{const result=await getAdminProductPage(filters());if(requestId!==state.requestId)return;state.items=result.items;state.total=result.total;const lastPage=Math.max(1,Math.ceil(state.total/state.pageSize));if(state.page>lastPage){state.page=lastPage;return load();}}catch(error){if(requestId!==state.requestId)return;state.items=[];state.total=0;state.error=error.message||'Tente novamente.';}finally{if(requestId===state.requestId){state.loading=false;render();}}};
const resetFilters=()=>{searchTimer&&clearTimeout(searchTimer);state.page=1;document.querySelector('#product-search').value='';document.querySelector('#product-filter-category').value='';document.querySelector('#product-filter-brand').value='';document.querySelector('#product-filter-status').value='';load();};
bindAdminPagination(document.querySelector('#products-pagination'),'products',state,load);
document.querySelector('#product-search').oninput=event=>{clearTimeout(searchTimer);state.page=1;searchTimer=setTimeout(load,250);};
['#product-filter-category','#product-filter-brand','#product-filter-status'].forEach(id=>document.querySelector(id).onchange=()=>{clearTimeout(searchTimer);state.page=1;load();});
document.querySelector('#product-clear').onclick=resetFilters;
document.querySelectorAll('[data-product-sort]').forEach(button=>button.onclick=()=>{if(state.sortBy===button.dataset.productSort)state.sortDirection=state.sortDirection==='asc'?'desc':'asc';else{state.sortBy=button.dataset.productSort;state.sortDirection=button.dataset.productSort==='quantity'?'desc':'asc';}state.page=1;load();});
const fillProductForm=(source,cloning)=>{form.reset();editingProduct=cloning?null:source;form.id.value=cloning?'':source.id;form.stock.disabled=!cloning;for(const [key,value] of Object.entries(source))if(form.elements[key]&&!['category','brand','image','image_urls','images','product_images','product_specifications','inventory','stock'].includes(key))form.elements[key].value=value??'';form.name.value=cloning?`${source.name} (cópia)`:source.name;form.sku.value=cloning?'':source.sku;form.category_id.value=source.category_id||'';form.brand_id.value=source.brand_id||'';form.stock.value=cloning?0:source.stock;form.stock_minimum.value=source.stock_minimum??1;form.is_active.checked=cloning?true:source.is_active;form.is_published.checked=cloning?false:source.is_published;form.image_urls.value='';document.querySelector('.clone-product-row').hidden=!cloning;renderProductImageManager(cloning?[]:source.product_images||[]);renderProductSpecifications(source.product_specifications||[]);renderProductColors(cloning?(source.product_colors||[]).map(color=>({...color,id:null})):source.product_colors||[]);if(cloning)for(const url of new Set((source.product_images||[]).map(image=>image.public_url).filter(Boolean)))form.addUrlField().value=url;productSaved=false;document.querySelector('#product-title').textContent=cloning?'Novo produto — modelo copiado':'Editar produto';modal.classList.remove('hidden');};
document.querySelector('#new-product').onclick=()=>{form.reset();editingProduct=null;productSaved=false;document.querySelector('.clone-product-row').hidden=false;renderProductSpecifications([]);renderProductColors([]);form.id.value='';form.stock.disabled=false;form.stock.value=0;form.stock_minimum.value=1;form.is_active.checked=true;form.is_published.checked=false;form.image_urls.value='';renderProductImageManager([]);document.querySelector('#product-title').textContent='Novo produto';modal.classList.remove('hidden');};
document.querySelector('#clone-product-action').onclick=async event=>{const id=document.querySelector('#clone-product-source').value;if(!id)return;const button=event.currentTarget;button.disabled=true;try{const source=await getAdminProductById(id);if(!source)throw new Error('Produto selecionado não encontrado.');fillProductForm(source,true);}catch(error){document.querySelector('#product-message').textContent=error.message||'Não foi possível carregar o produto modelo.';}finally{button.disabled=false;}};
document.querySelector('.modal-close').onclick=()=>{if(productSaved)load();modal.classList.add('hidden');};
document.querySelector('#add-product-color').onclick=()=>addProductColorRow();
document.querySelector('#product-color-list').onclick=event=>{const remove=event.target.closest('.product-color-remove'),up=event.target.closest('.product-color-up'),down=event.target.closest('.product-color-down');if(remove)remove.closest('.product-color-row').remove();if(up){const row=up.closest('.product-color-row');if(row.previousElementSibling)row.parentElement.insertBefore(row,row.previousElementSibling);}if(down){const row=down.closest('.product-color-row');if(row.nextElementSibling)row.parentElement.insertBefore(row.nextElementSibling,row);}};
rows.onclick=async event=>{if(event.target.closest('[data-product-retry]')){load();return;}const edit=event.target.closest('[data-edit]'),del=event.target.closest('[data-delete]');if(edit){edit.disabled=true;try{const source=await getAdminProductById(edit.dataset.edit);if(!source)throw new Error('Produto não encontrado.');fillProductForm(source,false);}catch(error){feedback.textContent=error.message||'Não foi possível carregar o produto.';feedback.classList.add('error');}finally{edit.disabled=false;}}if(del&&confirm('Arquivar este produto?')){del.disabled=true;try{await archiveProduct(del.dataset.delete);state.page=Math.min(state.page,Math.max(1,Math.ceil((state.total-1)/state.pageSize)));await load();}catch(error){feedback.textContent=error.message||'Não foi possível arquivar o produto.';feedback.classList.add('error');del.disabled=false;}}};
form.onsubmit=async event=>{event.preventDefault();const out=document.querySelector('#product-message'),data=Object.fromEntries(new FormData(form));data.is_active=form.is_active.checked;data.is_published=form.is_published.checked;const colors=Array.from(document.querySelectorAll('.product-color-row')).map(row=>({id:row.dataset.colorId||null,name:row.querySelector('.product-color-name').value.trim(),hex_code:row.querySelector('.product-color-hex').value,image_url:row.querySelector('.product-color-image').value.trim(),additional_price:row.querySelector('.product-color-price').value,is_active:row.querySelector('.product-color-active').checked}));const urls=Array.from(document.querySelectorAll('.product-image-url')).map(input=>input.value.trim()).filter(Boolean),specs={};for(const row of document.querySelectorAll('.product-spec-row')){const label=row.querySelector('.product-spec-label').value.trim(),value=row.querySelector('.product-spec-value').value.trim();if(Boolean(label)!==Boolean(value)){out.textContent='Preencha a característica e o valor ou remova a linha incompleta.';return;}if(label){const normalized=label.toLocaleLowerCase('pt-BR');if(Object.keys(specs).some(existing=>existing.toLocaleLowerCase('pt-BR')===normalized)){out.textContent='Cada característica deve ter um nome único.';return;}specs[label]=value;}}const submit=form.querySelector('[type="submit"]')||form.querySelector('button:not([type])');if(submit)submit.disabled=true;out.textContent='Salvando…';try{const product=await saveProduct(data);await saveProductSpecifications(product.id,specs);const savedColors=await saveProductColors(product.id,colors);const existing=editingProduct?.id===product.id?editingProduct:null,keepIds=(existing?.product_images||[]).filter(image=>!productImagesToRemove.has(image.id)).map(image=>image.id);const savedImages=await saveProductImages(product.id,keepIds,urls,form.images.files,primaryProductImageId);editingProduct={...existing,...product,product_images:savedImages,product_colors:savedColors};productSaved=true;form.id.value=product.id;const stockInput=form.elements.namedItem('stock');if(stockInput)stockInput.disabled=true;document.querySelector('#product-title').textContent='Editar produto';renderProductImageManager(savedImages);renderProductColors(savedColors);out.textContent='Produto salvo. A lista foi atualizada.';await load();}catch(error){out.textContent=error.message||'Erro ao salvar produto.';}finally{if(submit)submit.disabled=false;}};
await load();
}
const leadStatusLabels = { NOVO:'Novo', EM_ATENDIMENTO:'Em atendimento', AGUARDANDO_RETORNO:'Aguardando retorno', EM_NEGOCIACAO:'Em negociação', CONVERTIDO:'Convertido', PERDIDO:'Perdido' };
const leadStatusClass = { NOVO:'new', EM_ATENDIMENTO:'working', AGUARDANDO_RETORNO:'waiting', EM_NEGOCIACAO:'negotiating', CONVERTIDO:'converted', PERDIDO:'lost' };
const leadStatusValues = Object.keys(leadStatusLabels);
const formatLeadDate = value => { const date = new Date(value); return Number.isNaN(date.getTime()) ? '—' : date.toLocaleString('pt-BR',{day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'}); };
async function leads(){
const {profile}=await requireProfile();
const state={items:[],stats:null,total:0,page:1,pageSize:10,sortBy:'created_at',sortDirection:'desc',search:'',status:'',productId:'',dateFrom:'',dateTo:'',loading:true,error:'',feedback:null,requestId:0};
let products=[],productOptionsError='';
document.querySelector('#app').innerHTML=layout('Leads',`<div class="admin-content leads-content">
<div class="leads-intro"><div><span class="eyebrow">Relacionamento com clientes</span><p>Gerencie e acompanhe os contatos interessados nos produtos.</p></div><span class="leads-count-label" id="leads-total-label">Carregando leads…</span></div>
<section class="leads-stats" aria-label="Indicadores de leads">
<article class="lead-stat lead-stat-total"><span class="lead-stat-mark">Σ</span><div><small>Total de leads</small><strong id="stat-total">—</strong></div></article>
<article class="lead-stat lead-stat-new"><span class="lead-stat-mark">●</span><div><small>Novos</small><strong id="stat-new">—</strong></div></article>
<article class="lead-stat lead-stat-active"><span class="lead-stat-mark">↗</span><div><small>Em andamento</small><strong id="stat-active">—</strong></div></article>
<article class="lead-stat lead-stat-converted"><span class="lead-stat-mark">✓</span><div><small>Convertidos</small><strong id="stat-converted">—</strong></div></article>
<article class="lead-stat lead-stat-lost"><span class="lead-stat-mark">×</span><div><small>Perdidos</small><strong id="stat-lost">—</strong></div></article>
</section>
<section class="leads-filter-panel" aria-label="Pesquisa e filtros de leads">
<label class="leads-search"><span aria-hidden="true">⌕</span><input id="lead-search" type="search" placeholder="Buscar nome, e-mail, telefone, código ou ID" aria-label="Pesquisar leads"></label>
<label class="lead-filter-field"><span>Status</span><select id="lead-status-filter"><option value="">Todos os status</option>${leadStatusValues.map(value=>`<option value="${value}">${leadStatusLabels[value]}</option>`).join('')}</select></label>
<label class="lead-filter-field"><span>Produto</span><select id="lead-product-filter"><option value="">Todos os produtos</option></select></label>
<label class="lead-filter-field"><span>Data inicial</span><input id="lead-date-from" type="date"></label>
<label class="lead-filter-field"><span>Data final</span><input id="lead-date-to" type="date"></label>
<button type="button" class="leads-clear-button" id="lead-clear-filters">Limpar filtros</button>
<div class="leads-filter-summary" id="lead-filter-summary" aria-live="polite"></div>
</section>
<div class="leads-feedback" id="lead-feedback" role="status" aria-live="polite"></div>
<section class="leads-table-panel">
<div class="leads-table-wrap"><table class="leads-table"><thead><tr>
<th><button type="button" data-sort="code">Código <span></span></button></th>
<th><button type="button" data-sort="name">Cliente <span></span></button></th>
<th><button type="button" data-sort="phone">Telefone <span></span></button></th>
<th><button type="button" data-sort="product">Produto <span></span></button></th>
<th><button type="button" data-sort="created_at">Data <span></span></button></th>
<th><button type="button" data-sort="status">Status <span></span></button></th><th>Ações</th>
</tr></thead><tbody id="leads-table-body"></tbody></table></div>
<div class="leads-pagination"><span id="leads-range"></span><div class="leads-page-controls"><label>Por página <select id="lead-page-size"><option>10</option><option>25</option><option>50</option><option>100</option></select></label><nav class="leads-page-nav" id="leads-page-nav" aria-label="Paginação de leads"></nav></div></div>
</section>
</div>
<div class="modal hidden" id="lead-detail-modal" role="dialog" aria-modal="true" aria-labelledby="lead-detail-title"><div class="modal-card lead-detail-card"><button type="button" class="modal-close" id="lead-detail-close" aria-label="Fechar detalhes">×</button><span class="eyebrow">Registro de contato</span><h2 id="lead-detail-title">Detalhes do lead</h2><div id="lead-detail-content"></div></div></div>`,profile);
const search=document.querySelector('#lead-search'),statusFilter=document.querySelector('#lead-status-filter'),productFilter=document.querySelector('#lead-product-filter'),dateFrom=document.querySelector('#lead-date-from'),dateTo=document.querySelector('#lead-date-to'),tbody=document.querySelector('#leads-table-body'),feedback=document.querySelector('#lead-feedback'),modal=document.querySelector('#lead-detail-modal');
const filtersActive=()=>Boolean(search.value.trim()||statusFilter.value||productFilter.value||dateFrom.value||dateTo.value);
const renderSummary=()=>{
const active=[];
if(search.value.trim())active.push(`Busca: ${search.value.trim()}`);
if(statusFilter.value)active.push(`Status: ${leadStatusLabels[statusFilter.value]}`);
if(productFilter.value)active.push(`Produto: ${products.find(product=>product.id===productFilter.value)?.name||'Selecionado'}`);
if(dateFrom.value)active.push(`De: ${dateFrom.value}`);
if(dateTo.value)active.push(`Até: ${dateTo.value}`);
document.querySelector('#lead-filter-summary').innerHTML=active.map(item=>`<span class="lead-filter-chip">${esc(item)}</span>`).join('');
};
const renderPagination=()=>{
const pages=Math.ceil(state.total/state.pageSize),nav=document.querySelector('#leads-page-nav');
if(pages<=1){nav.innerHTML='';return;}
let first=Math.max(1,state.page-2),last=Math.min(pages,first+4);first=Math.max(1,last-4);
nav.innerHTML=`<button type="button" data-page="${state.page-1}" aria-label="Página anterior" ${state.page<=1?'disabled':''}>‹</button>${Array.from({length:last-first+1},(_,index)=>first+index).map(pageNumber=>`<button type="button" data-page="${pageNumber}" aria-label="Página ${pageNumber}" aria-current="${pageNumber===state.page?'page':'false'}" class="${pageNumber===state.page?'active':''}">${pageNumber}</button>`).join('')}<button type="button" data-page="${state.page+1}" aria-label="Próxima página" ${state.page>=pages?'disabled':''}>›</button>`;
};
const render=()=>{
const filtered=filtersActive();
document.querySelector('#stat-total').textContent=state.stats?state.stats.total.toLocaleString('pt-BR'):'—';
document.querySelector('#stat-new').textContent=state.stats?state.stats.new.toLocaleString('pt-BR'):'—';
document.querySelector('#stat-active').textContent=state.stats?state.stats.active.toLocaleString('pt-BR'):'—';
document.querySelector('#stat-converted').textContent=state.stats?state.stats.converted.toLocaleString('pt-BR'):'—';
document.querySelector('#stat-lost').textContent=state.stats?state.stats.lost.toLocaleString('pt-BR'):'—';
document.querySelector('#leads-total-label').textContent=state.loading?'Carregando leads…':`${state.total.toLocaleString('pt-BR')} ${filtered?'resultado(s) encontrado(s)':'lead(s) no total'}`;
document.querySelectorAll('[data-sort]').forEach(button=>{const active=button.dataset.sort===state.sortBy;button.querySelector('span').textContent=active?(state.sortDirection==='asc'?'↑':'↓'):'';button.parentElement.setAttribute('aria-sort',active?(state.sortDirection==='asc'?'ascending':'descending'):'none');});
if(state.loading)tbody.innerHTML='<tr><td colspan="7" class="leads-state-cell"><span class="leads-spinner"></span>Carregando leads…</td></tr>';
else if(state.error)tbody.innerHTML=`<tr><td colspan="7" class="leads-state-cell leads-error-state"><strong>Não foi possível carregar os leads.</strong><span>${esc(state.error)}</span><button type="button" data-lead-retry>Tentar novamente</button></td></tr>`;
else if(!state.total)tbody.innerHTML=`<tr><td colspan="7" class="leads-state-cell"><strong>${filtered?'Nenhum resultado encontrado':'Nenhum lead cadastrado'}</strong><span>${filtered?'Altere os filtros ou faça uma nova pesquisa.':'Os novos contatos aparecerão aqui.'}</span>${filtered?'<button type="button" data-lead-clear-empty>Limpar filtros</button>':''}</td></tr>`;
else tbody.innerHTML=state.items.map(lead=>`<tr>
<td><span class="lead-code">${esc(lead.code||lead.id)}</span></td>
<td><strong class="lead-client-name">${esc(lead.name)}</strong><small class="lead-client-email">${esc(lead.email||'Sem e-mail')}</small></td>
<td>${esc(lead.phone)}</td><td><span class="lead-product-name">${esc(lead.products?.name||'Interesse geral')}</span></td>
<td><time datetime="${esc(lead.created_at)}">${formatLeadDate(lead.created_at)}</time></td>
<td><div class="lead-status-cell"><span class="lead-status-badge ${leadStatusClass[lead.status]||''}">${esc(leadStatusLabels[lead.status]||lead.status)}</span><select data-lead-status="${esc(lead.id)}" aria-label="Alterar status de ${esc(lead.code||lead.name)}">${leadStatusValues.map(value=>`<option value="${value}" ${lead.status===value?'selected':''}>${leadStatusLabels[value]}</option>`).join('')}</select></div></td>
<td><button type="button" class="lead-view-button" data-lead-view="${esc(lead.id)}">Ver detalhes</button></td>
</tr>`).join('');
const first=state.total?(state.page-1)*state.pageSize+1:0,last=Math.min(state.page*state.pageSize,state.total);
document.querySelector('#leads-range').textContent=state.total?`Exibindo ${first}–${last} de ${state.total.toLocaleString('pt-BR')} leads`:'Exibindo 0 leads';
renderPagination();renderSummary();
feedback.className=`leads-feedback ${state.feedback?.kind||(productOptionsError?'error':'')}`;feedback.textContent=state.feedback?.text||productOptionsError;
};
const load=async()=>{
const requestId=++state.requestId;state.loading=true;state.error='';render();
try{
const result=await getLeads({search:search.value,status:statusFilter.value,productId:productFilter.value,dateFrom:dateFrom.value,dateTo:dateTo.value,page:state.page,pageSize:state.pageSize,sortBy:state.sortBy,sortDirection:state.sortDirection});
if(requestId!==state.requestId)return;
state.items=result.items;state.total=result.total;state.stats=result.stats;
const lastPage=Math.max(1,Math.ceil(state.total/state.pageSize));
if(state.page>lastPage){state.page=lastPage;return load();}
}catch(error){if(requestId!==state.requestId)return;state.items=[];state.total=0;state.stats=null;state.error=error.message||'Confira sua conexão e tente novamente.';}
finally{if(requestId===state.requestId){state.loading=false;render();}}
};
document.querySelector('#logout').onclick=async()=>{await supabase.auth.signOut();location.href='login.html';};
render();
try{products=await getLeadProductOptions();productFilter.insertAdjacentHTML('beforeend',products.map(product=>`<option value="${esc(product.id)}">${esc(product.name)}</option>`).join(''));}
catch(error){productOptionsError=`Não foi possível carregar os produtos para o filtro: ${error.message||'erro desconhecido'}`;productFilter.disabled=true;}
let searchTimer;
const applyFilters=()=>{state.page=1;state.feedback=null;load();};
search.addEventListener('input',()=>{clearTimeout(searchTimer);searchTimer=setTimeout(applyFilters,250);});
[statusFilter,productFilter,dateFrom,dateTo].forEach(control=>control.addEventListener('change',()=>{
if(dateFrom.value&&dateTo.value&&dateFrom.value>dateTo.value){feedback.className='leads-feedback error';feedback.textContent='A data inicial deve ser anterior à data final.';return;}
applyFilters();
}));
document.querySelector('#lead-clear-filters').onclick=()=>{search.value='';statusFilter.value='';productFilter.value='';dateFrom.value='';dateTo.value='';clearTimeout(searchTimer);applyFilters();};
document.querySelector('#lead-page-size').onchange=event=>{state.pageSize=Number(event.target.value);state.page=1;load();};
document.querySelectorAll('[data-sort]').forEach(button=>button.onclick=()=>{if(state.sortBy===button.dataset.sort)state.sortDirection=state.sortDirection==='asc'?'desc':'asc';else{state.sortBy=button.dataset.sort;state.sortDirection=state.sortBy==='created_at'?'desc':'asc';}state.page=1;load();});
document.querySelector('#leads-page-nav').onclick=event=>{const button=event.target.closest('[data-page]');if(!button||button.disabled)return;state.page=Number(button.dataset.page);load();};
document.querySelector('#leads-table-body').onclick=event=>{if(event.target.closest('[data-lead-retry]'))load();if(event.target.closest('[data-lead-clear-empty]'))document.querySelector('#lead-clear-filters').click();const view=event.target.closest('[data-lead-view]');if(view){const lead=state.items.find(item=>item.id===view.dataset.leadView);if(lead){document.querySelector('#lead-detail-content').innerHTML=`<div class="lead-detail-code">${esc(lead.code||lead.id)}</div><dl class="lead-detail-grid"><div><dt>Nome</dt><dd>${esc(lead.name)}</dd></div><div><dt>E-mail</dt><dd>${esc(lead.email||'Não informado')}</dd></div><div><dt>Telefone</dt><dd>${esc(lead.phone)}</dd></div><div><dt>Produto</dt><dd>${esc(lead.products?.name||'Interesse geral')}</dd></div><div><dt>Data de cadastro</dt><dd>${formatLeadDate(lead.created_at)}</dd></div><div><dt>Status</dt><dd><span class="lead-status-badge ${leadStatusClass[lead.status]||''}">${esc(leadStatusLabels[lead.status]||lead.status)}</span></dd></div><div><dt>Origem</dt><dd>${esc(lead.source||'—')}</dd></div><div><dt>Responsável</dt><dd>${esc(lead.profiles?.full_name||'Não atribuído')}</dd></div><div class="lead-detail-message"><dt>Mensagem</dt><dd>${esc(lead.message||'Nenhuma mensagem informada')}</dd></div></dl>`;modal.classList.remove('hidden');document.querySelector('#lead-detail-close').focus();}}};
document.querySelector('#leads-table-body').onchange=async event=>{const select=event.target.closest('[data-lead-status]');if(!select)return;const lead=state.items.find(item=>item.id===select.dataset.leadStatus);if(!lead)return;const previous=lead.status,next=select.value;if(previous===next)return;document.querySelectorAll('[data-lead-status]').forEach(control=>control.disabled=true);state.feedback=null;feedback.className='leads-feedback';feedback.textContent='Salvando status…';try{await updateLead(lead.id,{status:next});lead.status=next;state.feedback={kind:'success',text:`Status de ${lead.code||lead.name} atualizado para ${leadStatusLabels[next]}.`};await load();}catch(error){select.value=previous;document.querySelectorAll('[data-lead-status]').forEach(control=>control.disabled=false);state.feedback={kind:'error',text:`Não foi possível salvar o status: ${error.message||'tente novamente.'}`};feedback.className='leads-feedback error';feedback.textContent=state.feedback.text;}};
const closeModal=()=>modal.classList.add('hidden');document.querySelector('#lead-detail-close').onclick=closeModal;modal.addEventListener('click',event=>{if(event.target===modal)closeModal();});document.addEventListener('keydown',event=>{if(event.key==='Escape'&&!modal.classList.contains('hidden'))closeModal();});
await load();
}
async function customers(){
const {profile}=await requireProfile();
const state={page:1,pageSize:10,search:'',dateFrom:'',dateTo:'',sortBy:'created_at',sortDirection:'desc',items:[],total:0,loading:false,error:'',requestId:0};
let searchTimer;
document.querySelector('#app').innerHTML=layout('Clientes',`<div class="admin-content admin-list-content">
<div class="admin-list-heading"><div><span class="eyebrow">Relacionamento</span><h1>Clientes</h1></div><button class="button button-dark" id="new-customer">+ Novo cliente</button></div>
<section class="admin-list-filters"><label class="admin-list-search"><span>⌕</span><input id="customer-search" type="search" placeholder="Buscar por nome, telefone, WhatsApp, e-mail ou ID"></label><label class="admin-list-filter">Cadastro a partir de<input id="customer-date-from" type="date"></label><label class="admin-list-filter">Cadastro até<input id="customer-date-to" type="date"></label><button class="admin-list-clear" id="customer-clear" type="button">Limpar filtros</button><div class="admin-list-chips" id="customer-chips"></div></section>
<div class="admin-list-feedback" id="customer-feedback" role="status"></div><section class="admin-list-panel"><div class="admin-list-table-wrap"><table class="admin-data-table"><thead><tr><th><button data-customer-sort="full_name">Nome <span></span></button></th><th>Telefone</th><th>WhatsApp</th><th>E-mail</th><th>Cidade</th><th><button data-customer-sort="created_at">Cadastro <span></span></button></th></tr></thead><tbody id="customer-rows"></tbody></table></div><div class="admin-list-pagination" id="customers-pagination"></div></section>
</div><div class="modal hidden" id="customer-modal"><div class="modal-card"><button class="modal-close">×</button><h2>Novo cliente</h2><form id="customer-form"><input required name="full_name" placeholder="Nome completo"><input required name="phone" placeholder="Telefone"><input name="whatsapp" placeholder="WhatsApp"><input name="email" type="email" placeholder="E-mail"><input name="city" placeholder="Cidade"><input name="state" placeholder="Estado"><textarea name="notes" placeholder="Observações"></textarea><button class="button button-dark">Salvar cliente <span>↗</span></button><div id="customer-message"></div></form></div></div>`,profile);
document.querySelector('#logout').onclick=async()=>{await supabase.auth.signOut();location.href='login.html';};
const search=document.querySelector('#customer-search'),dateFrom=document.querySelector('#customer-date-from'),dateTo=document.querySelector('#customer-date-to'),rows=document.querySelector('#customer-rows'),feedback=document.querySelector('#customer-feedback'),pagination=document.querySelector('#customers-pagination');
const filterData=()=>({search:search.value,dateFrom:dateFrom.value,dateTo:dateTo.value,sortBy:state.sortBy,sortDirection:state.sortDirection,page:state.page,pageSize:state.pageSize});
const render=()=>{const chips=[];if(search.value.trim())chips.push(`Busca: ${esc(search.value.trim())}`);if(dateFrom.value)chips.push(`De: ${esc(dateFrom.value)}`);if(dateTo.value)chips.push(`Até: ${esc(dateTo.value)}`);document.querySelector('#customer-chips').innerHTML=chips.map(value=>`<span class="admin-list-chip">${value}</span>`).join('');document.querySelector('#customer-feedback').textContent=state.loading?'Carregando clientes…':state.error;feedback.classList.toggle('error',Boolean(state.error));document.querySelectorAll('[data-customer-sort]').forEach(button=>{const active=button.dataset.customerSort===state.sortBy;button.querySelector('span').textContent=active?(state.sortDirection==='asc'?'↑':'↓'):'';button.parentElement.setAttribute('aria-sort',active?(state.sortDirection==='asc'?'ascending':'descending'):'none');});if(state.loading)rows.innerHTML=adminTableState(6,'Carregando clientes…','');else if(state.error)rows.innerHTML=adminTableState(6,'Não foi possível carregar os clientes.',esc(state.error),'<button type="button" data-customer-retry>Tentar novamente</button>');else if(!state.items.length)rows.innerHTML=adminTableState(6,(search.value.trim()||dateFrom.value||dateTo.value)?'Nenhum resultado encontrado':'Nenhum cliente cadastrado',(search.value.trim()||dateFrom.value||dateTo.value)?'Altere a pesquisa ou o período selecionado.':'Cadastre clientes para começar.');else rows.innerHTML=state.items.map(customer=>`<tr><td><strong>${esc(customer.full_name)}</strong><small class="admin-list-secondary">${esc(customer.id)}</small></td><td>${esc(customer.phone)}</td><td>${esc(customer.whatsapp||'—')}</td><td>${esc(customer.email||'—')}</td><td>${esc([customer.city,customer.state].filter(Boolean).join(', ')||'—')}</td><td>${formatLeadDate(customer.created_at)}</td></tr>`).join('');pagination.innerHTML=adminPaginationMarkup('customers',state.total,state.page,state.pageSize);};
const load=async()=>{const requestId=++state.requestId;state.loading=true;state.error='';render();try{const result=await getCustomerAdminPage(filterData());if(requestId!==state.requestId)return;state.items=result.items;state.total=result.total;const lastPage=Math.max(1,Math.ceil(state.total/state.pageSize));if(state.page>lastPage){state.page=lastPage;return load();}}catch(error){if(requestId!==state.requestId)return;state.items=[];state.total=0;state.error=error.message||'Tente novamente.';}finally{if(requestId===state.requestId){state.loading=false;render();}}};
const clear=()=>{clearTimeout(searchTimer);search.value='';dateFrom.value='';dateTo.value='';state.page=1;load();};
bindAdminPagination(pagination,'customers',state,load);
search.oninput=()=>{clearTimeout(searchTimer);state.page=1;searchTimer=setTimeout(load,250);};
[dateFrom,dateTo].forEach(input=>input.onchange=()=>{if(dateFrom.value&&dateTo.value&&dateFrom.value>dateTo.value){feedback.textContent='A data inicial deve ser anterior à data final.';feedback.classList.add('error');return;}state.page=1;load();});
document.querySelector('#customer-clear').onclick=clear;
document.querySelectorAll('[data-customer-sort]').forEach(button=>button.onclick=()=>{if(state.sortBy===button.dataset.customerSort)state.sortDirection=state.sortDirection==='asc'?'desc':'asc';else{state.sortBy=button.dataset.customerSort;state.sortDirection=button.dataset.customerSort==='created_at'?'desc':'asc';}state.page=1;load();});
rows.onclick=event=>{if(event.target.closest('[data-customer-retry]'))load();};
const modal=document.querySelector('#customer-modal'),form=document.querySelector('#customer-form');document.querySelector('#new-customer').onclick=()=>{form.reset();document.querySelector('#customer-message').textContent='';modal.classList.remove('hidden');};document.querySelector('.modal-close').onclick=()=>modal.classList.add('hidden');form.onsubmit=async event=>{event.preventDefault();const button=form.querySelector('[type="submit"]'),message=document.querySelector('#customer-message');button.disabled=true;message.textContent='Salvando cliente…';try{await saveCustomer(Object.fromEntries(new FormData(form)));modal.classList.add('hidden');state.page=1;await load();}catch(error){message.textContent=error.message||'Não foi possível salvar o cliente.';}finally{button.disabled=false;}};
await load();
}
async function sales(){
const {profile}=await requireProfile();
let options={statuses:[],payment_methods:[],sellers:[]},optionsError='';
try{options=await getSalesAdminOptions();}catch(error){optionsError=error.message||'Não foi possível carregar as opções dos filtros.';}
const state={page:1,pageSize:10,sortBy:'created_at',sortDirection:'desc',items:[],total:0,stats:null,loading:false,error:'',requestId:0};
let searchTimer;
const statusText=value=>({CONFIRMADA:'Confirmada',CANCELADA:'Cancelada'})[value]||String(value||'').replaceAll('_',' ').toLocaleLowerCase('pt-BR').replace(/\b\p{L}/gu,char=>char.toLocaleUpperCase('pt-BR'));
const statusClass=value=>({CONFIRMADA:'confirmed',CANCELADA:'cancelled'})[value]||'other';
const formatDate=value=>new Intl.DateTimeFormat('pt-BR',{dateStyle:'short',timeStyle:'short'}).format(new Date(value));
const pageSizeOptions=[10,25,50,100];
const optionHtml=(values)=>values.map(item=>`<option value="${esc(item.id)}">${esc(item.name)}${item.role?` · ${esc(item.role==='VENDEDOR'?'Vendedor':'Administrador')}`:''}</option>`).join('');
const statusOptions=(options.statuses||[]).map(value=>`<option value="${esc(value)}">${esc(statusText(value))}</option>`).join('');
const paymentOptions=optionHtml(options.payment_methods||[]),sellerOptions=optionHtml(options.sellers||[]);
document.querySelector('#app').innerHTML=layout('Vendas',`
<div class="admin-content sales-content">
<div class="sales-intro"><div><span class="eyebrow">Operação comercial</span><h1>Vendas</h1><p>Acompanhe os registros comerciais e os valores confirmados.</p></div><div class="sales-intro-actions"><span id="sales-total-label" class="sales-count-label">Carregando vendas…</span><button class="sales-export-button" id="sales-export" type="button">Exportar CSV</button><button class="sales-export-button" id="sales-export-pdf" type="button">Exportar PDF</button></div></div>
<div class="sales-stats" id="sales-stats"><div class="sales-stat"><span>Vendas registradas</span><strong>—</strong><small>Todos os registros filtrados</small></div><div class="sales-stat revenue"><span>Faturamento confirmado</span><strong>—</strong><small>Somente vendas confirmadas</small></div><div class="sales-stat pending"><span>Pendentes</span><strong>—</strong><small>O sistema não possui status pendente</small></div><div class="sales-stat ticket"><span>Ticket médio</span><strong>—</strong><small>Vendas confirmadas</small></div></div>
<section class="sales-filter-panel">
<label class="sales-search"><span>⌕</span><input id="sales-search" type="search" placeholder="Buscar código, cliente, e-mail, telefone ou vendedor"></label>
<label class="sales-filter">Status<select id="sales-status"><option value="">Todos</option>${statusOptions}</select></label>
<label class="sales-filter">Forma de pagamento<select id="sales-payment"><option value="">Todas</option>${paymentOptions}</select></label>
<label class="sales-filter">Vendedor<select id="sales-seller"><option value="">Todos</option>${sellerOptions}</select></label>
<label class="sales-filter">Data inicial<input id="sales-date-from" type="date"></label>
<label class="sales-filter">Data final<input id="sales-date-to" type="date"></label>
<label class="sales-filter">Valor mínimo<input id="sales-min-total" type="number" min="0" step="0.01" placeholder="R$ 0,00"></label>
<label class="sales-filter">Valor máximo<input id="sales-max-total" type="number" min="0" step="0.01" placeholder="Sem limite"></label>
<button class="sales-clear" id="sales-clear" type="button">Limpar filtros</button>
<div class="sales-filter-summary" id="sales-filter-summary"></div>
</section>
<div id="sales-feedback" class="sales-feedback" role="status"></div>
<section class="sales-table-panel"><div class="sales-table-wrap"><table class="sales-table"><thead><tr><th><button data-sales-sort="code">Código <span></span></button></th><th>Cliente</th><th>Vendedor</th><th class="sales-amount-heading"><button data-sales-sort="total">Total <span></span></button></th><th>Pagamento</th><th>Status</th><th><button data-sales-sort="created_at">Data e hora <span></span></button></th><th>Ações</th></tr></thead><tbody id="sales-rows"><tr><td colspan="8" class="sales-state">Carregando vendas…</td></tr></tbody></table></div><div class="sales-pagination" id="sales-pagination"></div></section>
<div class="sales-export-footnote">O faturamento e o ticket médio consideram somente vendas com status Confirmada. Os status disponíveis no banco são carregados para os filtros.</div>
</div>
<div class="modal hidden" id="sale-details-modal"><div class="modal-card sale-details-card"><button class="modal-close" id="sale-details-close" aria-label="Fechar">×</button><div id="sale-details-content"><div class="sales-detail-loading">Carregando detalhes da venda…</div></div></div></div>
<div class="modal hidden" id="sale-cancel-modal"><div class="modal-card sale-cancel-card"><button class="modal-close" id="sale-cancel-close" aria-label="Fechar">×</button><span class="eyebrow">Ação irreversível</span><h2>Cancelar venda</h2><p>Informe o motivo. A venda será marcada como cancelada e a ação ficará registrada no histórico.</p><form id="sale-cancel-form"><label for="sale-cancel-reason">Motivo do cancelamento</label><textarea id="sale-cancel-reason" maxlength="2000" required rows="4" placeholder="Descreva o motivo"></textarea><div id="sale-cancel-feedback" role="status"></div><div class="sale-cancel-actions"><button type="button" class="sales-clear" id="sale-cancel-back">Voltar</button><button type="submit" class="sale-cancel-confirm">Confirmar cancelamento</button></div></form></div></div>`,profile);
document.querySelector('#logout').onclick=async()=>{await supabase.auth.signOut();location.href='login.html';};
const search=document.querySelector('#sales-search'),statusFilter=document.querySelector('#sales-status'),paymentFilter=document.querySelector('#sales-payment'),sellerFilter=document.querySelector('#sales-seller'),dateFrom=document.querySelector('#sales-date-from'),dateTo=document.querySelector('#sales-date-to'),minTotal=document.querySelector('#sales-min-total'),maxTotal=document.querySelector('#sales-max-total'),tbody=document.querySelector('#sales-rows'),feedback=document.querySelector('#sales-feedback'),modal=document.querySelector('#sale-details-modal');
const readFilters=()=>({search:search.value,status:statusFilter.value,paymentMethod:paymentFilter.value,seller:sellerFilter.value,dateFrom:dateFrom.value,dateTo:dateTo.value,minTotal:minTotal.value,maxTotal:maxTotal.value,sortBy:state.sortBy,sortDirection:state.sortDirection});
const activeFilters=()=>{const chips=[];if(search.value.trim())chips.push(`Busca: ${esc(search.value.trim())}`);if(statusFilter.value)chips.push(`Status: ${esc(statusFilter.selectedOptions[0].textContent)}`);if(paymentFilter.value)chips.push(`Pagamento: ${esc(paymentFilter.selectedOptions[0].textContent)}`);if(sellerFilter.value)chips.push(`Vendedor: ${esc(sellerFilter.selectedOptions[0].textContent)}`);if(dateFrom.value)chips.push(`De: ${esc(dateFrom.value)}`);if(dateTo.value)chips.push(`Até: ${esc(dateTo.value)}`);if(minTotal.value)chips.push(`Mínimo: ${money(minTotal.value)}`);if(maxTotal.value)chips.push(`Máximo: ${money(maxTotal.value)}`);document.querySelector('#sales-filter-summary').innerHTML=chips.map(chip=>`<span class="sales-filter-chip">${chip}</span>`).join('');};
const drawPagination=()=>{const pages=Math.ceil(state.total/state.pageSize),first=state.total?(state.page-1)*state.pageSize+1:0,last=Math.min(state.page*state.pageSize,state.total);const from=Math.max(1,Math.min(state.page-2,pages-4)),to=Math.min(pages,from+4);let numbers='';for(let n=from;n<=to;n++)numbers+=`<button data-sales-page="${n}" class="${n===state.page?'active':''}" aria-current="${n===state.page?'page':'false'}">${n}</button>`;document.querySelector('#sales-pagination').innerHTML=`<span>Exibindo ${first}–${last} de ${state.total.toLocaleString('pt-BR')} vendas</span><div class="sales-page-controls"><label>Por página<select id="sales-page-size">${pageSizeOptions.map(size=>`<option value="${size}" ${size===state.pageSize?'selected':''}>${size}</option>`).join('')}</select></label><div class="sales-page-nav"><button data-sales-page="${Math.max(1,state.page-1)}" ${state.page<=1?'disabled':''}>Anterior</button>${numbers}<button data-sales-page="${Math.min(Math.max(pages,1),state.page+1)}" ${state.page>=pages?'disabled':''}>Próxima</button></div></div>`;};
const render=()=>{const stats=state.stats;document.querySelector('#sales-stats').innerHTML=[['Vendas registradas',stats?Number(stats.total).toLocaleString('pt-BR'):'—','total','Registros com os filtros atuais'],['Faturamento confirmado',stats?money(stats.confirmed_revenue):'—','revenue','Somente vendas confirmadas'],['Pendentes',stats?Number(stats.pending_count).toLocaleString('pt-BR'):'—','pending','Status pendente não existe no schema'],['Ticket médio',stats?money(stats.average_ticket):'—','ticket','Média das vendas confirmadas']].map(([label,value,kind,note])=>`<div class="sales-stat ${kind}"><span>${label}</span><strong>${value}</strong><small>${note}</small></div>`).join('');document.querySelector('#sales-total-label').textContent=state.loading?'Carregando vendas…':`${state.total.toLocaleString('pt-BR')} venda(s) encontrada(s)`;activeFilters();document.querySelectorAll('[data-sales-sort]').forEach(button=>{const active=button.dataset.salesSort===state.sortBy;button.querySelector('span').textContent=active?(state.sortDirection==='asc'?'↑':'↓'):'';button.parentElement.setAttribute('aria-sort',active?(state.sortDirection==='asc'?'ascending':'descending'):'none');});if(state.loading)tbody.innerHTML='<tr><td colspan="8" class="sales-state"><span class="sales-spinner"></span>Carregando vendas…</td></tr>';else if(state.error)tbody.innerHTML=`<tr><td colspan="8" class="sales-state error"><strong>Não foi possível carregar as vendas.</strong><span>${esc(state.error)}</span><button type="button" data-sales-retry>Tentar novamente</button></td></tr>`;else if(!state.total)tbody.innerHTML=`<tr><td colspan="8" class="sales-state"><strong>${hasFilters()?'Nenhum resultado encontrado':'Nenhuma venda cadastrada'}</strong><span>${hasFilters()?'Altere os filtros ou faça uma nova pesquisa.':'As vendas registradas aparecerão aqui.'}</span>${hasFilters()?'<button type="button" data-sales-clear-empty>Limpar filtros</button>':''}</td></tr>`;else tbody.innerHTML=state.items.map(s=>`<tr><td><span class="sale-code">${esc(s.code||s.id)}</span><small class="sale-secondary">${esc(s.id)}</small></td><td><strong class="sale-customer">${esc(s.customer_name||'—')}</strong><small class="sale-secondary">${esc(s.customer_email||s.customer_phone||'Contato não informado')}</small></td><td><strong class="sale-seller">${esc(s.seller_name||'—')}</strong><small class="sale-secondary">${esc(s.seller_role==='VENDEDOR'?'Vendedor':s.seller_role==='ADMINISTRADOR'?'Administrador':'Responsável')}</small></td><td class="sales-amount">${money(s.total)}</td><td>${esc(s.payment_name||'—')}</td><td><span class="sale-status-badge ${statusClass(s.status)}">${esc(statusText(s.status))}</span></td><td><time datetime="${esc(s.created_at)}">${formatDate(s.created_at)}</time></td><td><button type="button" class="sale-view-button" data-sale-view="${esc(s.id)}">Detalhes</button></td></tr>`).join('');drawPagination();feedback.className=`sales-feedback ${optionsError?'error':''}`;feedback.textContent=optionsError;};
const hasFilters=()=>Boolean(search.value.trim()||statusFilter.value||paymentFilter.value||sellerFilter.value||dateFrom.value||dateTo.value||minTotal.value||maxTotal.value);
const load=async()=>{const requestId=++state.requestId;state.loading=true;state.error='';render();try{const result=await getSalesAdminPage({...readFilters(),page:state.page,pageSize:state.pageSize});if(requestId!==state.requestId)return;state.items=result.items||[];state.total=Number(result.total||0);state.stats=result.stats||null;const lastPage=Math.max(1,Math.ceil(state.total/state.pageSize));if(state.page>lastPage){state.page=lastPage;return load();}}catch(error){if(requestId!==state.requestId)return;state.items=[];state.total=0;state.stats=null;state.error=error.message||'Confira sua conexão e tente novamente.';}finally{if(requestId===state.requestId){state.loading=false;render();}}};
const validateFilters=()=>{if(dateFrom.value&&dateTo.value&&dateFrom.value>dateTo.value){feedback.className='sales-feedback error';feedback.textContent='A data inicial deve ser anterior à data final.';return false;}if(minTotal.value&&maxTotal.value&&Number(minTotal.value)>Number(maxTotal.value)){feedback.className='sales-feedback error';feedback.textContent='O valor mínimo não pode ser maior que o valor máximo.';return false;}return true;};
const applyFilters=()=>{if(!validateFilters())return;state.page=1;load();};
const clearFilters=()=>{search.value='';statusFilter.value='';paymentFilter.value='';sellerFilter.value='';dateFrom.value='';dateTo.value='';minTotal.value='';maxTotal.value='';state.page=1;state.sortBy='created_at';state.sortDirection='desc';clearTimeout(searchTimer);load();};
const detailHtml=sale=>{const customer=sale.customer||{},seller=sale.seller||{},payment=sale.payment_method||{};const itemRows=(sale.items||[]).map(item=>`<tr><td><strong>${esc(item.name)}</strong><small class="sale-secondary">${esc(item.sku||'SKU não informado')}</small>${item.color_name?`<small class="sale-secondary">Cor: ${esc(item.color_name)}${Number(item.color_additional_price)>0?` · adicional ${money(item.color_additional_price)}`:''}</small>`:''}</td><td>${Number(item.quantity)}</td><td>${money(item.unit_price)}</td><td>${money(item.discount)}</td><td>${money(item.total)}</td></tr>`).join('');return `<div class="sale-detail-head"><span class="eyebrow">Detalhes da venda</span><h2>${esc(sale.code||sale.id)}</h2><span class="sale-status-badge ${statusClass(sale.status)}">${esc(statusText(sale.status))}</span>${sale.status==='CONFIRMADA'?`<button type="button" class="sale-cancel-trigger" data-sale-cancel="${esc(sale.id)}">Cancelar venda</button>`:''}</div><section class="sale-detail-section"><h3>Identificação da venda</h3><dl class="sale-detail-grid"><div><dt>Código</dt><dd>${esc(sale.code||'—')}</dd></div><div><dt>Identificador</dt><dd>${esc(sale.id)}</dd></div><div><dt>Data e hora</dt><dd>${formatDate(sale.created_at)}</dd></div><div><dt>Status atual</dt><dd>${esc(statusText(sale.status))}</dd></div></dl></section><section class="sale-detail-section"><h3>Dados do cliente</h3><dl class="sale-detail-grid"><div><dt>Nome</dt><dd>${esc(customer.name||'—')}</dd></div><div><dt>E-mail</dt><dd>${esc(customer.email||'Não informado')}</dd></div><div><dt>Telefone</dt><dd>${esc(customer.phone||'Não informado')}</dd></div><div><dt>WhatsApp</dt><dd>${esc(customer.whatsapp||'Não informado')}</dd></div></dl></section><section class="sale-detail-section"><h3>Informações comerciais</h3><dl class="sale-detail-grid"><div><dt>Vendedor responsável</dt><dd>${esc(seller.name||'Não informado')}</dd></div><div><dt>Forma de pagamento</dt><dd>${esc(payment.name||'Não informada')}</dd></div><div><dt>Subtotal</dt><dd>${money(sale.subtotal)}</dd></div><div><dt>Desconto total</dt><dd>${money(sale.discount)}</dd></div><div class="sale-detail-total"><dt>Total da venda</dt><dd>${money(sale.total)}</dd></div></dl></section><section class="sale-detail-section"><h3>Produtos e valores</h3>${itemRows?`<div class="sale-items-wrap"><table class="sale-items-table"><thead><tr><th>Produto</th><th>Qtd.</th><th>Valor unitário</th><th>Desconto do item</th><th>Total</th></tr></thead><tbody>${itemRows}</tbody></table></div>`:'<p class="sales-detail-empty">Não há itens disponíveis para esta venda.</p>'}</section><section class="sale-detail-section"><h3>Informações de pagamento</h3><dl class="sale-detail-grid"><div><dt>Forma</dt><dd>${esc(payment.name||'Não informada')}</dd></div><div><dt>ID da forma</dt><dd>${esc(payment.id||'Não disponível')}</dd></div><div class="sale-detail-wide"><dt>Identificador externo da transação</dt><dd>Não existe esse campo no cadastro atual.</dd></div></dl></section>${sale.cancelled_at||sale.cancelled_reason?`<section class="sale-detail-section sale-cancellation"><h3>Dados do cancelamento</h3><dl class="sale-detail-grid">${sale.cancelled_at?`<div><dt>Cancelada em</dt><dd>${formatDate(sale.cancelled_at)}</dd></div>`:''}${sale.cancelled_by?`<div><dt>Cancelada por</dt><dd>${esc(sale.cancelled_by)}</dd></div>`:''}${sale.cancelled_reason?`<div class="sale-detail-wide"><dt>Motivo</dt><dd>${esc(sale.cancelled_reason)}</dd></div>`:''}</dl></section>`:''}${(sale.history||[]).length?`<section class="sale-detail-section sale-history-section"><h3>Histórico</h3><ol class="sale-history-list">${sale.history.map(entry=>`<li><strong>${esc(statusText(entry.previous_status))} → ${esc(statusText(entry.new_status))}</strong><span>${formatDate(entry.created_at)} · ${esc(entry.changed_by||'Usuário indisponível')}</span><p>${esc(entry.reason)}</p></li>`).join('')}</ol></section>`:''}${sale.notes?`<section class="sale-detail-section"><h3>Observações registradas</h3><p class="sale-detail-notes">${esc(sale.notes)}</p></section>`:''}`;};
const showDetails=async id=>{const content=document.querySelector('#sale-details-content');content.innerHTML='<div class="sales-detail-loading"><span class="sales-spinner"></span>Carregando detalhes da venda…</div>';modal.classList.remove('hidden');try{const sale=await getSaleAdminDetails(id);content.innerHTML=detailHtml(sale);}catch(error){content.innerHTML=`<div class="sales-state error"><strong>Não foi possível carregar os detalhes.</strong><span>${esc(error.message||'Tente novamente.')}</span><button type="button" data-sale-details-retry="${esc(id)}">Tentar novamente</button></div>`;}};
const csvCell=value=>{const safe=String(value??'').replace(/^[=+\-@]/,match=>`'${match}`);return `"${safe.replace(/"/g,'""')}"`;};
const exportCsv=async button=>{if(state.loading)return;clearTimeout(searchTimer);if(!validateFilters())return;button.disabled=true;const prior=feedback.textContent;feedback.className='sales-feedback';feedback.textContent='Preparando CSV das vendas filtradas…';try{const filters=readFilters(),firstPage=await getSalesAdminPage({...filters,page:1,pageSize:100}),rows=[...(firstPage.items||[])],pages=Math.ceil(Number(firstPage.total||0)/100);for(let pageNumber=2;pageNumber<=pages;pageNumber++){const result=await getSalesAdminPage({...filters,page:pageNumber,pageSize:100});rows.push(...(result.items||[]));}const headers=['Código','Cliente','Vendedor','Total','Pagamento','Status','Data e hora'];const lines=[headers.map(csvCell).join(';'),...rows.map(s=>[s.code||s.id,s.customer_name,s.seller_name,Number(s.total||0).toFixed(2).replace('.',','),s.payment_name,statusText(s.status),formatDate(s.created_at)].map(csvCell).join(';'))];const blob=new Blob(['\ufeff'+lines.join('\r\n')],{type:'text/csv;charset=utf-8'}),url=URL.createObjectURL(blob),anchor=document.createElement('a');anchor.href=url;anchor.download=`${esc(brand.name)}-vendas-${new Date().toISOString().slice(0,10)}.csv`;anchor.click();setTimeout(()=>URL.revokeObjectURL(url),1000);feedback.className='sales-feedback';feedback.textContent=`CSV exportado com ${rows.length.toLocaleString('pt-BR')} vendas filtradas.`;}catch(error){feedback.className='sales-feedback error';feedback.textContent=error.message||'Não foi possível exportar as vendas.';}finally{button.disabled=false;if(!feedback.textContent)feedback.textContent=prior;}};
render();
search.addEventListener('input',()=>{clearTimeout(searchTimer);searchTimer=setTimeout(applyFilters,250);});
[statusFilter,paymentFilter,sellerFilter,dateFrom,dateTo,minTotal,maxTotal].forEach(control=>control.addEventListener('change',applyFilters));
[minTotal,maxTotal].forEach(control=>control.addEventListener('keydown',event=>{if(event.key==='Enter'){event.preventDefault();applyFilters();}}));
document.querySelector('#sales-clear').onclick=clearFilters;
document.querySelector('#sales-pagination').onclick=event=>{const button=event.target.closest('[data-sales-page]');if(!button||button.disabled)return;state.page=Number(button.dataset.salesPage);load();};
document.querySelector('#sales-pagination').onchange=event=>{if(event.target.id==='sales-page-size'){state.pageSize=Number(event.target.value);state.page=1;load();}};
document.querySelectorAll('[data-sales-sort]').forEach(button=>button.onclick=()=>{if(state.sortBy===button.dataset.salesSort)state.sortDirection=state.sortDirection==='asc'?'desc':'asc';else{state.sortBy=button.dataset.salesSort;state.sortDirection=state.sortBy==='created_at'?'desc':'asc';}state.page=1;load();});
tbody.onclick=event=>{if(event.target.closest('[data-sales-retry]'))load();if(event.target.closest('[data-sales-clear-empty]'))clearFilters();const view=event.target.closest('[data-sale-view]');if(view)showDetails(view.dataset.saleView);};
document.querySelector('#sale-details-content').onclick=event=>{const retry=event.target.closest('[data-sale-details-retry]');if(retry)showDetails(retry.dataset.saleDetailsRetry);const cancel=event.target.closest('[data-sale-cancel]');if(cancel){document.querySelector('#sale-cancel-form').dataset.saleId=cancel.dataset.saleCancel;document.querySelector('#sale-cancel-reason').value='';document.querySelector('#sale-cancel-feedback').textContent='';document.querySelector('#sale-cancel-feedback').className='';document.querySelector('#sale-cancel-modal').classList.remove('hidden');}};
const fetchFilteredSales=async()=>{const filters=readFilters(),first=await getSalesAdminPage({...filters,page:1,pageSize:100}),salesRows=[...(first.items||[])],pages=Math.ceil(Number(first.total||0)/100);for(let pageNumber=2;pageNumber<=pages;pageNumber++){const result=await getSalesAdminPage({...filters,page:pageNumber,pageSize:100});salesRows.push(...(result.items||[]));}return {rows:salesRows,stats:first.stats||null};};
const exportPdf=async button=>{if(state.loading||!validateFilters())return;const report=window.open('','_blank');if(!report){feedback.className='sales-feedback error';feedback.textContent='Permita pop-ups para gerar o relatório PDF.';return;}button.disabled=true;feedback.className='sales-feedback';feedback.textContent='Preparando relatório PDF…';try{const {rows:reportRows,stats}=await fetchFilteredSales(),filters=readFilters(),filterLabels=[];if(filters.search)filterLabels.push(`Busca: ${filters.search}`);if(filters.status)filterLabels.push(`Status: ${statusText(filters.status)}`);if(filters.paymentMethod)filterLabels.push(`Pagamento: ${paymentFilter.selectedOptions[0].textContent}`);if(filters.seller)filterLabels.push(`Vendedor: ${sellerFilter.selectedOptions[0].textContent}`);if(filters.dateFrom)filterLabels.push(`De: ${filters.dateFrom}`);if(filters.dateTo)filterLabels.push(`Até: ${filters.dateTo}`);if(filters.minTotal)filterLabels.push(`Valor mínimo: ${money(filters.minTotal)}`);if(filters.maxTotal)filterLabels.push(`Valor máximo: ${money(filters.maxTotal)}`);const rowsHtml=reportRows.map(sale=>`<tr><td>${esc(sale.code||sale.id)}</td><td><strong>${esc(sale.customer_name||'—')}</strong><small>${esc(sale.customer_email||sale.customer_phone||'')}</small></td><td>${esc(sale.seller_name||'—')}</td><td class="money">${money(sale.total)}</td><td>${esc(sale.payment_name||'—')}</td><td><b class="${statusClass(sale.status)}">${esc(statusText(sale.status))}</b></td><td>${esc(formatDate(sale.created_at))}</td></tr>`).join('');const brandName=esc(brand.name);report.document.open();report.document.write(`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Relatório Comercial - ${brandName}</title><style>@page{size:A4 portrait;margin:12mm}*{box-sizing:border-box}body{font:11px Arial,sans-serif;color:#17241f;margin:0}.top{display:flex;justify-content:space-between;border-bottom:3px solid #d9ff54;padding-bottom:13px;margin-bottom:15px}.brand{display:flex;align-items:center;gap:9px;font-size:23px;font-weight:800;letter-spacing:-1px}.brand img{width:34px;height:34px;object-fit:contain}.muted,small{color:#71807b}.generated{text-align:right;color:#71807b}.summary{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin:14px 0}.metric{border:1px solid #dce2dc;border-radius:5px;padding:10px 12px}.metric small{display:block;text-transform:uppercase;font-size:9px;letter-spacing:.08em}.metric strong{display:block;font-size:17px;margin-top:6px}.filters{background:#f3f5ef;border:1px solid #e2e7df;padding:9px 11px;margin:12px 0 15px}table{width:100%;table-layout:fixed;border-collapse:collapse;font-size:8px}thead{display:table-header-group}th{text-align:left;text-transform:uppercase;color:#637169;background:#f3f5f1;padding:9px 7px;border-bottom:1px solid #dce2dc}td{padding:7px 5px;border-bottom:1px solid #e8ece7;vertical-align:top;overflow-wrap:anywhere}th{padding:8px 5px;font-size:8px}td:nth-child(4){white-space:nowrap}tr{break-inside:avoid}td small{display:block;margin-top:3px}.money{text-align:right;white-space:nowrap}.confirmed{color:#347145}.cancelled{color:#a34d48}.footer{margin-top:14px;padding-top:8px;border-top:1px solid #dce2dc;color:#71807b;font-size:9px;display:flex;justify-content:space-between}.print{border:0;background:#14201d;color:white;padding:9px 14px;border-radius:4px;font-weight:bold;margin-bottom:12px}@media print{.print{display:none}}</style></head><body><button class="print" onclick="window.print()">Imprimir / Salvar como PDF</button><header class="top"><div><div class="brand"><img src="${brand.favicon}" alt="${brandName}"><span aria-hidden="true">${brandName}</span></div><div class="muted">Relatório de vendas</div></div><div class="generated">Gerado em ${esc(new Date().toLocaleString('pt-BR'))}</div></header><section class="summary"><div class="metric"><small>Vendas encontradas</small><strong>${reportRows.length.toLocaleString('pt-BR')}</strong></div><div class="metric"><small>Faturamento confirmado</small><strong>${money(stats?.confirmed_revenue||0)}</strong></div><div class="metric"><small>Ticket médio confirmado</small><strong>${money(stats?.average_ticket||0)}</strong></div></section><div class="filters"><strong>Filtros aplicados:</strong> ${filterLabels.length?filterLabels.map(esc).join(' · '):'Nenhum'}</div><table><thead><tr><th>Código</th><th>Cliente</th><th>Vendedor</th><th style="text-align:right">Total</th><th>Pagamento</th><th>Status</th><th>Data e hora</th></tr></thead><tbody>${rowsHtml||'<tr><td colspan="7">Nenhuma venda encontrada.</td></tr>'}</tbody></table><footer class="footer"><span>${brandName} · Relatório administrativo</span><span>${reportRows.length.toLocaleString('pt-BR')} registro(s)</span></footer></body></html>`);report.document.close();feedback.textContent=`Relatório preparado com ${reportRows.length.toLocaleString('pt-BR')} vendas. Escolha Imprimir / Salvar como PDF.`;}catch(error){report.close();feedback.className='sales-feedback error';feedback.textContent=error.message||'Não foi possível gerar o relatório PDF.';}finally{button.disabled=false;}};
document.querySelector('#sales-export-pdf').onclick=event=>exportPdf(event.currentTarget);
const cancelModal=document.querySelector('#sale-cancel-modal'),cancelForm=document.querySelector('#sale-cancel-form'),cancelFeedback=document.querySelector('#sale-cancel-feedback');
const closeCancel=()=>cancelModal.classList.add('hidden');document.querySelector('#sale-cancel-close').onclick=closeCancel;document.querySelector('#sale-cancel-back').onclick=closeCancel;cancelModal.addEventListener('click',event=>{if(event.target===cancelModal)closeCancel();});
cancelForm.onsubmit=async event=>{event.preventDefault();const reason=document.querySelector('#sale-cancel-reason').value.trim(),button=cancelForm.querySelector('[type="submit"]');if(!reason){cancelFeedback.textContent='Informe o motivo do cancelamento.';cancelFeedback.className='error';return;}button.disabled=true;cancelFeedback.textContent='Registrando cancelamento…';cancelFeedback.className='';try{const saleId=cancelForm.dataset.saleId,result=await cancelSale(saleId,reason);closeCancel();feedback.className='sales-feedback';feedback.textContent=`Venda cancelada. Histórico registrado em ${formatDate(result.created_at)}.`;await load();await showDetails(saleId);}catch(error){cancelFeedback.textContent=error.message||'Não foi possível cancelar a venda.';cancelFeedback.className='error';}finally{button.disabled=false;}};
document.querySelector('#sales-export').onclick=event=>exportCsv(event.currentTarget);
const closeDetails=()=>modal.classList.add('hidden');document.querySelector('#sale-details-close').onclick=closeDetails;modal.addEventListener('click',event=>{if(event.target===modal)closeDetails();});document.addEventListener('keydown',event=>{if(event.key==='Escape'&&!modal.classList.contains('hidden'))closeDetails();});
if(optionsError){feedback.className='sales-feedback error';feedback.textContent=optionsError;}
await load();
}
async function saleForm(){const {profile,user}=await requireProfile(),[customers,products,payments]=await Promise.all([getCustomers(),getAdminProducts(),getPaymentMethods()]);document.querySelector('#app').innerHTML=layout('Nova venda',`<div class="admin-content"><section class="panel"><form id="sale-form"><label>Cliente<select required name="customer_id"><option value="">Selecione um cliente</option>${customers.map(c=>`<option value="${c.id}">${esc(c.full_name)} — ${esc(c.phone)}</option>`).join('')}</select></label><label>Produto<select required name="product_id"><option value="">Selecione um produto</option>${products.filter(p=>p.stock>0).map(p=>`<option value="${p.id}" data-price="${p.price}" data-stock="${p.stock}">${esc(p.name)} — ${money(p.price)} (${p.stock} em estoque)</option>`).join('')}</select></label><div class="form-grid"><label>Quantidade<input required name="quantity" type="number" min="1" value="1"></label><label>Desconto<input name="discount" type="number" min="0" step="0.01" value="0"></label></div><label>Forma de pagamento<select required name="payment_method_id"><option value="">Selecione</option>${payments.map(p=>`<option value="${p.id}">${esc(p.name)}</option>`).join('')}</select></label><label>Observações<textarea name="notes"></textarea></label><button class="button button-dark">Confirmar venda <span>↗</span></button><div id="sale-message"></div></form></section></div>`,profile);document.querySelector('#logout').onclick=async()=>{await supabase.auth.signOut();location.href='login.html';};document.querySelector('#sale-form').onsubmit=async e=>{e.preventDefault();const form=e.target,d=Object.fromEntries(new FormData(form)),product=form.product_id.selectedOptions[0],out=document.querySelector('#sale-message');if(Number(d.quantity)>Number(product.dataset.stock)){out.textContent='Quantidade maior que o estoque disponível.';return;}out.textContent='Registrando venda…';try{await registerSale({customer_id:d.customer_id,seller_id:user.id,payment_method_id:d.payment_method_id,discount:d.discount,items:[{product_id:d.product_id,quantity:Number(d.quantity)}]});location.href='vendas.html';}catch(err){out.textContent=err.message||'Não foi possível registrar a venda.';}};}
async function settings(){const {profile}=await requireProfile(),all=await getSettings(),s=all.store||{};document.querySelector('#app').innerHTML=layout('Configurações',`<div class="admin-content"><section class="panel"><span class="eyebrow">Dados públicos</span><h3>Contato da loja</h3><form id="settings-form" class="form-grid"><label>Nome comercial<input name="name" value="${esc(s.name||brand.name)}"></label><label>WhatsApp<input name="whatsapp" value="${esc(s.whatsapp||'')}"></label><label>Telefone<input name="phone" value="${esc(s.phone||'')}"></label><label>E-mail<input name="email" value="${esc(s.email||'')}"></label><label>Endereço<input name="address" value="${esc(s.address||'')}"></label><label>Cidade<input name="city" value="${esc(s.city||'')}"></label><label>Estado<input name="state" value="${esc(s.state||'')}"></label><label>Instagram<input name="instagram" value="${esc(s.instagram||'')}"></label><button class="button button-dark">Salvar configurações <span>↗</span></button><div id="settings-message"></div></form></section></div>`,profile);document.querySelector('#logout').onclick=async()=>{await supabase.auth.signOut();location.href='login.html';};document.querySelector('#settings-form').onsubmit=async e=>{e.preventDefault();try{await saveSettings('store',Object.fromEntries(new FormData(e.target)));document.querySelector('#settings-message').textContent='Configurações salvas.';}catch(err){document.querySelector('#settings-message').textContent=err.message;}};}
async function masterData(kind){
const {profile}=await requireProfile(),label=kind==='categories'?'Categorias':'Marcas';
const state={page:1,pageSize:10,search:'',status:'',sortBy:'name',sortDirection:'asc',items:[],total:0,loading:false,error:'',requestId:0};let searchTimer;
document.querySelector('#app').innerHTML=layout(label,`<div class="admin-content admin-list-content"><div class="admin-list-heading"><div><span class="eyebrow">Cadastros</span><h1>${label}</h1></div><button class="button button-dark" id="new-master">+ Novo ${kind==='categories'?'categoria':'marca'}</button></div><section class="admin-list-filters"><label class="admin-list-search"><span>⌕</span><input id="master-search" type="search" placeholder="Buscar por nome, descrição ou ID"></label><label class="admin-list-filter">Status<select id="master-status"><option value="">Todos</option><option value="active">Ativo</option><option value="inactive">Inativo</option></select></label><button class="admin-list-clear" id="master-clear" type="button">Limpar filtros</button><div class="admin-list-chips" id="master-chips"></div></section><div class="admin-list-feedback" id="master-feedback" role="status"></div><section class="admin-list-panel"><div class="admin-list-table-wrap"><table class="admin-data-table"><thead><tr><th><button data-master-sort="name">Nome <span></span></button></th><th>Descrição</th><th><button data-master-sort="status">Status <span></span></button></th><th><button data-master-sort="created_at">Cadastro <span></span></button></th><th>Ações</th></tr></thead><tbody id="master-rows"></tbody></table></div><div class="admin-list-pagination" id="master-pagination"></div></section></div><div class="modal hidden" id="master-modal"><div class="modal-card"><button class="modal-close">×</button><h2 id="master-title">Novo cadastro</h2><form id="master-form"><input type="hidden" name="id"><input required name="name" placeholder="Nome"><textarea name="description" placeholder="Descrição"></textarea><label class="check"><input name="is_active" type="checkbox" checked> Ativo</label><button class="button button-dark">Salvar <span>↗</span></button><div id="master-message"></div></form></div></div>`,profile);
document.querySelector('#logout').onclick=async()=>{await supabase.auth.signOut();location.href='login.html';};
const search=document.querySelector('#master-search'),statusFilter=document.querySelector('#master-status'),rows=document.querySelector('#master-rows'),feedback=document.querySelector('#master-feedback'),pagination=document.querySelector('#master-pagination');
const filters=()=>({search:search.value,status:statusFilter.value,sortBy:state.sortBy,sortDirection:state.sortDirection,page:state.page,pageSize:state.pageSize});
const render=()=>{const chips=[];if(search.value.trim())chips.push(`Busca: ${esc(search.value.trim())}`);if(statusFilter.value)chips.push(`Status: ${esc(statusFilter.selectedOptions[0].textContent)}`);document.querySelector('#master-chips').innerHTML=chips.map(value=>`<span class="admin-list-chip">${value}</span>`).join('');feedback.textContent=state.loading?'Carregando registros…':state.error;feedback.classList.toggle('error',Boolean(state.error));document.querySelectorAll('[data-master-sort]').forEach(button=>{const active=button.dataset.masterSort===state.sortBy;button.querySelector('span').textContent=active?(state.sortDirection==='asc'?'↑':'↓'):'';button.parentElement.setAttribute('aria-sort',active?(state.sortDirection==='asc'?'ascending':'descending'):'none');});if(state.loading)rows.innerHTML=adminTableState(5,'Carregando registros…','');else if(state.error)rows.innerHTML=adminTableState(5,'Não foi possível carregar os registros.',esc(state.error),'<button data-master-retry type="button">Tentar novamente</button>');else if(!state.items.length)rows.innerHTML=adminTableState(5,(search.value.trim()||statusFilter.value)?'Nenhum resultado encontrado':`Nenhum cadastro de ${kind==='categories'?'categoria':'marca'}`,(search.value.trim()||statusFilter.value)?'Altere a pesquisa ou os filtros.':'Adicione um cadastro para começar.');else rows.innerHTML=state.items.map(item=>`<tr><td><strong>${esc(item.name)}</strong><small class="admin-list-secondary">${esc(item.id)}</small></td><td>${esc(item.description||'—')}</td><td>${status(item.is_active?'Ativo':'Inativo',item.is_active?'success':'warning')}</td><td>${formatLeadDate(item.created_at)}</td><td><button class="table-action" data-edit="${esc(item.id)}">Editar</button></td></tr>`).join('');pagination.innerHTML=adminPaginationMarkup('master',state.total,state.page,state.pageSize);};
const load=async()=>{const requestId=++state.requestId;state.loading=true;state.error='';render();try{const result=await getMasterDataPage(kind,filters());if(requestId!==state.requestId)return;state.items=result.items;state.total=result.total;const lastPage=Math.max(1,Math.ceil(state.total/state.pageSize));if(state.page>lastPage){state.page=lastPage;return load();}}catch(error){if(requestId!==state.requestId)return;state.items=[];state.total=0;state.error=error.message||'Tente novamente.';}finally{if(requestId===state.requestId){state.loading=false;render();}}};
bindAdminPagination(pagination,'master',state,load);
search.oninput=()=>{clearTimeout(searchTimer);state.page=1;searchTimer=setTimeout(load,250);};statusFilter.onchange=()=>{clearTimeout(searchTimer);state.page=1;load();};
document.querySelector('#master-clear').onclick=()=>{clearTimeout(searchTimer);search.value='';statusFilter.value='';state.page=1;load();};
document.querySelectorAll('[data-master-sort]').forEach(button=>button.onclick=()=>{if(state.sortBy===button.dataset.masterSort)state.sortDirection=state.sortDirection==='asc'?'desc':'asc';else{state.sortBy=button.dataset.masterSort;state.sortDirection=button.dataset.masterSort==='created_at'?'desc':'asc';}state.page=1;load();});
const modal=document.querySelector('#master-modal'),form=document.querySelector('#master-form');document.querySelector('#new-master').onclick=()=>{form.reset();form.id.value='';form.is_active.checked=true;document.querySelector('#master-title').textContent=`Nova ${kind==='categories'?'categoria':'marca'}`;document.querySelector('#master-message').textContent='';modal.classList.remove('hidden');};document.querySelector('.modal-close').onclick=()=>modal.classList.add('hidden');rows.onclick=event=>{if(event.target.closest('[data-master-retry]'))load();const edit=event.target.closest('[data-edit]');if(!edit)return;const item=state.items.find(value=>value.id===edit.dataset.edit);if(!item)return;form.id.value=item.id;form.name.value=item.name;form.description.value=item.description||'';form.is_active.checked=item.is_active;document.querySelector('#master-title').textContent=`Editar ${kind==='categories'?'categoria':'marca'}`;modal.classList.remove('hidden');};form.onsubmit=async event=>{event.preventDefault();const button=form.querySelector('[type="submit"]'),message=document.querySelector('#master-message'),data=Object.fromEntries(new FormData(form));data.is_active=form.is_active.checked;if(!data.id)delete data.id;button.disabled=true;message.textContent='Salvando…';try{const result=await supabase.from(kind).upsert(data);if(result.error)throw result.error;modal.classList.add('hidden');state.page=1;await load();}catch(error){message.textContent=error.message||'Não foi possível salvar o cadastro.';}finally{button.disabled=false;}};
await load();
}
async function payments(){
const {profile}=await requireProfile();
const state={page:1,pageSize:10,search:'',status:'',sortBy:'name',sortDirection:'asc',items:[],total:0,loading:false,error:'',requestId:0};let searchTimer;
document.querySelector('#app').innerHTML=layout('Formas de pagamento',`<div class="admin-content admin-list-content"><div class="admin-list-heading"><div><span class="eyebrow">Configuração comercial</span><h1>Formas de pagamento</h1></div><button class="button button-dark" id="new-payment">+ Nova forma</button></div><section class="admin-list-filters"><label class="admin-list-search"><span>⌕</span><input id="payment-search" type="search" placeholder="Buscar por nome ou identificador"></label><label class="admin-list-filter">Status<select id="payment-status"><option value="">Todos</option><option value="active">Ativa</option><option value="inactive">Inativa</option></select></label><button class="admin-list-clear" id="payment-clear" type="button">Limpar filtros</button><div class="admin-list-chips" id="payment-chips"></div></section><div class="admin-list-feedback" id="payment-feedback" role="status"></div><section class="admin-list-panel"><div class="admin-list-table-wrap"><table class="admin-data-table"><thead><tr><th><button data-payment-sort="name">Nome <span></span></button></th><th><button data-payment-sort="status">Status <span></span></button></th><th>Ações</th></tr></thead><tbody id="payment-rows"></tbody></table></div><div class="admin-list-pagination" id="payment-pagination"></div></section></div><div class="modal hidden" id="payment-modal"><div class="modal-card"><button class="modal-close">×</button><h2 id="payment-modal-title">Forma de pagamento</h2><form id="payment-form"><input type="hidden" name="id"><input required name="name" placeholder="Ex.: PIX"><label class="check"><input name="is_active" type="checkbox" checked> Ativa</label><button class="button button-dark">Salvar <span>↗</span></button><div id="payment-message"></div></form></div></div>`,profile);
document.querySelector('#logout').onclick=async()=>{await supabase.auth.signOut();location.href='login.html';};
const search=document.querySelector('#payment-search'),statusFilter=document.querySelector('#payment-status'),rows=document.querySelector('#payment-rows'),feedback=document.querySelector('#payment-feedback'),pagination=document.querySelector('#payment-pagination');
const filters=()=>({search:search.value,status:statusFilter.value,sortBy:state.sortBy,sortDirection:state.sortDirection,page:state.page,pageSize:state.pageSize});
const render=()=>{const chips=[];if(search.value.trim())chips.push(`Busca: ${esc(search.value.trim())}`);if(statusFilter.value)chips.push(`Status: ${esc(statusFilter.selectedOptions[0].textContent)}`);document.querySelector('#payment-chips').innerHTML=chips.map(value=>`<span class="admin-list-chip">${value}</span>`).join('');feedback.textContent=state.loading?'Carregando formas de pagamento…':state.error;feedback.classList.toggle('error',Boolean(state.error));document.querySelectorAll('[data-payment-sort]').forEach(button=>{const active=button.dataset.paymentSort===state.sortBy;button.querySelector('span').textContent=active?(state.sortDirection==='asc'?'↑':'↓'):'';button.parentElement.setAttribute('aria-sort',active?(state.sortDirection==='asc'?'ascending':'descending'):'none');});if(state.loading)rows.innerHTML=adminTableState(3,'Carregando formas de pagamento…','');else if(state.error)rows.innerHTML=adminTableState(3,'Não foi possível carregar as formas de pagamento.',esc(state.error),'<button data-payment-retry type="button">Tentar novamente</button>');else if(!state.items.length)rows.innerHTML=adminTableState(3,(search.value.trim()||statusFilter.value)?'Nenhum resultado encontrado':'Nenhuma forma cadastrada',(search.value.trim()||statusFilter.value)?'Altere a pesquisa ou os filtros.':'Cadastre uma forma de pagamento para começar.');else rows.innerHTML=state.items.map(method=>`<tr><td><strong>${esc(method.name)}</strong><small class="admin-list-secondary">${esc(method.id)}</small></td><td>${status(method.is_active?'Ativa':'Inativa',method.is_active?'success':'warning')}</td><td><button class="table-action" data-payment="${esc(method.id)}">Editar</button></td></tr>`).join('');pagination.innerHTML=adminPaginationMarkup('payment',state.total,state.page,state.pageSize);};
const load=async()=>{const requestId=++state.requestId;state.loading=true;state.error='';render();try{const result=await getAdminPaymentMethodsPage(filters());if(requestId!==state.requestId)return;state.items=result.items;state.total=result.total;const lastPage=Math.max(1,Math.ceil(state.total/state.pageSize));if(state.page>lastPage){state.page=lastPage;return load();}}catch(error){if(requestId!==state.requestId)return;state.items=[];state.total=0;state.error=error.message||'Tente novamente.';}finally{if(requestId===state.requestId){state.loading=false;render();}}};
bindAdminPagination(pagination,'payment',state,load);search.oninput=()=>{clearTimeout(searchTimer);state.page=1;searchTimer=setTimeout(load,250);};statusFilter.onchange=()=>{clearTimeout(searchTimer);state.page=1;load();};document.querySelector('#payment-clear').onclick=()=>{clearTimeout(searchTimer);search.value='';statusFilter.value='';state.page=1;load();};
document.querySelectorAll('[data-payment-sort]').forEach(button=>button.onclick=()=>{if(state.sortBy===button.dataset.paymentSort)state.sortDirection=state.sortDirection==='asc'?'desc':'asc';else{state.sortBy=button.dataset.paymentSort;state.sortDirection='asc';}state.page=1;load();});
const modal=document.querySelector('#payment-modal'),form=document.querySelector('#payment-form');document.querySelector('#new-payment').onclick=()=>{form.reset();form.id.value='';form.is_active.checked=true;document.querySelector('#payment-modal-title').textContent='Nova forma de pagamento';document.querySelector('#payment-message').textContent='';modal.classList.remove('hidden');};document.querySelector('.modal-close').onclick=()=>modal.classList.add('hidden');rows.onclick=event=>{if(event.target.closest('[data-payment-retry]'))load();const edit=event.target.closest('[data-payment]');if(!edit)return;const method=state.items.find(item=>item.id===edit.dataset.payment);if(!method)return;form.id.value=method.id;form.name.value=method.name;form.is_active.checked=method.is_active;document.querySelector('#payment-modal-title').textContent='Editar forma de pagamento';document.querySelector('#payment-message').textContent='';modal.classList.remove('hidden');};form.onsubmit=async event=>{event.preventDefault();const button=form.querySelector('[type="submit"]'),message=document.querySelector('#payment-message'),data=Object.fromEntries(new FormData(form));data.is_active=form.is_active.checked;if(!data.id)delete data.id;button.disabled=true;message.textContent='Salvando…';try{const result=await supabase.from('payment_methods').upsert(data);if(result.error)throw result.error;modal.classList.add('hidden');state.page=1;await load();}catch(error){message.textContent=error.message||'Não foi possível salvar a forma de pagamento.';}finally{button.disabled=false;}};
await load();
}
async function inventory() {
const { profile } = await requireProfile();
let options = { categories: [], brands: [] };
try {
options = await getInventoryOptions();
} catch {}
const state = {
page: 1,
pageSize: 10,
items: [],
total: 0,
stats: null,
loading: false,
error: '',
requestId: 0
};
let timer;
const optionsHtml = items =>
items.map(item =>
`<option value="${esc(item.id)}">${esc(item.name)}</option>`
).join('');
document.querySelector('#app').innerHTML = layout(
'Estoque',
`
<main class="admin-content inventory-content">
<div class="inventory-intro">
<div>
<span class="eyebrow">Controle operacional</span>
<h1>Estoque</h1>
<p>Acompanhe saldos, registre movimentações e consulte o histórico.</p>
</div>
</div>
<section class="inventory-stats" id="inv-stats"></section>
<section class="inventory-filters">
<label class="inventory-search">
<span>⌕</span>
<input id="inv-search" type="search"
placeholder="Buscar por nome, SKU ou identificador">
</label>
<label class="inventory-filter">
Categoria
<select id="inv-category">
<option value="">Todas</option>
${optionsHtml(options.categories || [])}
</select>
</label>
<label class="inventory-filter">
Marca
<select id="inv-brand">
<option value="">Todas</option>
${optionsHtml(options.brands || [])}
</select>
</label>
<label class="inventory-filter">
Situação
<select id="inv-status">
<option value="TODOS">Todas</option>
<option value="NORMAL">Normal</option>
<option value="BAIXO">Estoque baixo</option>
<option value="ZERADO">Sem estoque</option>
</select>
</label>
<label class="inventory-filter">
Ordenar
<select id="inv-sort">
<option value="name_asc">Nome</option>
<option value="sku_asc">SKU</option>
<option value="quantity_asc">Saldo crescente</option>
<option value="quantity_desc">Saldo decrescente</option>
<option value="minimum_asc">Estoque mínimo</option>
</select>
</label>
<button class="inventory-clear" id="inv-clear" type="button">
Limpar filtros
</button>
<div class="inventory-filter-summary" id="inv-chips"></div>
</section>
<div class="inventory-feedback" id="inv-feedback" role="status"></div>
<section class="inventory-table-panel">
<div class="inventory-table-wrap">
<table class="inventory-table">
<thead>
<tr>
<th>Produto</th>
<th>SKU</th>
<th>Saldo</th>
<th>Mínimo</th>
<th>Situação</th>
<th>Ações</th>
</tr>
</thead>
<tbody id="inv-rows"></tbody>
</table>
</div>
<div class="inventory-pagination" id="inv-pagination"></div>
</section>
</main>
`,
profile
);
document.querySelector('#logout').onclick = async () => {
await supabase.auth.signOut();
location.href = 'login.html';
};
const search = document.querySelector('#inv-search');
const category = document.querySelector('#inv-category');
const brandFilter = document.querySelector('#inv-brand');
const statusFilter = document.querySelector('#inv-status');
const sort = document.querySelector('#inv-sort');
const rows = document.querySelector('#inv-rows');
const feedback = document.querySelector('#inv-feedback');
const pagination = document.querySelector('#inv-pagination');
const filters = () => ({
search: search.value,
category: category.value,
brand: brandFilter.value,
status: statusFilter.value,
sort: sort.value,
page: state.page,
pageSize: state.pageSize
});
const render = () => {
const s = state.stats || {};
document.querySelector('#inv-stats').innerHTML = [
['Produtos cadastrados', s.products ?? '—', ''],
['Unidades em estoque', s.units ?? '—', 'units'],
['Estoque baixo', s.low ?? '—', 'low'],
['Sem estoque', s.zero ?? '—', 'zero']
].map(([label, value, cls]) => `
<article class="inventory-stat ${cls}">
<span>${label}</span>
<strong>${value}</strong>
</article>
`).join('');
if (state.loading) {
rows.innerHTML = `
<tr>
<td colspan="6" class="inventory-state">
Carregando estoque…
</td>
</tr>
`;
} else if (state.error) {
rows.innerHTML = `
<tr>
<td colspan="6" class="inventory-state error">
<strong>Não foi possível carregar o estoque</strong>
<span>${esc(state.error)}</span>
<button data-inv-retry type="button">Tentar novamente</button>
</td>
</tr>
`;
} else if (!state.items.length) {
rows.innerHTML = `
<tr>
<td colspan="6" class="inventory-state">
<strong>Nenhum resultado encontrado</strong>
</td>
</tr>
`;
} else {
rows.innerHTML = state.items.map(p => {
const level =
Number(p.quantity) === 0
? 'zero'
: Number(p.quantity) <= Number(p.stock_minimum)
? 'low'
: 'normal';
return `
<tr>
<td>
<strong class="inventory-product-name">
${esc(p.name)}
</strong>
<small class="inventory-product-meta">
${esc(p.category_name || '—')}
</small>
</td>
<td>${esc(p.sku || '—')}</td>
<td>
<strong class="inventory-quantity ${level}">
${Number(p.quantity)}
</strong>
</td>
<td>
<div class="inventory-minimum-edit">
<input
aria-label="Estoque mínimo"
type="number"
min="0"
step="1"
inputmode="numeric"
value="${Number(p.stock_minimum)}"
data-minimum="${esc(p.id)}"
>
<button
type="button"
class="inventory-minimum-save"
data-save-minimum="${esc(p.id)}"
>
<span aria-hidden="true">✓</span>
Salvar
</button>
</div>
</td>
<td>
<span class="inventory-badge ${level}">
${
level === 'zero'
? 'Zerado'
: level === 'low'
? 'Estoque baixo'
: 'Normal'
}
</span>
</td>
<td>
<div class="inventory-actions">
<button data-move="${esc(p.id)}">Movimentar</button>
<button data-history="${esc(p.id)}">Histórico</button>
</div>
</td>
</tr>
`;
}).join('');
}
pagination.innerHTML = adminPaginationMarkup(
'inventory',
state.total,
state.page,
state.pageSize
);
};
const load = async () => {
const id = ++state.requestId;
state.loading = true;
state.error = '';
render();
try {
const result = await getInventoryPage(filters());
if (id !== state.requestId) return;
state.items = result.items || [];
state.total = Number(result.total || 0);
state.stats = result.stats || null;
} catch (error) {
if (id !== state.requestId) return;
state.items = [];
state.total = 0;
state.stats = null;
state.error = error.message || 'Tente novamente.';
} finally {
if (id === state.requestId) {
state.loading = false;
render();
}
}
};
bindAdminPagination(pagination, 'inventory', state, load);
search.oninput = () => {
clearTimeout(timer);
state.page = 1;
timer = setTimeout(load, 250);
};
[category, brandFilter, statusFilter, sort].forEach(control => {
control.onchange = () => {
state.page = 1;
load();
};
});
document.querySelector('#inv-clear').onclick = () => {
search.value = '';
category.value = '';
brandFilter.value = '';
statusFilter.value = 'TODOS';
sort.value = 'name_asc';
state.page = 1;
load();
};
rows.onclick = async event => {
if (event.target.closest('[data-inv-retry]')) {
return load();
}
// Atualizar estoque mínimo
const save = event.target.closest('[data-save-minimum]');
if (save) {
const productId = save.dataset.saveMinimum;
const input = rows.querySelector(
`[data-minimum="${productId}"]`
);
const value = Number(input.value);
if (!Number.isInteger(value) || value < 0) {
feedback.textContent =
'Informe um mínimo inteiro igual ou maior que zero.';
return;
}
save.disabled = true;
feedback.classList.remove('error');
feedback.textContent = 'Salvando estoque mínimo…';
try {
await updateStockMinimum(productId, value);
feedback.textContent = 'Estoque mínimo atualizado.';
await load();
} catch (error) {
feedback.textContent =
error.message || 'Falha ao atualizar o mínimo.';
feedback.classList.add('error');
save.disabled = false;
}
return;
}
// Movimentação de estoque
const move = event.target.closest('[data-move]');
if (move) {
const operation = prompt(
'Operação: ENTRADA, SAIDA ou AJUSTE'
);
if (!operation) return;
const type = operation.trim().toUpperCase();
if (!['ENTRADA', 'SAIDA', 'AJUSTE'].includes(type)) {
return alert('Operação inválida.');
}
const quantity = Number(
prompt(
type === 'AJUSTE'
? 'Novo saldo físico'
: 'Quantidade'
)
);
const reason = prompt('Motivo obrigatório');
if (
!Number.isInteger(quantity) ||
quantity < 0 ||
!reason?.trim()
) {
return alert('Quantidade ou motivo inválido.');
}
try {
await manageInventory({
productId: move.dataset.move,
operation: type,
quantity,
reason: reason.trim(),
requestId: crypto.randomUUID()
});
feedback.textContent = 'Movimentação registrada.';
await load();
} catch (error) {
feedback.textContent =
error.message || 'Falha ao movimentar estoque.';
feedback.classList.add('error');
}
return;
}
// Histórico de movimentações
const history = event.target.closest('[data-history]');
if (history) {
try {
const result = await getInventoryHistory(
history.dataset.history,
{
page: 1,
pageSize: 10
}
);
alert(
(result.items || []).map(item =>
`${new Date(item.created_at).toLocaleString('pt-BR')} · ${item.movement_type} · ${item.quantity} · ${item.balance_before} → ${item.balance_after} · ${item.reason}`
).join('\n') || 'Nenhuma movimentação.'
);
} catch (error) {
alert(error.message || 'Falha ao carregar histórico.');
}
}
};
await load();
}
async function dashboard(){
const {profile}=await requireProfile();
let options={categories:[],brands:[]},optionsError='';try{options=await getInventoryOptions();}catch(error){optionsError=error.message||'Não foi possível carregar os filtros.';}
const state={page:1,pageSize:10,search:'',category:'',brand:'',status:'TODOS',sort:'name_asc',items:[],total:0,stats:null,loading:false,error:'',requestId:0};let searchTimer;
const optionsHtml=items=>items.map(item=>`<option value="${esc(item.id)}">${esc(item.name)}</option>`).join('');
document.querySelector('#app').innerHTML=layout('Dashboard',`<div class="admin-content admin-list-content dashboard-list-content"><div class="admin-list-heading"><div><span class="eyebrow">Visão geral</span><h1>Dashboard</h1></div><a class="admin-list-link" href="produtos.html">Gerenciar produtos ↗</a></div><div class="stat-grid" id="dashboard-stats"><div class="stat-card accent"><span>Produtos</span><strong>—</strong><small>Nos filtros atuais</small></div><div class="stat-card"><span>Disponíveis</span><strong>—</strong><small>Com saldo maior que zero</small></div><div class="stat-card"><span>Estoque total</span><strong>—</strong><small>Unidades cadastradas</small></div><div class="stat-card"><span>Estoque baixo</span><strong>—</strong><small>No limite do mínimo definido</small></div></div><section class="admin-list-filters"><label class="admin-list-search"><span>⌕</span><input id="dashboard-search" type="search" placeholder="Buscar produto por nome, SKU ou ID"></label><label class="admin-list-filter">Categoria<select id="dashboard-category"><option value="">Todas</option>${optionsHtml(options.categories||[])}</select></label><label class="admin-list-filter">Marca<select id="dashboard-brand"><option value="">Todas</option>${optionsHtml(options.brands||[])}</select></label><label class="admin-list-filter">Estoque<select id="dashboard-status"><option value="TODOS">Todos</option><option value="NORMAL">Normal</option><option value="BAIXO">Estoque baixo</option><option value="ZERADO">Sem estoque</option></select></label><label class="admin-list-filter">Ordenar<select id="dashboard-sort"><option value="name_asc">Nome</option><option value="quantity_desc">Saldo decrescente</option><option value="quantity_asc">Saldo crescente</option><option value="sku_asc">SKU</option></select></label><button class="admin-list-clear" id="dashboard-clear" type="button">Limpar filtros</button><div class="admin-list-chips" id="dashboard-chips"></div></section><div class="admin-list-feedback" id="dashboard-feedback" role="status"></div><section class="admin-list-panel"><div class="admin-list-panel-heading"><h3>Inventário atual</h3><a href="estoque.html">Abrir estoque completo ↗</a></div><div class="admin-list-table-wrap"><table class="admin-data-table"><thead><tr><th>Produto</th><th>Categoria</th><th>Saldo</th><th>Mínimo</th><th>Situação</th></tr></thead><tbody id="dashboard-rows"></tbody></table></div><div class="admin-list-pagination" id="dashboard-pagination"></div></section></div>`,profile);
document.querySelector('#logout').onclick=async()=>{await supabase.auth.signOut();location.href='login.html';};
const search=document.querySelector('#dashboard-search'),category=document.querySelector('#dashboard-category'),brandFilter=document.querySelector('#dashboard-brand'),statusFilter=document.querySelector('#dashboard-status'),sort=document.querySelector('#dashboard-sort'),rows=document.querySelector('#dashboard-rows'),feedback=document.querySelector('#dashboard-feedback'),pagination=document.querySelector('#dashboard-pagination');
const filters=()=>({search:search.value,category:category.value,brand:brandFilter.value,status:statusFilter.value,sort:sort.value,page:state.page,pageSize:state.pageSize});
const render=()=>{const stats=state.stats;document.querySelector('#dashboard-stats').innerHTML=[['Produtos',stats?.products??'—','Nos filtros atuais'],['Disponíveis',stats?Number(stats.products-stats.zero):'—','Com saldo maior que zero'],['Estoque total',stats?Number(stats.units).toLocaleString('pt-BR'):'—','Unidades cadastradas'],['Estoque baixo',stats?Number(stats.low).toLocaleString('pt-BR'):'—','No limite do mínimo definido']].map(([label,value,note],index)=>`<div class="stat-card ${index===0?'accent':''}"><span>${label}</span><strong>${value}</strong><small>${note}</small></div>`).join('');const chips=[];if(search.value.trim())chips.push(`Busca: ${esc(search.value.trim())}`);if(category.value)chips.push(`Categoria: ${esc(category.selectedOptions[0].textContent)}`);if(brandFilter.value)chips.push(`Marca: ${esc(brandFilter.selectedOptions[0].textContent)}`);if(statusFilter.value!=='TODOS')chips.push(`Estoque: ${esc(statusFilter.selectedOptions[0].textContent)}`);document.querySelector('#dashboard-chips').innerHTML=chips.map(value=>`<span class="admin-list-chip">${value}</span>`).join('');feedback.textContent=state.loading?'Carregando inventário…':state.error||optionsError;feedback.classList.toggle('error',Boolean(state.error||optionsError));if(state.loading)rows.innerHTML=adminTableState(5,'Carregando inventário…','');else if(state.error)rows.innerHTML=adminTableState(5,'Não foi possível carregar o inventário.',esc(state.error),'<button type="button" data-dashboard-retry>Tentar novamente</button>');else if(!state.items.length)rows.innerHTML=adminTableState(5,(search.value.trim()||category.value||brandFilter.value||statusFilter.value!=='TODOS')?'Nenhum resultado encontrado':'Nenhum produto cadastrado',(search.value.trim()||category.value||brandFilter.value||statusFilter.value!=='TODOS')?'Altere a pesquisa ou os filtros.':'Cadastre produtos para acompanhar o estoque.');else rows.innerHTML=state.items.map(item=>`<tr><td><strong>${esc(item.name)}</strong><small class="admin-list-secondary">${esc(item.sku)}</small></td><td>${esc(item.category_name||'—')}</td><td><strong>${Number(item.quantity)}</strong></td><td>${Number(item.stock_minimum)}</td><td>${status(item.quantity===0?'Zerado':item.quantity<=item.stock_minimum?'Estoque baixo':'Normal',item.quantity===0?'warning':item.quantity<=item.stock_minimum?'warning':'success')}</td></tr>`).join('');pagination.innerHTML=adminPaginationMarkup('dashboard',state.total,state.page,state.pageSize);};
const load=async()=>{const requestId=++state.requestId;state.loading=true;state.error='';render();try{const result=await getInventoryPage(filters());if(requestId!==state.requestId)return;state.items=result.items||[];state.total=Number(result.total||0);state.stats=result.stats||null;const lastPage=Math.max(1,Math.ceil(state.total/state.pageSize));if(state.page>lastPage){state.page=lastPage;return load();}}catch(error){if(requestId!==state.requestId)return;state.items=[];state.total=0;state.stats=null;state.error=error.message||'Tente novamente.';}finally{if(requestId===state.requestId){state.loading=false;render();}}};
bindAdminPagination(pagination,'dashboard',state,load);search.oninput=()=>{clearTimeout(searchTimer);state.page=1;searchTimer=setTimeout(load,250);};[category,brandFilter,statusFilter,sort].forEach(control=>control.onchange=()=>{clearTimeout(searchTimer);state.page=1;load();});document.querySelector('#dashboard-clear').onclick=()=>{clearTimeout(searchTimer);search.value='';category.value='';brandFilter.value='';statusFilter.value='TODOS';sort.value='name_asc';state.page=1;load();};rows.onclick=event=>{if(event.target.closest('[data-dashboard-retry]'))load();};await load();
}
({login:adminLogin,dashboard,products,'products-admin':products,leads,'leads-admin':leads,customers,'customers-admin':customers,sales,'sales-admin':sales,saleForm:saleFormStyled,'sale-form-admin':saleFormStyled,settings,'settings-admin':settings,inventory,'inventory-admin':inventory,payments,'payments-admin':payments,masterData,'categories-admin':()=>masterData('categories'),'brands-admin':()=>masterData('brands')}[page]||adminLogin)();
function enhanceProductImageEditor() {
const input = document.querySelector('#product-form input[name="images"]');
if (!input || input.dataset.enhanced) return;
input.dataset.enhanced = 'true';
const label = input.closest('label');
label.classList.add('image-upload-field');
const preview = document.createElement('div');
preview.id = 'product-image-preview';
preview.innerHTML = '<span>Nenhuma imagem selecionada. A primeira imagem escolhida será a principal.</span>';
label.insertBefore(preview, input);
input.addEventListener('change', () => {
const file = input.files?.[0];
if (!file) return;
preview.innerHTML = `<img src="${URL.createObjectURL(file)}" alt="Pré-visualização do produto"><span>${input.files.length} imagem(ns) selecionada(s). A primeira será a principal.</span>`;
});
}
const productImageObserver = new MutationObserver(enhanceProductImageEditor);
productImageObserver.observe(document.body, { childList: true, subtree: true });
let productImagesToRemove = new Set();
let primaryProductImageId = null;
function setupProductImageManager() {
const form = document.querySelector('#product-form');
if (!form || form.dataset.galleryEnhanced) return;
const urlField = form.elements.image_urls;
if (!urlField) return;
form.dataset.galleryEnhanced = 'true';
const urlLabel = urlField.closest('label');
urlField.hidden = true;
const gallery = document.createElement('section');
gallery.className = 'product-image-manager';
gallery.innerHTML = '<h3>Imagens atuais</h3><div class="product-image-manager-list" id="product-image-manager-list"></div><button type="button" class="table-action" id="add-product-image-url">+ Adicionar URL externa</button><div class="product-image-url-list" id="product-image-url-list"></div><small>Adicione quantas URLs quiser, uma por campo. Para remover uma imagem atual, use Remover. Você também pode selecionar vários arquivos abaixo.</small>';
urlLabel.parentNode.insertBefore(gallery, urlLabel);
urlLabel.hidden = true;
const addUrl = () => {
const row = document.createElement('div');
row.className = 'product-image-url-row';
const input = document.createElement('input');
input.type = 'text'; input.inputMode = 'url'; input.autocomplete = 'url'; input.className = 'product-image-url'; input.placeholder = 'https://exemplo.com/imagem.webp';
const remove = document.createElement('button');
remove.type = 'button'; remove.className = 'table-action danger'; remove.textContent = 'Remover URL';
remove.onclick = () => row.remove();
input.addEventListener('keydown', event => {
if (event.key === 'Enter') { event.preventDefault(); addUrl(); }
});
input.addEventListener('paste', event => {
const pasted = event.clipboardData?.getData('text') || '';
const pastedUrls = pasted.split(/\r?\n/).map(value => value.trim()).filter(Boolean);
if (pastedUrls.length < 2) return;
event.preventDefault();
input.value = pastedUrls.shift();
for (const url of pastedUrls) addUrl().value = url;
});
row.append(input, remove);
gallery.querySelector('#product-image-url-list').append(row);
input.focus();
};
gallery.querySelector('#add-product-image-url').onclick = addUrl;
form.addUrlField = addUrl;
const addSpec = form.querySelector('#add-product-spec');
if (addSpec) addSpec.onclick = () => addProductSpecificationRow();
}
function addProductSpecificationRow(label = '', value = '') {
const list = document.querySelector('#product-spec-list');
if (!list) return;
const row = document.createElement('div');
row.className = 'product-spec-row';
const labelInput = document.createElement('input');
labelInput.className = 'product-spec-label'; labelInput.placeholder = 'Característica (ex.: Potência nominal)'; labelInput.value = label;
const valueInput = document.createElement('input');
valueInput.className = 'product-spec-value'; valueInput.placeholder = 'Valor (ex.: 5.500 W)'; valueInput.value = value;
const remove = document.createElement('button');
remove.type = 'button'; remove.className = 'table-action danger'; remove.textContent = 'Remover'; remove.onclick = () => row.remove();
row.append(labelInput, valueInput, remove);
list.append(row);
}
function renderProductSpecifications(specifications) {
const list = document.querySelector('#product-spec-list');
if (!list) return;
list.replaceChildren();
const entries = (specifications || []).map(spec => [spec.label, spec.value]);
const defaults = [['Autonomia', ''], ['Velocidade máxima', ''], ['Bateria', ''], ['Tempo de recarga', '']];
for (const [label, value] of (entries.length ? entries : defaults)) addProductSpecificationRow(label, value);
}
function renderProductColors(colors = []) {
const list = document.querySelector('#product-color-list');
if (!list) return;
list.replaceChildren();
for (const color of colors) addProductColorRow(color);
}
function addProductColorRow(color = {}) {
const list = document.querySelector('#product-color-list');
if (!list) return;
const row = document.createElement('div');
row.className = 'product-color-row';
if (color.id) row.dataset.colorId = color.id;
row.innerHTML = `<label>Nome<input class="product-color-name" required maxlength="80" placeholder="Ex.: Preto"></label><label>Cor<input class="product-color-hex" type="color" value="#333333" aria-label="Código hexadecimal da cor"></label><label>Imagem (URL)<input class="product-color-image" type="url" placeholder="https://exemplo.com/cor.jpg"></label><label>Adicional (R$)<input class="product-color-price" type="number" min="0" step="0.01" value="0"></label><label class="product-color-enabled"><input class="product-color-active" type="checkbox" checked> Ativa</label><div class="product-color-actions"><button type="button" class="table-action product-color-up" aria-label="Mover cor para cima">↑</button><button type="button" class="table-action product-color-down" aria-label="Mover cor para baixo">↓</button><button type="button" class="table-action danger product-color-remove">Remover</button></div>`;
row.querySelector('.product-color-name').value = color.name || '';
row.querySelector('.product-color-hex').value = /^#[0-9a-f]{6}$/i.test(color.hex_code || '') ? color.hex_code : '#333333';
row.querySelector('.product-color-image').value = color.image_url || '';
row.querySelector('.product-color-price').value = Number(color.additional_price || 0);
row.querySelector('.product-color-active').checked = color.is_active !== false;
list.append(row);
}
function renderProductImageManager(images) {
setupProductImageManager();
const list = document.querySelector('#product-image-manager-list');
if (!list) return;
productImagesToRemove = new Set();
primaryProductImageId = images.find(image => image.is_primary)?.id || images[0]?.id || null;
list.replaceChildren();
document.querySelector('#product-image-url-list')?.replaceChildren();
for (const image of images) {
const card = document.createElement('div'); card.className = 'product-image-manager-card'; card.dataset.imageId = image.id;
const preview = document.createElement('img'); preview.src = image.public_url; preview.alt = 'Imagem cadastrada';
const actions = document.createElement('div');
const cover = document.createElement('button'); cover.type = 'button'; cover.className = 'table-action'; cover.textContent = image.id === primaryProductImageId ? 'Imagem de capa' : 'Definir como capa';
cover.onclick = () => { primaryProductImageId = image.id; list.querySelectorAll('.product-image-manager-card .table-action:not(.danger)').forEach(button => button.textContent = 'Definir como capa'); cover.textContent = 'Imagem de capa'; };
const remove = document.createElement('button'); remove.type = 'button'; remove.className = 'table-action danger'; remove.textContent = 'Remover';
remove.onclick = () => { productImagesToRemove.add(image.id); card.remove(); if (primaryProductImageId === image.id) primaryProductImageId = list.querySelector('.product-image-manager-card')?.dataset.imageId || null; };
actions.append(cover, remove);
const source = document.createElement('small'); source.textContent = image.storage_path ? 'Arquivo enviado' : 'URL externa';
card.append(preview, source, actions); list.append(card);
}
}
const productGalleryObserver = new MutationObserver(setupProductImageManager);
productGalleryObserver.observe(document.body, { childList: true, subtree: true });
document.addEventListener('click', event => {
if (!event.target.closest('[data-edit]')) return;
setTimeout(() => {
const rowImage = event.target.closest('tr')?.querySelector('img');
const preview = document.querySelector('#product-image-preview');
const input = document.querySelector('#product-form input[name="images"]');
if (rowImage && preview && input && !input.files?.length) {
preview.innerHTML = `<img src="${rowImage.src}" alt="Imagem atual do produto"><span>Imagem atual. Escolha outro arquivo para substituir a principal.</span>`;
}
}, 0);
});
// Checkout compacto para a tela de Nova venda.
async function saleFormStyled() {
const { profile, user } = await requireProfile();
const [customers, products, payments] = await Promise.all([getCustomers(), getAdminProducts(), getPaymentMethods()]);
const available = products.filter(product => Number(product.stock) > 0);
document.querySelector('#app').innerHTML = layout('Nova venda', `<div class="admin-content sale-page">
<div class="sale-intro"><div><span class="eyebrow">PDV · Nova operação</span><h1>Fechar venda</h1></div><p>Selecione o cliente, adicione um produto e confirme o pagamento.</p></div>
<form id="sale-form" class="sale-layout"><div class="sale-workspace">
<section class="sale-card sale-section"><div class="sale-step"><span class="sale-number">01</span><div><h3>Cliente</h3><p>Quem está comprando?</p></div></div><div class="sale-section-content"><select required name="customer_id" aria-label="Selecionar cliente"><option value="">Selecionar cliente</option>${customers.map(customer => `<option value="${esc(customer.id)}">${esc(customer.full_name)} — ${esc(customer.phone)}</option>`).join('')}</select><a href="clientes.html" class="inline-link">+ Cadastrar cliente</a></div></section>
<section class="sale-card sale-section"><div class="sale-step"><span class="sale-number">02</span><div><h3>Produtos</h3><p>${available.length} produto(s) disponíveis em estoque</p></div></div><div class="sale-section-content">
<label class="sale-product-search"><span aria-hidden="true">⌕</span><input id="sale-product-search" type="search" placeholder="Buscar por nome, modelo ou SKU..." autocomplete="off"><kbd>⌕</kbd></label>
<div id="sale-product-results" class="sale-product-results" role="listbox" aria-label="Resultados de produtos"><span class="sale-search-hint">Digite para localizar um produto.</span></div>
<div id="sale-selected-product" class="sale-selected-product" hidden></div><div id="sale-color-selection" class="sale-color-selection" hidden><label>Cor do produto<select id="sale-color" aria-label="Selecionar cor do produto"></select></label></div><input type="hidden" name="product_id" id="sale-product">
<div class="sale-fields"><label>Quantidade<input required name="quantity" id="sale-quantity" type="number" min="1" value="1"></label><label>Desconto (R$)<input name="discount" id="sale-discount" type="number" min="0" step="0.01" value="0"></label></div>
</div></section>
<section class="sale-card sale-section"><div class="sale-step"><span class="sale-number">03</span><div><h3>Pagamento</h3><p>Como a venda será paga?</p></div></div><div class="sale-section-content"><select required name="payment_method_id" aria-label="Forma de pagamento"><option value="">Selecionar forma de pagamento</option>${payments.map(payment => `<option value="${esc(payment.id)}">${esc(payment.name)}</option>`).join('')}</select><textarea name="notes" placeholder="Observação (opcional)" rows="2"></textarea></div></section>
<div id="sale-message" class="sale-message" role="status"></div>
</div><aside class="sale-summary"><div class="sale-summary-heading"><span class="eyebrow">Resumo</span><span id="summary-count" class="sale-summary-count">0 itens</span></div><div class="summary-product"><span id="summary-name">Nenhum produto adicionado</span><small id="summary-stock">Busque um produto para começar</small></div><div class="summary-lines"><div><span>Subtotal</span><strong id="summary-subtotal">${money(0)}</strong></div><div><span>Desconto</span><strong id="summary-discount">${money(0)}</strong></div></div><div class="summary-total"><span>Total da venda</span><strong id="summary-total">${money(0)}</strong></div><button class="button button-dark" type="submit">Finalizar venda <span>↗</span></button><a class="cancel-link" href="vendas.html">Cancelar</a></aside></form></div>`, profile);
document.querySelector('#logout').onclick = async () => { await supabase.auth.signOut(); location.href = 'login.html'; };
const form = document.querySelector('#sale-form'), search = document.querySelector('#sale-product-search'), results = document.querySelector('#sale-product-results');
const selectedBox = document.querySelector('#sale-selected-product'), productInput = document.querySelector('#sale-product');
const colorBox = document.querySelector('#sale-color-selection'), colorSelect = document.querySelector('#sale-color');
const quantity = document.querySelector('#sale-quantity'), discount = document.querySelector('#sale-discount');
let selected = null;
const displaySalePrice = value => value == null ? 'Preço sob consulta' : money(value);
const productBasePrice = product => {
const promotional = Number(product.promotional_price), normal = Number(product.price);
return Number.isFinite(promotional) && promotional > 0 ? promotional : Number.isFinite(normal) && normal > 0 ? normal : null;
};
const renderSelectedProduct = () => {
if (!selected) return;
selected.price = selected.basePrice == null ? null : selected.basePrice + Number(selected.color?.additional_price || 0);
selectedBox.innerHTML = `<div><strong>${esc(selected.name)}</strong><small>${selected.color?`Cor: ${esc(selected.color.name)} · `:''}${displaySalePrice(selected.price)} por unidade${Number(selected.color?.additional_price||0)>0?` (inclui adicional de ${money(selected.color.additional_price)})`:''} · ${selected.stock} disponíveis</small></div><button type="button" id="sale-change-product">Trocar</button>`;
updateSummary();
};
const updateSummary = () => {
const qty = Math.max(1, Number(quantity.value || 1)), disc = Math.max(0, Number(discount.value || 0));
const subtotal = selected?.price != null ? Number(selected.price) * qty : 0;
document.querySelector('#summary-name').textContent = selected ? `${selected.name}${selected.color?` — ${selected.color.name}`:''}` : 'Nenhum produto adicionado';
document.querySelector('#summary-stock').textContent = selected ? `${selected.sku || selected.model || 'Produto'} · ${selected.stock} em estoque${selected.color&&Number(selected.color.additional_price)>0?` · adicional ${money(selected.color.additional_price)}`:''}` : 'Busque um produto para começar';
document.querySelector('#summary-count').textContent = selected ? `${qty} ${qty === 1 ? 'item' : 'itens'}` : '0 itens';
document.querySelector('#summary-subtotal').textContent = selected && selected.price == null ? 'Preço sob consulta' : money(subtotal);
document.querySelector('#summary-discount').textContent = money(disc);
document.querySelector('#summary-total').textContent = selected && selected.price == null ? 'Preço sob consulta' : money(Math.max(0, subtotal - disc));
};
const renderResults = value => {
const term = value.trim().toLocaleLowerCase('pt-BR');
if (!term) { results.innerHTML = '<span class="sale-search-hint">Digite para localizar um produto.</span>'; return; }
const matches = available.filter(product => `${product.name} ${product.model || ''} ${product.sku || ''} ${product.category || ''}`.toLocaleLowerCase('pt-BR').includes(term)).slice(0, 8);
results.innerHTML = matches.length ? matches.map(product => `<button type="button" class="sale-product-result" role="option" data-product-id="${esc(product.id)}"><span class="sale-result-main"><strong>${esc(product.name)}</strong><small>${esc(product.sku || product.model || product.category || 'Produto')}</small></span><span class="sale-result-stock">${product.stock} un.</span><strong class="sale-result-price">${displaySalePrice(productBasePrice(product))}</strong></button>`).join('') : '<span class="sale-search-hint">Nenhum produto encontrado com esse termo.</span>';
};
search.oninput = () => renderResults(search.value);
results.onclick = async event => {
const option = event.target.closest('[data-product-id]'); if (!option) return;
const product = available.find(item => String(item.id) === option.dataset.productId); if (!product) return;
const output = document.querySelector('#sale-message');
option.disabled = true;
try {
const colors = await getProductColors(product.id);
selected = { ...product, basePrice: productBasePrice(product), colors, color: colors[0] || null };
colorSelect.innerHTML = colors.map(color => `<option value="${esc(color.id)}">${esc(color.name)}${Number(color.additional_price)>0?` — adicional ${money(color.additional_price)}`:''}</option>`).join('');
colorBox.hidden = colors.length === 0;
colorSelect.required = colors.length > 0;
if (selected.basePrice == null) output.textContent = 'Este produto não tem preço cadastrado; a venda não poderá ser registrada.';
else output.textContent = '';
} catch (error) {
output.textContent = error.message || 'Não foi possível carregar as cores do produto.';
option.disabled = false;
return;
}
productInput.value = selected.id; quantity.max = selected.stock; quantity.value = '1';
selectedBox.hidden = false;
renderSelectedProduct();
results.innerHTML = ''; search.value = ''; search.placeholder = 'Produto selecionado · buscar para trocar';
};
colorSelect.onchange = () => {
if (!selected) return;
selected.color = selected.colors.find(color => color.id === colorSelect.value) || null;
renderSelectedProduct();
};
selectedBox.onclick = event => {
if (!event.target.closest('#sale-change-product')) return;
selected = null; productInput.value = ''; quantity.max = ''; selectedBox.hidden = true; colorBox.hidden = true; colorSelect.required = false; colorSelect.replaceChildren();
search.placeholder = 'Buscar por nome, modelo ou SKU...'; search.focus(); updateSummary();
};
quantity.oninput = updateSummary; discount.oninput = updateSummary; updateSummary();
form.onsubmit = async event => {
event.preventDefault(); const data = Object.fromEntries(new FormData(form));
const output = document.querySelector('#sale-message'), submit = form.querySelector('[type="submit"]');
if (!selected) { output.textContent = 'Busque e selecione um produto.'; search.focus(); return; }
if (selected.basePrice == null) { output.textContent = 'Cadastre um preço para este produto antes de registrar a venda.'; return; }
if (Number(data.quantity) > Number(selected.stock)) { output.textContent = 'Quantidade maior que o estoque disponível.'; quantity.focus(); return; }
submit.disabled = true; output.textContent = 'Registrando venda…';
try { await registerSale({ customer_id: data.customer_id, seller_id: user.id, payment_method_id: data.payment_method_id, discount: data.discount, items: [{ product_id: data.product_id, product_color_id: selected.color?.id || null, quantity: Number(data.quantity) }] }); location.href = 'vendas.html'; }
catch (error) { output.textContent = error.message || 'Não foi possível registrar a venda.'; submit.disabled = false; }
};
}
