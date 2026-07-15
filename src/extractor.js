export async function extractContent(page, config) {
  return page.evaluate((maxItems) => {
    const SKIP_TAGS = new Set([
      'SCRIPT', 'STYLE', 'NOSCRIPT', 'IFRAME', 'SVG', 'CANVAS', 'VIDEO', 'AUDIO',
      'FORM', 'INPUT', 'SELECT', 'TEXTAREA', 'BUTTON', 'NAV', 'HEADER', 'FOOTER',
      'DIALOG', 'TEMPLATE', 'LINK', 'META', 'PICTURE', 'SOURCE', 'IMG'
    ]);
    const SKIP_PATTERN = /(cookie|consent|newsletter|subscribe|advert|sponsor|banner|popup|pop-up|modal|drawer|menu|navbar|nav-|breadcrumb|sidebar|footer|social-share|share-|filter|paywall|signup|sign-up|login|toast)/i;
    const CARD_PATTERN = /(card|tool-|-tool|product|post-|-post|item|entry|listing|teaser|tile)/i;

    function cleanText(text) {
      return (text || '').replace(/\s+/g, ' ').trim();
    }

    function esc(text) {
      return String(text)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
    }

    function absUrl(href) {
      try {
        return new URL(href, window.location.href).href;
      } catch {
        return null;
      }
    }

    function isVisible(el) {
      try {
        const style = window.getComputedStyle(el);
        if (style.display === 'none' || style.visibility === 'hidden') return false;
        if (parseFloat(style.opacity || '1') === 0) return false;
        return true;
      } catch {
        return true;
      }
    }

    function shouldSkip(el) {
      if (SKIP_TAGS.has(el.tagName)) return true;
      const role = el.getAttribute ? el.getAttribute('role') : null;
      if (role && ['navigation', 'banner', 'contentinfo', 'dialog', 'alertdialog', 'menu', 'menubar', 'search'].includes(role)) {
        return true;
      }
      if (el.getAttribute && el.getAttribute('aria-hidden') === 'true') return true;
      const className = typeof el.className === 'string' ? el.className : '';
      const idClass = ((el.id || '') + ' ' + className).trim();
      if (idClass && SKIP_PATTERN.test(idClass)) return true;
      if (!isVisible(el)) return true;
      return false;
    }

    function isCard(el) {
      if (el.tagName === 'ARTICLE') return true;
      const className = typeof el.className === 'string' ? el.className : '';
      const idClass = (el.id || '') + ' ' + className;
      if (!CARD_PATTERN.test(idClass)) return false;
      if (!el.querySelector('h1,h2,h3,h4,h5,a')) return false;
      const len = cleanText(el.innerText).length;
      return len > 20 && len < 3000;
    }

    const seenBlocks = new Set();
    const MAX_TOTAL_HTML = 900000;
    let totalLength = 0;
    let cardCount = 0;

    function serializeInline(node) {
      if (node.nodeType === Node.TEXT_NODE) return esc(node.textContent);
      if (node.nodeType !== Node.ELEMENT_NODE) return '';
      const el = node;
      if (el.tagName === 'BR') return ' ';
      if (shouldSkip(el)) return '';
      const inner = Array.from(el.childNodes).map(serializeInline).join('');
      if (!cleanText(inner)) return '';
      const tag = el.tagName;
      if (tag === 'A') {
        const href = el.getAttribute('href');
        const abs = href ? absUrl(href) : null;
        if (abs && /^https?:/.test(abs)) {
          return `<a href="${esc(abs)}">${inner}</a>`;
        }
        return inner;
      }
      if (tag === 'STRONG' || tag === 'B') return `<strong>${inner}</strong>`;
      if (tag === 'EM' || tag === 'I') return `<em>${inner}</em>`;
      if (tag === 'CODE') return `<code>${inner}</code>`;
      return inner;
    }

    function pushBlock(out, html, textKey) {
      const key = cleanText(textKey).toLowerCase();
      if (!key || key.length < 2) return;
      if (seenBlocks.has(key)) return;
      seenBlocks.add(key);
      if (totalLength + html.length > MAX_TOTAL_HTML) return;
      totalLength += html.length;
      out.push(html);
    }

    function serializeCard(el, out) {
      if (cardCount >= maxItems) return;
      const titleEl = el.querySelector('h1,h2,h3,h4,h5,[class*="title" i],[class*="name" i]');
      const title = cleanText(titleEl ? titleEl.innerText : '');
      const linkEl = el.querySelector('a[href]');
      const href = linkEl ? absUrl(linkEl.getAttribute('href')) : null;
      const fullText = cleanText(el.innerText);
      if (!fullText) return;

      let description = fullText;
      if (title && description.startsWith(title)) {
        description = cleanText(description.slice(title.length));
      }
      if (description.length > 1500) description = description.slice(0, 1500) + '…';

      const key = ('card|' + title + '|' + description.slice(0, 200)).toLowerCase();
      if (seenBlocks.has(key)) return;
      seenBlocks.add(key);

      let html = '<div class="card">';
      if (title) {
        const titleHtml = href && /^https?:/.test(href)
          ? `<a href="${esc(href)}">${esc(title)}</a>`
          : esc(title);
        html += `<div class="card-title">${titleHtml}</div>`;
      }
      if (description) html += `<div class="card-desc">${esc(description)}</div>`;
      if (!title && href && /^https?:/.test(href)) {
        html += `<div class="card-meta"><a href="${esc(href)}">${esc(href)}</a></div>`;
      }
      html += '</div>';

      if (totalLength + html.length > MAX_TOTAL_HTML) return;
      totalLength += html.length;
      out.push(html);
      cardCount++;
    }

    function serializeBlock(el, out) {
      if (cardCount >= maxItems) return;
      if (!el || el.nodeType !== Node.ELEMENT_NODE) return;
      if (shouldSkip(el)) return;
      const tag = el.tagName;

      if (/^H[1-6]$/.test(tag)) {
        const text = cleanText(el.innerText);
        if (text) {
          const t = tag.toLowerCase();
          pushBlock(out, `<${t}>${esc(text)}</${t}>`, tag + '|' + text);
        }
        return;
      }

      if (tag === 'P' || tag === 'BLOCKQUOTE') {
        const text = cleanText(el.innerText);
        if (text && text.length > 1) {
          const inline = serializeInline(el);
          pushBlock(out, `<p>${inline}</p>`, text);
        }
        return;
      }

      if (tag === 'UL' || tag === 'OL') {
        const items = [];
        Array.from(el.children).forEach((li) => {
          if (li.tagName !== 'LI' || shouldSkip(li)) return;
          if (isCard(li)) {
            serializeCard(li, out);
            return;
          }
          const text = cleanText(li.innerText);
          if (text) items.push(`<li>${serializeInline(li)}</li>`);
        });
        if (items.length) {
          const t = tag.toLowerCase();
          pushBlock(out, `<${t}>${items.join('')}</${t}>`, cleanText(el.innerText).slice(0, 400));
        }
        return;
      }

      if (isCard(el)) {
        serializeCard(el, out);
        return;
      }

      Array.from(el.children).forEach((child) => serializeBlock(child, out));
    }

    // Prioridade 1: JSON-LD
    const jsonLd = [];
    document.querySelectorAll('script[type="application/ld+json"]').forEach((script) => {
      try {
        const data = JSON.parse(script.textContent);
        const list = Array.isArray(data) ? data : data['@graph'] ? data['@graph'] : [data];
        list.forEach((obj) => {
          if (!obj || typeof obj !== 'object') return;
          const name = obj.name || obj.headline || '';
          const description = obj.description || '';
          if (!name && !description) return;
          jsonLd.push({
            type: Array.isArray(obj['@type']) ? obj['@type'].join(', ') : obj['@type'] || '',
            name: String(name),
            description: String(description),
            url: typeof obj.url === 'string' ? obj.url : '',
            date: obj.datePublished || obj.dateModified || ''
          });
        });
      } catch {
        // JSON-LD inválido: ignora silenciosamente.
      }
    });

    // Prioridades 2 a 7: main > article > seções semânticas > cards > listas > body.
    const root =
      document.querySelector('main') ||
      document.querySelector('article') ||
      document.querySelector('[role="main"]') ||
      document.body;

    const out = [];
    serializeBlock(root, out);

    // Fallback controlado: se o conteúdo extraído for muito curto, usa o body inteiro.
    if (out.join('').length < 500 && root !== document.body) {
      serializeBlock(document.body, out);
    }

    const metaEl = document.querySelector('meta[name="description"]');
    const metaDescription = metaEl ? metaEl.getAttribute('content') || '' : '';

    const itemsFound = cardCount > 0 ? cardCount : Math.min(out.length, maxItems);

    return {
      pageTitle: document.title || '',
      metaDescription,
      jsonLd: jsonLd.slice(0, maxItems),
      contentHtml: out.join('\n'),
      itemsFound,
      cardCount
    };
  }, config.MAX_ITEMS_PER_PAGE);
}
