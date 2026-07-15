export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function cleanContentHtml(html) {
  let output = String(html || '');
  output = output.replace(/<p>\s*<\/p>/g, '');
  output = output.replace(/<li>\s*<\/li>/g, '');
  output = output.replace(/<(ul|ol)>\s*<\/\1>/g, '');
  output = output.replace(/[ \t]{2,}/g, ' ');
  output = output.replace(/\n{3,}/g, '\n\n');
  return output.trim();
}

export function buildJsonLdSection(jsonLdItems) {
  if (!Array.isArray(jsonLdItems) || jsonLdItems.length === 0) return '';
  const seen = new Set();
  const rows = [];

  for (const item of jsonLdItems) {
    const name = (item.name || '').trim();
    const description = (item.description || '').trim();
    if (!name && !description) continue;
    const key = (name + '|' + description).toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);

    const url = typeof item.url === 'string' && /^https?:/.test(item.url) ? item.url : '';
    const titleHtml = url
      ? `<a href="${escapeHtml(url)}">${escapeHtml(name || url)}</a>`
      : escapeHtml(name);

    let card = '<div class="card">';
    if (name || url) {
      card += `<div class="card-title">${titleHtml}`;
      if (item.type) card += ` <span class="tag">${escapeHtml(String(item.type))}</span>`;
      card += '</div>';
    }
    if (item.date) card += `<div class="card-meta">${escapeHtml(String(item.date))}</div>`;
    if (description) card += `<div class="card-desc">${escapeHtml(description)}</div>`;
    card += '</div>';
    rows.push(card);
  }

  if (rows.length === 0) return '';
  return `<div class="jsonld"><h2>Dados estruturados da página (JSON-LD)</h2>${rows.join('\n')}</div>`;
}
