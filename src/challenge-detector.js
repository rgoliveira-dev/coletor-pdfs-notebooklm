import readline from 'node:readline';

const CHALLENGE_PATTERNS = [
  'just a moment',
  'checking your browser',
  'verify you are human',
  'verifying you are human',
  'verify you are a human',
  'confirm you are human',
  'cloudflare',
  'access denied',
  'attention required',
  'enable javascript and cookies to continue',
  'ddos protection'
];

export async function detectChallenge(page) {
  try {
    const title = ((await page.title()) || '').toLowerCase();
    if (CHALLENGE_PATTERNS.some((pattern) => title.includes(pattern))) {
      return true;
    }
    const bodyText = await page
      .evaluate(() => (document.body ? document.body.innerText.slice(0, 4000) : ''))
      .catch(() => '');
    const lower = bodyText.toLowerCase();
    // Só considera o corpo quando a página é curta (telas de verificação têm pouco texto).
    // Isso evita falsos positivos com rodapés que citam "Cloudflare" em páginas normais.
    if (lower.trim().length < 2500 && CHALLENGE_PATTERNS.some((pattern) => lower.includes(pattern))) {
      return true;
    }
    return false;
  } catch {
    // Se a página estiver navegando no momento da checagem, não bloqueia o fluxo.
    return false;
  }
}

export function waitForEnterOrTimeout(timeoutMs) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin });
    let finished = false;
    const finish = (result) => {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      rl.close();
      resolve(result);
    };
    const timer = setTimeout(() => finish('timeout'), timeoutMs);
    rl.once('line', () => finish('enter'));
  });
}

export async function waitForManualResolution(page, config, log) {
  log('----------------------------------------------------------------------');
  log('Conclua manualmente a verificação no Chrome e pressione ENTER para continuar.');
  log(`(Tempo limite: ${Math.round(config.MANUAL_VERIFICATION_TIMEOUT_MS / 1000)} segundos)`);
  log('----------------------------------------------------------------------');
  const result = await waitForEnterOrTimeout(config.MANUAL_VERIFICATION_TIMEOUT_MS);
  if (result === 'timeout') {
    log('Tempo limite da verificação manual atingido. Checando a página mesmo assim...');
  }
  await page.waitForTimeout(2500).catch(() => {});
  return result;
}
