import { getCatalogProducts, getCatalogCategories, getFeaturedProducts, getProductById, getAdminProducts, getProductOptions, saveProduct, archiveProduct, createLead, getSettings } from './services/store.js';
import { brand, applyBranding } from './config/brand.js';

const page = document.body.dataset.page;
applyBranding(({home:null,catalog:'Modelos',product:'Produto',contact:'Contato'})[page]);
const money = n => n == null || !Number.isFinite(Number(n)) || Number(n) <= 0
  ? 'Preço sob consulta'
  : new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL',minimumFractionDigits:2,maximumFractionDigits:2}).format(Number(n));
const productMoney = p => money(p.promotional_price != null && Number(p.promotional_price) > 0 ? p.promotional_price : p.price);
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const normalizeWhatsApp = value => { const digits = String(value || '').replace(/\D/g, '').replace(/^0+/, ''); return digits.length === 10 || digits.length === 11 ? `55${digits}` : digits; };
let wa = '';
try { const publicSettings = await getSettings(); wa = normalizeWhatsApp(publicSettings.store?.whatsapp); } catch (_) { /* WhatsApp ficará indisponível até configurar o número da loja */ }
const nav = `<header class="site-header"><a class="brand" href="index.html"><span class="brand-mark"><img src="${brand.favicon}" alt="${esc(brand.name)}"></span><span>${esc(brand.name)}<small>${esc(brand.tagline)}</small></span></a><nav id="site-navigation"><a href="modelos.html">Modelos</a><a href="${page === 'home' ? '#manifesto' : 'index.html#manifesto'}">Manifesto</a><a href="contato.html">Contato</a></nav><a class="header-cta" href="contato.html">Fale com a gente <span>↗</span></a><button type="button" class="menu" aria-label="Abrir menu" aria-expanded="false" aria-controls="site-navigation">☰</button></header><button type="button" class="back-to-top" id="back-to-top" aria-label="Voltar ao topo" title="Voltar ao topo">↑</button>`;
const footer = `<footer><div><a class="brand" href="index.html"><span class="brand-mark"><img src="${brand.favicon}" alt="${esc(brand.name)}"></span><span>${esc(brand.name)}<small>${esc(brand.tagline)}</small></span></a><p>Mais cidade. Menos impacto.<br>O movimento começa agora.</p></div><div class="footer-links"><a href="modelos.html">Conheça os modelos</a><a href="contato.html">Fale com um especialista</a><a href="admin/login.html">Acesso administrativo</a></div><div class="footer-bottom"><span>© 2026 ${brand.name} Mobility</span><span>Feito para mover o futuro.</span></div></footer>`;
document.addEventListener('click', event => {
  if (event.target.closest('#back-to-top')) window.scrollTo({ top: 0, behavior: 'smooth' });
  const menuButton = event.target.closest('.site-header .menu');
  if (menuButton) {
    const navigation = document.querySelector('#site-navigation');
    const isOpen = navigation?.classList.toggle('menu-open') || false;
    menuButton.setAttribute('aria-expanded', String(isOpen));
    menuButton.setAttribute('aria-label', isOpen ? 'Fechar menu' : 'Abrir menu');
  } else if (event.target.closest('#site-navigation a')) {
    const navigation = document.querySelector('#site-navigation');
    navigation?.classList.remove('menu-open');
    const button = document.querySelector('.site-header .menu');
    button?.setAttribute('aria-expanded', 'false');
    button?.setAttribute('aria-label', 'Abrir menu');
  }
  const productLink = event.target.closest('a[data-product-id]');
  if (productLink?.dataset.productId) sessionStorage.setItem('voltzia:selected-product-id', productLink.dataset.productId);
});
const productCard = p => {
  // Build from the current page URL so the detail link works from both the
  // site root and any nested deployment path, while keeping the product ID.
  const productId = p.id ?? p.product_id;
  const detailUrl = new URL('produto.html', location.href);
  if (productId != null && String(productId).trim()) {
    detailUrl.searchParams.set('id', String(productId));
  }
  const rangeInfo = p.range && p.range !== '—'
    ? `${esc(p.range)} de autonomia`
    : 'Consulte disponibilidade e condições';

  return `<article class="product-card">
    <a href="${esc(detailUrl.href)}" class="product-image ${p.accent || ''}" data-product-id="${esc(productId)}">
      <img src="${esc(p.image)}" alt="${esc(p.name)}" loading="lazy" decoding="async">
      <span class="pill">${esc(p.category)}</span>
      <span class="arrow">↗</span>
    </a>
    <div class="product-meta">
      <div>
        <h3>${esc(p.name)}</h3>
      <span>${esc(p.model)} · ${rangeInfo}</span>
      </div>
      <strong>${money(p.price)}</strong>
    </div>
  </article>`;
};

