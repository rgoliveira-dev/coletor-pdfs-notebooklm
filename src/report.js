import fs from 'node:fs';
import path from 'node:path';

export function createEntry(source) {
  return {
    source_name: source.name,
    source_url: source.url,
    output_file: `output/${source.outputFile}`,
    status: 'falha',
    started_at: null,
    finished_at: null,
    duration_ms: null,
    items_found: 0,
    verification_detected: false,
    manual_intervention_used: false,
    scrolls_performed: 0,
    error_type: null,
    error_message: null
  };
}

export function saveReport(results, sources, outputDir) {
  const byUrl = new Map(results.map((r) => [r.source_url, r]));
  const fullResults = sources.map((source) => {
    const existing = byUrl.get(source.url);
    if (existing) return existing;
    const entry = createEntry(source);
    entry.status = 'nao_executado';
    entry.error_type = 'nao_executado';
    entry.error_message = 'A execução foi interrompida antes desta URL ser processada.';
    return entry;
  });

  const payload = {
    gerado_em: new Date().toISOString(),
    total_fontes: sources.length,
    sucessos: fullResults.filter((r) => r.status === 'sucesso').length,
    falhas: fullResults.filter((r) => r.status === 'falha').length,
    nao_executados: fullResults.filter((r) => r.status === 'nao_executado').length,
    resultados: fullResults
  };

  const reportPath = path.join(outputDir, 'relatorio-da-coleta.json');
  fs.writeFileSync(reportPath, JSON.stringify(payload, null, 2), 'utf8');
  return reportPath;
}
