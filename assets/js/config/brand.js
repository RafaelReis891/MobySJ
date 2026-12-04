// Altere estes valores para atualizar a identidade exibida em todo o site.
export const brand = {
  name: 'Moby SJ',
  tagline: 'mobilidade elétrica',
  description: 'mobilidade que move',
  favicon: new URL('../../images/favicon.webp', import.meta.url).href
};

export function applyBranding(pageTitle) {
  const title = pageTitle ? `${pageTitle} — ${brand.name}` : `${brand.name} — ${brand.description}`;
  document.title = title;

  let icon = document.querySelector('link[rel="icon"], link[rel="shortcut icon"]');
  if (!icon) {
    icon = document.createElement('link');
    icon.rel = 'icon';
    document.head.append(icon);
  }
  icon.href = brand.favicon;
  const extension = new URL(brand.favicon).pathname.split('.').pop().toLowerCase();
  icon.type = ({ svg: 'image/svg+xml', png: 'image/png', webp: 'image/webp', ico: 'image/x-icon' })[extension] || 'image/png';

  const updateBrandElements = () => {
    for (const element of document.querySelectorAll('.brand')) {
      const mark = element.querySelector('.brand-mark');
      const name = element.querySelector(':scope > span:last-child');
      if (mark) {
        let image = mark.querySelector('img');
        if (!image) {
          image = document.createElement('img');
          mark.replaceChildren(image);
        }
        image.src = brand.favicon;
        image.alt = brand.name;
      }
      const textNode = name && [...name.childNodes].find(node => node.nodeType === Node.TEXT_NODE);
      if (textNode && textNode.textContent.trim() !== brand.name) textNode.textContent = brand.name;
      const tagline = name?.querySelector('small');
      if (tagline && tagline.textContent.trim() !== 'admin' && tagline.textContent !== brand.tagline) tagline.textContent = brand.tagline;
    }
  };
  updateBrandElements();
  if (document.body && !document.body.dataset.brandObserver) {
    const observer = new MutationObserver(updateBrandElements);
    observer.observe(document.body, { childList: true, subtree: true });
    document.body.dataset.brandObserver = 'true';
  }
}
