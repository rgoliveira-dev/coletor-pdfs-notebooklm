import path from 'node:path';
import { escapeHtml } from './content-cleaner.js';

const BASE_CSS = `
* { box-sizing: border-box; }
body {
  font-family: -apple-system, "Helvetica Neue", Helvetica, Arial, sans-serif;
  color: #1a1a1a;
  font-size: 10.5pt;
  line-height: 1.45;
  margin: 0;
}
a { color: #0b57d0; text-decoration: none; word-break: break-word; }
h1 { font-size: 17pt; margin: 0 0 10px 0; }
h2 { font-size: 13.5pt; margin: 16px 0 6px 0; }
h3 { font-size: 12pt; margin: 12px 0 4px 0; }
h4, h5, h6 { font-size: 11pt; margin: 10px 0 4px 0; }
p { margin: 5px 0; }
ul, ol { margin: 4px 0 8px 20px; padding: 0; }
li { margin: 2px 0; }
.meta-box {
  border: 1px solid #c8c8c8;
  background: #f4f4f4;
  border-radius: 6px;
  padding: 10px 14px;
  margin: 0 0 16px 0;
  font-size: 9.5pt;
}
.meta-box div { margin: 2px 0; }
.aviso { margin-top: 6px; color: #555; font-style: italic; }
.card {
  border: 1px solid #ddd;
  border-radius: 6px;
  padding: 8px 12px;
  margin: 6px 0;
  break-inside: avoid;
  page-break-inside: avoid;
}
.card-title { font-weight: 600; margin-bottom: 2px; }
.card-desc { color: #333; }
.card-meta { color: #666; font-size: 9pt; }
.tag {
  font-size: 8pt;
  color: #555;
  border: 1px solid #bbb;
  border-radius: 4px;
  padding: 0 4px;
  font-weight: 400;
}
.jsonld { margin-top: 22px; border-top: 2px solid #ccc; padding-top: 8px; }
table { border-collapse: collapse; width: 100%; font-size: 8.5pt; }
th, td { border: 1px solid #bbb; padding: 4px 6px; text-align: left; vertical-align: top; }
th { background: #efefef; }
tr { break-inside: avoid; page-break-inside: avoid; }
`;

function formatDateBr(isoString) {
  try {
    return new Date(isoString).toLocaleString('pt-BR');
  } catch {
    return isoString;
  }
}

export function buildDocumentHtml({
  sourceName,
  sourceUrl,
  capturedAtIso,
  itemsFound,
  pageTitle,
  metaDescription,
  contentHtml,
  jsonLdHtml
}) {
  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<title>${escapeHtml(sourceName)}</title>
<style>${BASE_CSS}</style>
</head>
<body>
<h1>${escapeHtml(sourceName)}</h1>
<div class="meta-box">
  <div><strong>Fonte:</strong> ${escapeHtml(sourceName)}</div>
  <div><strong>URL original:</strong> <a href="${escapeHtml(sourceUrl)}">${escapeHtml(sourceUrl)}</a></div>
  <div><strong>Data e hora da captura:</strong> ${escapeHtml(formatDateBr(capturedAtIso))}</div>
  <div><strong>Itens encontrados:</strong> ${Number(itemsFound) || 0}</div>
  ${pageTitle ? `<div><strong>Título da página:</strong> ${escapeHtml(pageTitle)}</div>` : ''}
  ${metaDescription ? `<div><strong>Descrição da página:</strong> ${escapeHtml(metaDescription)}</div>` : ''}
  <div class="aviso">Aviso: este documento representa uma captura estática da página na data e hora indicadas acima. O conteúdo original pode ter sido alterado desde então.</div>
</div>
<div class="conteudo">
${contentHtml}
</div>
${jsonLdHtml || ''}
</body>
</html>`;
}

export function buildIndexHtml(sources, results, generatedAtIso) {
  const byUrl = new Map(results.map((r) => [r.source_url, r]));
  const successes = results.filter((r) => r.status === 'sucesso').length;
  const failures = results.filter((r) => r.status === 'falha').length;

  const rows = sources
    .map((source) => {
      const r = byUrl.get(source.url);
      const status = r ? (r.status === 'sucesso' ? 'Sucesso' : 'Falha') : 'Não executado';
      const items = r ? Number(r.items_found) || 0 : 0;
      const date = r && r.finished_at ? formatDateBr(r.finished_at) : '—';
      const error =
        r && r.error_message ? `${r.error_type || 'erro'}: ${r.error_message}` : '—';
      return `<tr>
<td>${source.order}</td>
<td>${escapeHtml(source.name)}</td>
<td><a href="${escapeHtml(source.url)}">${escapeHtml(source.url)}</a></td>
<td>${escapeHtml(source.outputFile)}</td>
<td>${escapeHtml(status)}</td>
<td>${items}</td>
<td>${escapeHtml(date)}</td>
<td>${escapeHtml(error)}</td>
</tr>`;
    })
    .join('\n');

  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<title>Índice das Fontes</title>
<style>${BASE_CSS}</style>
</head>
<body>
<h1>Índice das Fontes</h1>
<div class="meta-box">
  <div><strong>Gerado em:</strong> ${escapeHtml(formatDateBr(generatedAtIso))}</div>
  <div><strong>Total de fontes:</strong> ${sources.length}</div>
  <div><strong>Sucessos:</strong> ${successes} &nbsp;|&nbsp; <strong>Falhas:</strong> ${failures} &nbsp;|&nbsp; <strong>Não executadas:</strong> ${Math.max(sources.length - results.length, 0)}</div>
  <div class="aviso">Cada linha corresponde a um PDF gerado a partir de uma captura estática da URL indicada.</div>
</div>
<table>
<thead>
<tr>
<th>Nº</th><th>Fonte</th><th>URL</th><th>PDF</th><th>Status</th><th>Itens</th><th>Data da captura</th><th>Erro</th>
</tr>
</thead>
<tbody>
${rows}
</tbody>
</table>
</body>
</html>`;
}

export async function renderPdf(browser, html, outputPath) {
  const page = await browser.newPage();
  try {
    await page.setContent(html, { waitUntil: 'load', timeout: 60000 });
    await page.pdf({
      path: outputPath,
      format: 'A4',
      printBackground: true,
      margin: { top: '18mm', bottom: '16mm', left: '14mm', right: '14mm' },
      displayHeaderFooter: true,
      headerTemplate: '<span></span>',
      footerTemplate:
        '<div style="width:100%;text-align:center;font-size:8px;color:#777;font-family:Arial, sans-serif;">' +
        'Página <span class="pageNumber"></span> de <span class="totalPages"></span></div>'
    });
  } finally {
    await page.close().catch(() => {});
  }
}

export async function generateIndexPdf(browser, sources, results, outputDir) {
  const html = buildIndexHtml(sources, results, new Date().toISOString());
  await renderPdf(browser, html, path.join(outputDir, '00-indice-das-fontes.pdf'));
}
