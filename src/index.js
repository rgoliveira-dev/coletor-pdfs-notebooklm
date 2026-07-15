import fs from 'node:fs';
import path from 'node:path';
import { loadConfig } from './config.js';
import { SOURCES } from './sources.js';
import { openCaptureBrowser, openPdfBrowser } from './browser.js';
import { detectChallenge, waitForManualResolution } from './challenge-detector.js';
import { loadPage, autoScroll } from './page-loader.js';
import { extractContent } from './extractor.js';
import { cleanContentHtml, buildJsonLdSection } from './content-cleaner.js';
import { buildDocumentHtml, renderPdf, generateIndexPdf } from './pdf-generator.js';
import { createEntry, saveReport } from './report.js';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

let config;
try {
  config = loadConfig();
} catch (err) {
  console.error('[CONFIGURAÇÃO] ' + err.message);
  process.exit(1);
}

const logFile = path.join(config.outputDir, 'execucao.log');

function log(message) {
  const line = `[${new Date().toISOString()}] ${message}`;
  console.log(line);
  try {
    fs.appendFileSync(logFile, line + '\n');
  } catch {
    // Se o log em disco falhar, o console continua funcionando.
  }
}

async function processSource(context, pdfBrowser, source, index, total) {
  const entry = createEntry(source);
  const startedMs = Date.now();
  entry.started_at = new Date().toISOString();
  let page = null;

  try {
    page = await context.newPage();
    log(`(${index + 1}/${total}) Abrindo: ${source.url}`);
    await loadPage(page, source.url, config);

    if (await detectChallenge(page)) {
      entry.verification_detected = true;
      log(`Verificação detectada em ${source.url}.`);
      await waitForManualResolution(page, config, log);
      entry.manual_intervention_used = true;
      if (await detectChallenge(page)) {
        const err = new Error('A página continuou exibindo a tela de verificação após a intervenção manual.');
        err.errorType = 'verificacao_nao_resolvida';
        throw err;
      }
      log('Verificação concluída. Continuando.');
    }

    entry.scrolls_performed = await autoScroll(page, config);
    log(`Rolagem concluída (${entry.scrolls_performed} rolagens). Extraindo conteúdo...`);

    const extracted = await extractContent(page, config);
    const contentHtml = cleanContentHtml(extracted.contentHtml);
    const plainTextLength = contentHtml
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim().length;

    if (plainTextLength < 200 && extracted.jsonLd.length === 0) {
      const err = new Error('A página não forneceu conteúdo textual suficiente (possível página vazia ou bloqueada).');
      err.errorType = 'pagina_vazia';
      throw err;
    }

    entry.items_found = extracted.itemsFound;

    const html = buildDocumentHtml({
      sourceName: source.name,
      sourceUrl: source.url,
      capturedAtIso: new Date().toISOString(),
      itemsFound: extracted.itemsFound,
      pageTitle: extracted.pageTitle,
      metaDescription: extracted.metaDescription,
      contentHtml,
      jsonLdHtml: buildJsonLdSection(extracted.jsonLd)
    });

    const outputPath = path.join(config.outputDir, source.outputFile);
    await renderPdf(pdfBrowser, html, outputPath);

    const stats = fs.statSync(outputPath);
    if (!stats.size) {
      const err = new Error('O PDF foi criado com tamanho zero.');
      err.errorType = 'erro_pdf';
      throw err;
    }

    entry.status = 'sucesso';
    log(`OK: ${source.outputFile} gerado (${entry.items_found} itens, ${Math.round(stats.size / 1024)} KB).`);
  } catch (err) {
    entry.status = 'falha';
    if (err.errorType) {
      entry.error_type = err.errorType;
    } else if (err.name === 'TimeoutError') {
      entry.error_type = 'timeout_navegacao';
    } else if (/closed|crashed/i.test(String(err.message))) {
      entry.error_type = 'erro_navegador';
    } else {
      entry.error_type = 'erro_desconhecido';
    }
    entry.error_message = String(err.message || err).split('\n')[0].slice(0, 500);
    log(`FALHA (${source.url}): ${entry.error_message}`);
  } finally {
    entry.finished_at = new Date().toISOString();
    entry.duration_ms = Date.now() - startedMs;
    if (page) await page.close().catch(() => {});
  }

  return entry;
}