function showCatalogError() {
  document.querySelector('#app').innerHTML = `${nav}<main class="page-shell"><h1>Catálogo temporariamente indisponível</h1><p>Não foi possível carregar os produtos. Confira sua conexão e tente novamente.</p><button class="button button-dark" type="button" onclick="location.reload()">Tentar novamente <span>↻</span></button></main>${footer}`;
}

async function home(){ let ps; try { ps=await getFeaturedProducts(3); } catch(error) { console.error('Falha ao carregar catálogo.',error); showCatalogError(); return; } const featured=ps[1]||ps[0]; const productsMarkup=ps.length?ps.map(productCard).join(''):'<p class="muted">Nenhum modelo publicado ainda. Cadastre e publique produtos no Supabase.</p>'; document.querySelector('#app').innerHTML=`${nav}<main><section class="hero"><div class="hero-copy"><span class="eyebrow">A cidade em outra frequência</span><h1>Seu caminho.<br><em>Seu ritmo.</em><br>Sua energia.</h1><p>Motos elétricas pensadas para viver a cidade com mais liberdade, silêncio e inteligência.</p><a class="button button-light" href="modelos.html">Explorar modelos <span>↗</span></a></div><div class="hero-bike"><div class="hero-orbit"></div>${featured?`<img src="${featured.image}" alt="Moto elétrica ${featured.name}">`:'<div class="hero-placeholder">${esc(brand.name)}</div>'}</div><div class="hero-note">01 <span>—</span> movimento sem ruído</div></section><section class="marquee"><span>ENERGIA QUE SE MOVE</span><span>ENERGIA QUE SE MOVE</span><span>ENERGIA QUE SE MOVE</span></section><section class="intro section" id="manifesto"><div class="section-kicker">01 / manifesto</div><div><h2>A mobilidade mudou.<br><em>Você também pode.</em></h2><p>Não é só sobre trocar combustível por bateria. É sobre trocar pressa por presença, ruído por leveza e rotina por possibilidade.</p><a class="text-link" href="contato.html">Conheça a ${brand.name} <span>↗</span></a></div></section><section class="models section"><div class="section-head"><div><div class="section-kicker">02 / modelos</div><h2>Escolha seu<br><em>próximo movimento.</em></h2></div><a class="text-link" href="modelos.html">Ver todos os modelos <span>↗</span></a></div><div class="product-grid">${productsMarkup}</div></section><section class="impact"><div><span class="eyebrow">O futuro é mais leve</span><h2>Feita para a cidade.<br><em>Feita para você.</em></h2></div><div class="impact-stats"><div><strong>0</strong><span>emissões no trajeto</span></div><div><strong>100%</strong><span>energia inteligente</span></div><div><strong>∞</strong><span>novos caminhos</span></div></div></section></main>${footer}`; }

