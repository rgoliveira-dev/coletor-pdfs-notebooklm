import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export const PROJECT_ROOT = path.resolve(__dirname, '..');

dotenv.config({ path: path.join(PROJECT_ROOT, '.env') });

function readNumber(name, fallback) {
  const raw = process.env[name];
  if (raw === undefined || raw.trim() === '') return fallback;
  const value = Number.parseInt(raw, 10);
  if (!Number.isFinite(value) || value <= 0) {
    throw new Error(
      `A variável ${name} deve ser um número inteiro positivo. Valor recebido: "${raw}". ` +
      'Corrija o arquivo .env e execute novamente.'
    );
  }
  return value;
}

function expandHome(inputPath) {
  if (!inputPath) return inputPath;
  if (inputPath === '~') return os.homedir();
  if (inputPath.startsWith('~/')) return path.join(os.homedir(), inputPath.slice(2));
  return inputPath;
}

export function loadConfig() {
  const rawUserDataDir = expandHome((process.env.CHROME_USER_DATA_DIR || '').trim());
  let chromeUserDataDir;
  let usingFallbackProfile = false;

  if (rawUserDataDir) {
    chromeUserDataDir = path.resolve(rawUserDataDir);
    if (!fs.existsSync(chromeUserDataDir)) {
      throw new Error(
        `O diretório informado em CHROME_USER_DATA_DIR não existe:\n  ${chromeUserDataDir}\n` +
        'Verifique o campo "Profile Path" em chrome://version e leia as seções 8 a 11 do README.'
      );
    }
  } else {
    chromeUserDataDir = path.join(PROJECT_ROOT, 'chrome-profile');
    fs.mkdirSync(chromeUserDataDir, { recursive: true });
    usingFallbackProfile = true;
  }

  const chromeProfileName = (process.env.CHROME_PROFILE_NAME || '').trim() || 'Default';

  if (rawUserDataDir && chromeProfileName !== 'Default') {
    const profileDir = path.join(chromeUserDataDir, chromeProfileName);
    if (!fs.existsSync(profileDir)) {
      throw new Error(
        `O perfil "${chromeProfileName}" não foi encontrado dentro de:\n  ${chromeUserDataDir}\n` +
        'Confira o nome exato da pasta no final do "Profile Path" exibido em chrome://version.'
      );
    }
  }

  const outputDirName = (process.env.OUTPUT_DIR || 'output').trim() || 'output';
  const outputDir = path.resolve(PROJECT_ROOT, outputDirName);
  fs.mkdirSync(outputDir, { recursive: true });
  try {
    const probe = path.join(outputDir, '.write-test');
    fs.writeFileSync(probe, 'ok');
    fs.unlinkSync(probe);
  } catch (err) {
    throw new Error(`Sem permissão de escrita no diretório de saída: ${outputDir} (${err.message})`);
  }

  return {
    chromeUserDataDir,
    chromeProfileName,
    usingFallbackProfile,
    outputDir,
    NAVIGATION_TIMEOUT_MS: readNumber('NAVIGATION_TIMEOUT_MS', 60000),
    MANUAL_VERIFICATION_TIMEOUT_MS: readNumber('MANUAL_VERIFICATION_TIMEOUT_MS', 300000),
    DELAY_BETWEEN_PAGES_MS: readNumber('DELAY_BETWEEN_PAGES_MS', 5000),
    MAX_SCROLLS: readNumber('MAX_SCROLLS', 20),
    SCROLL_DELAY_MS: readNumber('SCROLL_DELAY_MS', 1500),
    MAX_ITEMS_PER_PAGE: readNumber('MAX_ITEMS_PER_PAGE', 500)
  };
}