async function main() {
  const results = [];
  let context = null;
  let pdfBrowser = null;
  let browserClosedUnexpectedly = false;
  let shuttingDown = false;

  log('=== Coletor de PDFs para NotebookLM ===');
  log(`Perfil do Chrome: ${config.chromeUserDataDir} (Profile Directory: ${config.chromeProfileName})`);
  if (config.usingFallbackProfile) {
    log('CHROME_USER_DATA_DIR está vazio: usando o perfil exclusivo do projeto em ./chrome-profile.');
  }
  log(`Diretório de saída: ${config.outputDir}`);
  log('Não feche o Chrome nem o Terminal durante a execução.');

  try {
    context = await openCaptureBrowser(config);
    context.on('close', () => {
      if (!shuttingDown) browserClosedUnexpectedly = true;
    });
    pdfBrowser = await openPdfBrowser();
    log(`Navegador aberto. Processando ${SOURCES.length} URLs.`);

    for (let i = 0; i < SOURCES.length; i++) {
      const source = SOURCES[i];

      if (browserClosedUnexpectedly) {
        const entry = createEntry(source);
        entry.started_at = new Date().toISOString();
        entry.finished_at = entry.started_at;
        entry.duration_ms = 0;
        entry.status = 'falha';
        entry.error_type = 'erro_navegador';
        entry.error_message = 'O navegador foi fechado inesperadamente antes desta URL.';
        results.push(entry);
        log(`FALHA (${source.url}): navegador fechado inesperadamente.`);
        continue;
      }

      const entry = await processSource(context, pdfBrowser, source, i, SOURCES.length);
      results.push(entry);

      if (i < SOURCES.length - 1 && !browserClosedUnexpectedly) {
        log(`Aguardando ${config.DELAY_BETWEEN_PAGES_MS} ms antes da próxima URL...`);
        await sleep(config.DELAY_BETWEEN_PAGES_MS);
      }
    }
  } catch (fatalError) {
    log('ERRO FATAL: ' + String(fatalError.message || fatalError).split('\n')[0]);
  } finally {
    shuttingDown = true;
    try {
      const reportPath = saveReport(results, SOURCES, config.outputDir);
      log('Relatório salvo em: ' + reportPath);
    } catch (err) {
      log('Falha ao salvar o relatório JSON: ' + err.message);
    }
    try {
      if (!pdfBrowser) pdfBrowser = await openPdfBrowser();
      await generateIndexPdf(pdfBrowser, SOURCES, results, config.outputDir);
      log('Índice gerado: 00-indice-das-fontes.pdf');
    } catch (err) {
      log('Falha ao gerar o PDF de índice: ' + err.message);
    }
    if (pdfBrowser) await pdfBrowser.close().catch(() => {});
    if (context) await context.close().catch(() => {});
  }

  const successes = results.filter((r) => r.status === 'sucesso');
  const failures = results.filter((r) => r.status === 'falha');
  log('=== RESUMO DA EXECUÇÃO ===');
  log(`Sucessos: ${successes.length}/${SOURCES.length}`);
  failures.forEach((f) => log(`Falhou: ${f.source_url} → ${f.error_type}: ${f.error_message}`));
  log('Arquivos disponíveis em: ' + config.outputDir);
  log('=== FIM ===');

  process.exit(results.length > 0 && successes.length === 0 ? 1 : 0);
}

main().catch((err) => {
  console.error('Erro não tratado: ' + (err && err.stack ? err.stack : err));
  process.exit(1);
});