async function catalog() {
  const pageSize = 12;
  let offset = 0;
  let products = [];
  let totalCount = 0;
  let hasMore = false;
  let isLoading = false;
  let loadError = '';
  let requestVersion = 0;
  let activeRequestController = null;
  let availableOnly = false;
  document.querySelector('#app').innerHTML = `${nav}<main class="page-shell models-page"><section class="models-heading"><div><span class="eyebrow">Catálogo ${esc(brand.name)}</span><h1>Encontre sua<br><em>próxima elétrica.</em></h1></div><p>Explore a linha, compare os modelos e encontre a moto certa para o seu ritmo.</p></section><div class="models-toolbar"><label class="models-search"><span aria-hidden="true">⌕</span><input id="search" type="search" placeholder="Buscar por nome ou modelo" aria-label="Buscar por nome ou modelo"></label><select id="category" aria-label="Filtrar por categoria"><option value="">Todas as categorias</option></select><div class="models-availability"><button class="filter-toggle active" data-availability="all">Todos</button><button class="filter-toggle" data-availability="available">Em estoque</button></div></div><div class="models-results"><span id="catalog-count"></span><div class="catalog-grid" id="catalog-grid"></div><p class="models-empty hidden" id="catalog-empty">Nenhum modelo encontrado com esses filtros.</p><button class="button button-dark models-load-more hidden" id="load-more">Carregar mais modelos <span>↓</span></button></div></main>${footer}`;
  const search = document.querySelector('#search');
  const category = document.querySelector('#category');
  const grid = document.querySelector('#catalog-grid');
  const count = document.querySelector('#catalog-count');
  const loadMore = document.querySelector('#load-more');
  const render = () => {
    grid.innerHTML = products.map(productCard).join('');
    count.textContent = loadError || (totalCount ? `${products.length} de ${totalCount} modelos` : '');
    document.querySelector('#catalog-empty').classList.toggle('hidden', totalCount > 0);
    loadMore.classList.toggle('hidden', !hasMore);
    loadMore.disabled = isLoading;
    loadMore.innerHTML = isLoading ? 'Carregando…' : 'Carregar mais modelos <span>↓</span>';
  };
  const loadPage = async (reset = true) => {
    if (reset) activeRequestController?.abort();
    const controller = new AbortController();
    activeRequestController = controller;
    const version = reset ? ++requestVersion : requestVersion;
    if (reset) { offset = 0; products = []; totalCount = 0; hasMore = false; loadError = ''; }
    isLoading = true;
    render();
    try {
      const result = await getCatalogProducts({ offset, limit: pageSize, search: search.value.trim(), category: category.value, availableOnly, signal: controller.signal });
      if (version !== requestVersion) return;
      products = reset ? result.products : [...products, ...result.products];
      totalCount = result.count;
      hasMore = result.hasMore;
      loadError = '';
      offset += result.products.length;
    } catch (error) {
      if (version !== requestVersion) return;
      console.error('Falha ao carregar catálogo.', error);
      if (reset && !products.length) { showCatalogError(); return; }
      loadError = 'Não foi possível carregar mais modelos. Tente novamente.';
    } finally {
      if (version === requestVersion) { isLoading = false; activeRequestController = null; render(); }
    }
  };
  try {
    const categories = await getCatalogCategories();
    category.insertAdjacentHTML('beforeend', categories.map(name => `<option value="${esc(name)}">${esc(name)}</option>`).join(''));
    await loadPage();
  } catch (error) {
    console.error('Falha ao carregar catálogo.', error);
    showCatalogError();
    return;
  }
  let searchTimer;
  search.addEventListener('input', () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => loadPage(), 250);
  });
  category.addEventListener('change', () => { clearTimeout(searchTimer); loadPage(); });
  document.querySelectorAll('[data-availability]').forEach(button => button.addEventListener('click', () => {
    const nextAvailability = button.dataset.availability === 'available';
    if (availableOnly === nextAvailability) return;
    availableOnly = nextAvailability;
    document.querySelectorAll('[data-availability]').forEach(item => item.classList.toggle('active', item === button));
    clearTimeout(searchTimer);
    loadPage();
  }));
  loadMore.addEventListener('click', () => { if (!isLoading && hasMore) loadPage(false); });
}

