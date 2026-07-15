import { chromium } from 'playwright';

export async function openCaptureBrowser(config) {
  try {
    const context = await chromium.launchPersistentContext(config.chromeUserDataDir, {
      channel: 'chrome',
      headless: false,
      viewport: null,
      timeout: 90000,
      args: [
        `--profile-directory=${config.chromeProfileName}`,
        '--no-first-run',
        '--no-default-browser-check',
        '--disable-session-crashed-bubble',
        '--hide-crash-restore-bubble'
      ]
    });
    context.setDefaultTimeout(config.NAVIGATION_TIMEOUT_MS);
    return context;
  } catch (err) {
    const message = String(err && err.message ? err.message : err);
    const firstLine = message.split('\n')[0];
    if (/SingletonLock|ProcessSingleton|profile is already in use|existing browser session/i.test(message)) {
      throw new Error(
        'O Google Chrome parece estar aberto usando este mesmo perfil. ' +
        'Feche completamente o Chrome (Cmd+Q) e execute o projeto novamente. Detalhe: ' + firstLine
      );
    }
    if (/not found|no usable|Chromium distribution/i.test(message)) {
      throw new Error(
        'O Google Chrome não foi encontrado neste Mac. Instale o Chrome em /Applications e tente novamente. ' +
        'Detalhe: ' + firstLine
      );
    }
    throw new Error('Falha ao abrir o Google Chrome: ' + firstLine);
  }
}

export async function openPdfBrowser() {
  return chromium.launch({ channel: 'chrome', headless: true });
}
