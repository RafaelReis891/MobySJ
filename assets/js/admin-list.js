export const ADMIN_PAGE_SIZES = [10, 25, 50, 100];

export function adminPaginationMarkup(prefix, total, page, pageSize) {
  const pages = Math.ceil(total / pageSize);
  const first = total ? (page - 1) * pageSize + 1 : 0;
  const last = Math.min(page * pageSize, total);
  const range = total
    ? `Exibindo ${first}–${last} de ${Number(total).toLocaleString('pt-BR')} registros`
    : 'Exibindo 0 registros';
  if (total <= 10) return `<span>${range}</span>`;

  const from = Math.max(1, Math.min(page - 2, pages - 4));
  const to = Math.min(pages, from + 4);
  let numbers = '';
  for (let number = from; number <= to; number += 1) {
    numbers += `<button type="button" data-${prefix}-page="${number}" class="${number === page ? 'active' : ''}" aria-current="${number === page ? 'page' : 'false'}">${number}</button>`;
  }
  const navigation = pages > 1
    ? `<div class="admin-list-pages"><button type="button" data-${prefix}-page="${Math.max(1, page - 1)}" ${page <= 1 ? 'disabled' : ''}>Anterior</button>${numbers}<button type="button" data-${prefix}-page="${Math.min(pages, page + 1)}" ${page >= pages ? 'disabled' : ''}>Próxima</button></div>`
    : '';
  return `<span>${range}</span><div class="admin-list-controls"><label>Por página<select data-${prefix}-page-size>${ADMIN_PAGE_SIZES.map(size => `<option value="${size}" ${size === pageSize ? 'selected' : ''}>${size}</option>`).join('')}</select></label>${navigation}</div>`;
}

export function bindAdminPagination(container, prefix, state, load) {
  container.onclick = event => {
    const button = event.target.closest(`[data-${prefix}-page]`);
    if (!button || button.disabled) return;
    state.page = Number(button.dataset[`${prefix}Page`]);
    load();
  };
  container.onchange = event => {
    if (!event.target.matches(`[data-${prefix}-page-size]`)) return;
    state.pageSize = Number(event.target.value);
    state.page = 1;
    load();
  };
}

export function adminTableState(colspan, title, message, action = '') {
  return `<tr><td colspan="${colspan}" class="admin-list-state"><strong>${title}</strong><span>${message}</span>${action}</td></tr>`;
}