async function product(){
  const params=new URLSearchParams(location.search);
  const requestedId=params.get('id')||sessionStorage.getItem('voltzia:selected-product-id');
  if(requestedId&&!params.has('id')){params.set('id',requestedId);history.replaceState(null,'',`${location.pathname}?${params}${location.hash}`);}
  sessionStorage.removeItem('voltzia:selected-product-id');
  let p=null;
  try{p=await getProductById(requestedId);}catch(error){console.error('Falha ao carregar o produto selecionado.',error);document.querySelector('#app').innerHTML=`${nav}<main class="page-shell"><h1>Não foi possível carregar o produto</h1><p>Verifique sua conexão e tente novamente.</p><a class="button button-dark" href="modelos.html">Voltar aos modelos</a></main>${footer}`;return;}
  if(!p){document.querySelector('#app').innerHTML=`${nav}<main class="page-shell"><h1>Produto não encontrado</h1><p>Este produto pode não estar publicado ou o link está inválido.</p><a class="button button-dark" href="modelos.html">Voltar aos modelos</a></main>${footer}`;return;}
  const colors=p.colors||[];
  const gallery=[...new Set([...(p.images?.length?p.images:[p.image]),...colors.map(color=>color.image_url)].filter(Boolean))];
  const consult='Consulte disponibilidade e condições';
  const range=p.range&&p.range!=='—'?p.range:consult;
  const speed=p.speed&&p.speed!=='—'?p.speed:consult;
  const specifications=Object.entries(p.specs||{});
  const colorStorageKey=`moby:selected-product-color:${p.id}`;
  const requestedColorId=params.get('color_id')||sessionStorage.getItem(colorStorageKey);
  let selectedColor=colors.find(color=>color.id===requestedColorId)||colors[0]||null;
  const basePrice=p.price!=null&&Number.isFinite(Number(p.price))&&Number(p.price)>0?Number(p.price):null;
  let selectedFinalPrice=basePrice;
  const colorMarkup=colors.length?`<section class="product-color-select" aria-label="Seleção de cor"><h3>Escolha uma cor</h3><div class="product-color-swatches" role="group" aria-label="Cores disponíveis">${colors.map(color=>{const hex=/^#[0-9a-f]{6}$/i.test(color.hex_code||'')?color.hex_code:'#cccccc';return `<button type="button" class="product-color-swatch" data-color-id="${esc(color.id)}" aria-label="${esc(color.name)}" aria-pressed="false" title="${esc(color.name)}" style="--swatch-color:${hex}"></button>`;}).join('')}</div><p class="product-color-selection"><span>Cor selecionada:</span> <strong id="selected-color-name"></strong></p><small class="product-color-extra" id="selected-color-extra"></small></section>`:'';
  document.querySelector('#app').innerHTML=`${nav}<main class="product-page"><a class="back-link" href="modelos.html">← Voltar para modelos</a><div class="product-layout"><div><div class="detail-image"><img id="product-main-image" src="${esc(selectedColor?.image_url||p.image)}" alt="${esc(p.name)}"><span class="image-label">${esc(p.model)}</span></div>${gallery.length>1?`<div class="product-thumbnails" aria-label="Imagens do produto">${gallery.map((url,index)=>`<button type="button" class="product-thumbnail ${url===(selectedColor?.image_url||p.image)?'active':''}" data-image="${esc(url)}" aria-label="Ver imagem ${index+1}"><img src="${esc(url)}" alt="${esc(p.name)} — imagem ${index+1}"></button>`).join('')}</div>`:''}</div><div class="detail-copy"><span class="eyebrow">${esc(p.category)} / ${esc(p.brand)}</span><h1>${esc(p.name)}<br><em>${esc(p.model)}</em></h1>${p.description?`<p class="lead">${esc(p.description)}</p>`:''}${colorMarkup}<div class="detail-price" id="detail-price">${money(basePrice)}${basePrice!=null?` <small>à vista</small>`:''}</div><div class="quick-specs"><div><strong>${esc(range)}</strong><span>autonomia</span></div><div><strong>${esc(speed)}</strong><span>velocidade máxima</span></div><div><strong>${(p.is_available??(p.stock>0))?'Disponível':'Indisponível'}</strong><span>em estoque</span></div></div><button class="button button-dark" id="interest">Tenho interesse nesta moto <span>↗</span></button><div class="specs"><h3>Parâmetros técnicos</h3>${specifications.length?specifications.map(([key,value])=>`<div><span>${esc(key)}</span><strong>${esc(value)}</strong></div>`).join(''):`<p>${consult}</p>`}</div></div></div></main>${footer}<div class="modal hidden" id="lead-modal"><div class="modal-card"><button class="modal-close">×</button><span class="eyebrow">Vamos conversar</span><h2>Seu próximo movimento começa aqui.</h2><p>Deixe seus dados e um especialista entra em contato.</p><form id="lead-form"><input name="name" placeholder="Nome completo" required><input name="phone" placeholder="WhatsApp" required><input name="email" type="email" placeholder="E-mail (opcional)"><textarea name="message" placeholder="Como podemos ajudar?"></textarea><button class="button button-dark">Enviar interesse <span>↗</span></button></form><div id="form-status"></div></div></div>`;
  const updateColorSelection=color=>{
    selectedColor=color;
    const extra=Number(color?.additional_price||0);
    const finalPrice=basePrice==null?null:basePrice+extra;
    selectedFinalPrice=finalPrice;
    document.querySelector('#detail-price').innerHTML=`${money(finalPrice)}${finalPrice!=null?` <small>à vista</small>`:''}`;
    const selectedName=document.querySelector('#selected-color-name');
    const selectedExtra=document.querySelector('#selected-color-extra');
    if(selectedName)selectedName.textContent=color?.name||'';
    if(selectedExtra)selectedExtra.textContent=extra>0?`Adicional: ${money(extra)}`:'';
    document.querySelectorAll('.product-color-swatch').forEach(button=>{const active=button.dataset.colorId===color?.id;button.classList.toggle('selected',active);button.setAttribute('aria-pressed',String(active));});
    const image=document.querySelector('#product-main-image');
    image.src=color?.image_url||p.image;
    document.querySelectorAll('.product-thumbnail').forEach(button=>button.classList.toggle('active',button.dataset.image===(color?.image_url||p.image)));
    if(color){sessionStorage.setItem(colorStorageKey,color.id);const next=new URL(location.href);next.searchParams.set('color_id',color.id);history.replaceState(null,'',next.href);}
    return finalPrice;
  };
  document.querySelectorAll('.product-thumbnail').forEach(button=>button.onclick=()=>{document.querySelector('#product-main-image').src=button.dataset.image;document.querySelectorAll('.product-thumbnail').forEach(item=>item.classList.toggle('active',item===button));});
  document.querySelectorAll('.product-color-swatch').forEach(button=>button.onclick=()=>{const color=colors.find(item=>item.id===button.dataset.colorId);if(color)updateColorSelection(color);});
  updateColorSelection(selectedColor);
  document.querySelector('#interest').onclick=()=>document.querySelector('#lead-modal').classList.remove('hidden');
  document.querySelector('.modal-close').onclick=()=>document.querySelector('#lead-modal').classList.add('hidden');
  document.querySelector('#lead-form').onsubmit=event=>submitLead(event,p,selectedColor,selectedFinalPrice);
}

async function submitLead(e,p,color=null,finalPrice=null){
  e.preventDefault();
  const form=e.target,status=document.querySelector('#form-status'),data=Object.fromEntries(new FormData(form));
  if(!wa){status.textContent='O WhatsApp da loja ainda não foi configurado. Informe o número em Configurações > WhatsApp.';return;}
  const whatsappTab=window.open('about:blank','_blank');
  status.textContent='Registrando seu interesse…';
  try {
    const colorDetails=color?`Cor: ${color.name}\nID da variação: ${color.id}\nAdicional da cor: ${money(color.additional_price)}\nPreço final: ${money(finalPrice)}`:`Preço final: ${money(finalPrice)}`;
    const result=await createLead({...data,product_id:p.id,product_name:p.name,color_id:color?.id||null,source:'website'});
    const id=result.code||result.id||'NOVO';
    const productUrl=new URL(location.href);
    productUrl.searchParams.set('id',String(p.id));
    if(color)productUrl.searchParams.set('color_id',String(color.id));
    const message=`Olá! Tenho interesse nesta moto.\n\nCliente: ${data.name}\nTelefone: ${data.phone}\nProduto: ${p.name}\nCódigo do produto: ${p.id}\n${colorDetails}\nAtendimento: ${id}\nMensagem: ${data.message||'-'}\n\nAcesse o produto:\n${productUrl.href}`;
    const whatsappUrl=`https://wa.me/${wa}?text=${encodeURIComponent(message)}`;
    status.innerHTML=`<strong>Interesse registrado.</strong><br>Seu atendimento é ${esc(id)}. <a href="${whatsappUrl}" target="_blank" rel="noopener">Abrir conversa no WhatsApp</a>`;
    if(whatsappTab)whatsappTab.location.href=whatsappUrl;
    form.reset();
  } catch(err) {
    if(whatsappTab)whatsappTab.close();
    status.textContent=err.message||'Não foi possível registrar agora. Tente novamente.';
    console.error(err);
  }
}

function contact(){ document.querySelector('#app').innerHTML=`${nav}<main class="page-shell contact-page"><div class="page-heading"><div><span class="eyebrow">Fale com a ${brand.name}</span><h1>Vamos tirar<br><em>isso do papel.</em></h1></div><p>Quer saber qual modelo combina com a sua rotina? Fale com um especialista.</p></div><div class="contact-grid"><div class="contact-aside"><span>WhatsApp</span><a href="https://wa.me/${wa}">(11) 99999-9999 ↗</a><span>Atendimento</span><p>Segunda a sexta<br>9h às 18h</p></div><form class="contact-form" id="contact-form"><label>Nome completo<input required name="name" placeholder="Como podemos te chamar?"></label><label>WhatsApp<input required name="phone" placeholder="(00) 00000-0000"></label><label>E-mail<input name="email" type="email" placeholder="voce@email.com"></label><label>Mensagem<textarea name="message" placeholder="Conte um pouco sobre o que você procura"></textarea></label><button class="button button-dark">Enviar mensagem <span>↗</span></button><div id="contact-status"></div></form></div></main>${footer}`; document.querySelector('#contact-form').onsubmit=async e=>{e.preventDefault(); const d=Object.fromEntries(new FormData(e.target)); const result=await createLead({...d,source:'contact'}); document.querySelector('#contact-status').textContent=`Recebemos sua mensagem. Atendimento ${result.code||result.id||'registrado'}.`; e.target.reset();}; }

function shellAdmin(content){return `<div class="admin-app"><aside class="sidebar"><a class="brand" href="../index.html"><span class="brand-mark"><img src="${brand.favicon}" alt="${esc(brand.name)}"></span><span>${esc(brand.name)}<small>admin</small></span></a><div class="side-label">Visão geral</div><a class="side-link active" href="dashboard.html">◈ Dashboard</a><div class="side-label">Gestão</div><a class="side-link" href="produtos.html">▧ Produtos</a><a class="side-link" href="#">◌ Leads <b>12</b></a><a class="side-link" href="#">◇ Clientes</a><a class="side-link" href="#">◫ Vendas</a><div class="side-label">Configuração</div><a class="side-link" href="#">⚙ Configurações</a><div class="admin-user"><span class="avatar">GC</span><div><strong>Gabriel Costa</strong><small>Administrador</small></div><span>⋮</span></div></aside><section class="admin-main"><header class="admin-header"><button type="button" class="menu" aria-label="Abrir menu" aria-expanded="false">☰</button><div><span class="eyebrow">Sábado, 14 de novembro de 2026</span><h2>${content.title||'Dashboard'}</h2></div><div class="admin-actions"><button>⌕</button><button>♧</button><a class="avatar" href="login.html">GC</a></div></header>${content.body}</section></div>`;}
async function dashboard(){await requireProfile();const ps=await getAdminProducts();const totalStock=ps.reduce((n,p)=>n+p.stock,0);const lowStock=ps.filter(p=>p.stock<=2&&p.is_active).length;document.querySelector('#app').innerHTML=shellAdmin({title:'Dashboard',body:`<div class="admin-content"><div class="stat-grid"><div class="stat-card accent"><span>Produtos cadastrados</span><strong>${ps.length}</strong><small>${ps.filter(p=>p.is_published).length} publicados</small></div><div class="stat-card"><span>Produtos disponíveis</span><strong>${ps.filter(p=>p.stock>0&&p.is_active).length}</strong><small>com estoque atual</small></div><div class="stat-card"><span>Estoque total</span><strong>${totalStock}</strong><small>${lowStock} em nível baixo</small></div><div class="stat-card"><span>Última atualização</span><strong>Agora</strong><small>dados sincronizados</small></div></div><section class="panel table-panel"><div class="panel-head"><div><span class="eyebrow">Inventário real</span><h3>Modelos em estoque</h3></div><a href="produtos.html">Gerenciar produtos ↗</a></div><table><thead><tr><th>Modelo</th><th>Categoria</th><th>Preço</th><th>Disponibilidade</th><th>Status</th></tr></thead><tbody>${ps.map(p=>`<tr><td><span class="table-product">${p.image?`<img src="${p.image}">`:''}<strong>${p.name}</strong></span></td><td>${p.category}</td><td>${productMoney(p)}</td><td><span class="status ${p.stock<5?'warning':'success'}"><i></i>${p.stock} unidades</span></td><td>${p.is_published?'Publicado':'Rascunho'}</td></tr>`).join('')}</tbody></table></section></div>`});}
async function productsAdmin(){await requireProfile();const [ps,options]=await Promise.all([getAdminProducts(),getProductOptions()]);const option=(items,value)=>items.map(x=>`<option value="${x.id}" ${x.id===value?'selected':''}>${x.name}</option>`).join('');document.querySelector('#app').innerHTML=shellAdmin({title:'Produtos',body:`<div class="admin-content"><div class="toolbar"><div><p class="muted">${ps.length} modelos cadastrados · ${ps.filter(p=>p.stock>0&&p.is_active).length} disponíveis</p></div><button class="button button-dark" id="new-product">+ Novo produto</button></div><section class="panel table-panel"><div class="panel-head"><input class="table-search" id="product-search" placeholder="Buscar produto..."><select id="product-status"><option value="">Todos os status</option><option value="published">Publicados</option><option value="draft">Rascunhos</option><option value="archived">Arquivados</option></select></div><table><thead><tr><th>Produto</th><th>SKU</th><th>Categoria</th><th>Preço</th><th>Estoque</th><th>Status</th><th>Ações</th></tr></thead><tbody id="products-table">${productRows(ps)}</tbody></table></section></div><div class="modal hidden" id="product-modal"><div class="modal-card product-form-card"><button class="modal-close">×</button><span class="eyebrow">Catálogo</span><h2 id="product-form-title">Novo produto</h2><form id="product-form"><input type="hidden" name="id"><div class="form-grid"><label>Nome comercial<input required name="name"></label><label>SKU / código<input required name="sku"></label><label>Modelo<input name="model"></label><label>Versão<input name="version"></label><label>Categoria<select name="category_id"><option value="">Selecione</option>${option(options.categories)}</select></label><label>Marca<select name="brand_id"><option value="">Selecione</option>${option(options.brands)}</select></label><label>Ano<input name="year" type="number"></label><label>Preço<input required name="price" type="number" step="0.01"></label><label>Preço promocional<input name="promotional_price" type="number" step="0.01"></label><label>Estoque inicial<input name="stock" type="number" min="0" value="0"></label><label>Estoque mínimo<input name="stock_minimum" type="number" min="0" value="1"></label></div><label>Descrição curta<textarea name="short_description"></textarea></label><label>Descrição completa<textarea name="description"></textarea></label><div class="form-row"><label class="check"><input name="is_active" type="checkbox" checked> Ativo</label><label class="check"><input name="is_published" type="checkbox"> Publicado na vitrine</label></div><button class="button button-dark">Salvar produto <span>↗</span></button><div id="product-status-message"></div></form></div></div>`});const modal=document.querySelector('#product-modal'),form=document.querySelector('#product-form');document.querySelector('#new-product').onclick=()=>{form.reset();form.id.value='';form.is_active.checked=true;form.is_published.checked=false;document.querySelector('#product-form-title').textContent='Novo produto';modal.classList.remove('hidden');};document.querySelector('.modal-close').onclick=()=>modal.classList.add('hidden');document.querySelector('#product-form').onsubmit=async e=>{e.preventDefault();const status=document.querySelector('#product-status-message');const raw=Object.fromEntries(new FormData(form));raw.is_active=form.is_active.checked;raw.is_published=form.is_published.checked;status.textContent='Salvando…';try{await saveProduct(raw);modal.classList.add('hidden');await productsAdmin();}catch(err){status.textContent=err.message||'Não foi possível salvar.';}};document.querySelector('#products-table').onclick=async e=>{const edit=e.target.closest('[data-edit]'),del=e.target.closest('[data-delete]');if(edit){const p=ps.find(x=>x.id===edit.dataset.edit);for(const [key,value] of Object.entries(p)){if(form.elements[key])form.elements[key].value=value??'';}form.is_active.checked=p.is_active;form.is_published.checked=p.is_published;form.stock.value=p.stock;document.querySelector('#product-form-title').textContent='Editar produto';modal.classList.remove('hidden');}if(del&&confirm('Arquivar este produto?')){await archiveProduct(del.dataset.delete);await productsAdmin();}};}

function productRows(ps){return ps.map(p=>`<tr><td><span class="table-product">${p.image?`<img src="${p.image}">`:''}<strong>${p.name}</strong></span></td><td>${p.sku}</td><td>${p.category}</td><td>${productMoney(p)}</td><td>${p.stock}</td><td><span class="status ${p.is_active&&p.is_published?'success':'warning'}"><i></i>${p.is_active?(p.is_published?'Publicado':'Rascunho'):'Arquivado'}</span></td><td><button class="table-action" data-edit="${p.id}">Editar</button><button class="table-action danger" data-delete="${p.id}">Arquivar</button></td></tr>`).join('');}
function login(){document.querySelector('#app').innerHTML=`<main class="login-page"><div class="login-art"><a class="brand" href="../index.html"><span class="brand-mark"><img src="${brand.favicon}" alt="${esc(brand.name)}"></span><span>${esc(brand.name)}<small>${esc(brand.tagline)}</small></span></a><div><span class="eyebrow">Painel de gestão</span><h1>O movimento<br><em>continua aqui.</em></h1></div><span class="login-art-note">sua operação, em outro ritmo.</span></div><div class="login-form"><span class="eyebrow">Acesso restrito</span><h2>Bem-vindo de volta.</h2><p>Entre com seu usuário autorizado.</p><form id="login-form"><label>E-mail<input required name="email" type="email" placeholder="voce@email.com"></label><label>Senha<input required name="password" type="password" placeholder="••••••••"></label><div class="form-row"><label class="check"><input name="remember" type="checkbox"> Lembrar de mim</label><a href="#" id="forgot-password">Esqueci minha senha</a></div><button class="button button-dark">Entrar no painel <span>↗</span></button><div id="login-status"></div></form><small class="demo-note">Acesso controlado pelo Supabase Auth</small></div></main>`; document.querySelector('#login-form').onsubmit=async e=>{e.preventDefault();const status=document.querySelector('#login-status');const data=Object.fromEntries(new FormData(e.target));status.textContent='Validando acesso…';try{await signIn(data.email,data.password);location.href='dashboard.html';}catch(err){status.textContent=err.message||'E-mail ou senha inválidos.';}};document.querySelector('#forgot-password').onclick=async e=>{e.preventDefault();const email=document.querySelector('[name=email]').value;if(!email)return;const{error}=await supabase.auth.resetPasswordForEmail(email,{redirectTo:`${location.origin}/admin/login.html`});document.querySelector('#login-status').textContent=error?.message||'Se o e-mail existir, enviaremos as instruções.';};}

({home,catalog,product,contact,login,dashboard,'products-admin':productsAdmin}[page]||home)();
if (page === 'home' && location.hash === '#manifesto') {
  const scrollToManifesto = () => {
    const section = document.querySelector('#manifesto');
    if (!section) return;
    requestAnimationFrame(() => section.scrollIntoView({ behavior: 'smooth', block: 'start' }));
    observer.disconnect();
  };
  const observer = new MutationObserver(scrollToManifesto);
  observer.observe(document.querySelector('#app'), { childList: true, subtree: true });
  scrollToManifesto();
}
