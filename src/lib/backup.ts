// Password-protected backup file: PBKDF2-SHA256 derives the key, AES-256-GCM encrypts
// (and authenticates) the holdings and settings. Nothing leaves the phone unless the
// user saves the file somewhere.

import { gcm } from '@noble/ciphers/aes.js';
import { bytesToUtf8, utf8ToBytes } from '@noble/ciphers/utils.js';
import { pbkdf2Async } from '@noble/hashes/pbkdf2.js';
import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex, hexToBytes } from '@noble/hashes/utils.js';

import { cleanBudget, cleanHoldings, cleanSettings } from './backup-validate';
import type { BudgetData } from './budget/types';
import type { Holding, Settings } from './types';

export const BACKUP_APP = 'paralens';
/** Ids of backups written by earlier versions; they still open. */
const LEGACY_APPS = ['paraolcer', 'reel-getiri-pusulasi'];
const ITERATIONS = 100_000;
/** Accepted range when reading a file: below is too weak to be ours, above would hang the phone. */
const MIN_ITERATIONS = 10_000;
const MAX_ITERATIONS = 2_000_000;
export const MIN_PASSWORD = 8;

/** `budget` is absent in backups made before the Bütçe tab. */
export type BackupData = { holdings: Holding[]; settings: Settings; budget?: BudgetData; exportedAt: string };

type BackupFile = {
  app: string;
  version: 1;
  kdf: { alg: 'PBKDF2-SHA256'; iterations: number; salt: string };
  cipher: { alg: 'AES-256-GCM'; nonce: string };
  data: string;
};

function deriveKey(password: string, salt: Uint8Array, iterations: number): Promise<Uint8Array> {
  return pbkdf2Async(sha256, utf8ToBytes(password), salt, { c: iterations, dkLen: 32 });
}

/** `randomBytes` comes from the platform (expo-crypto on the phone). */
export async function encryptBackup(
  data: BackupData,
  password: string,
  randomBytes: (n: number) => Uint8Array,
): Promise<string> {
  if (password.length < MIN_PASSWORD) throw new Error(`Şifre en az ${MIN_PASSWORD} karakter olmalı`);
  const salt = randomBytes(16);
  const nonce = randomBytes(12);
  const key = await deriveKey(password, salt, ITERATIONS);
  const sealed = gcm(key, nonce).encrypt(utf8ToBytes(JSON.stringify(data)));
  const file: BackupFile = {
    app: BACKUP_APP,
    version: 1,
    kdf: { alg: 'PBKDF2-SHA256', iterations: ITERATIONS, salt: bytesToHex(salt) },
    cipher: { alg: 'AES-256-GCM', nonce: bytesToHex(nonce) },
    data: bytesToHex(sealed),
  };
  return JSON.stringify(file);
}

export async function decryptBackup(text: string, password: string): Promise<BackupData> {
  let file: BackupFile;
  try {
    file = JSON.parse(text);
  } catch {
    throw new Error('Bu bir yedek dosyası değil');
  }
  const known = file?.app === BACKUP_APP || LEGACY_APPS.includes(file?.app);
  if (!known || file.version !== 1) throw new Error('Bu dosya ParaLens yedeği değil');

  // The file says how it was sealed; a damaged or crafted one must not freeze the phone with a
  // billion-round key derivation or crash on a missing field.
  const iterations = file.kdf?.iterations;
  const hex = (v: unknown) => typeof v === 'string' && /^[0-9a-f]*$/i.test(v) && v.length % 2 === 0;
  if (
    file.kdf?.alg !== 'PBKDF2-SHA256' ||
    file.cipher?.alg !== 'AES-256-GCM' ||
    !Number.isInteger(iterations) ||
    iterations < MIN_ITERATIONS ||
    iterations > MAX_ITERATIONS ||
    !hex(file.kdf.salt) ||
    !hex(file.cipher.nonce) ||
    !hex(file.data)
  ) {
    throw new Error('Yedek dosyası bozulmuş');
  }
  const key = await deriveKey(password, hexToBytes(file.kdf.salt), iterations);
  let plain: Uint8Array;
  try {
    plain = gcm(key, hexToBytes(file.cipher.nonce)).decrypt(hexToBytes(file.data));
  } catch {
    throw new Error('Şifre yanlış ya da dosya bozulmuş');
  }
  let data: Partial<BackupData>;
  try {
    data = JSON.parse(bytesToUtf8(plain));
  } catch {
    throw new Error('Yedek içeriği geçersiz');
  }
  if (!data || !Array.isArray(data.holdings) || typeof data.settings !== 'object' || data.settings === null) {
    throw new Error('Yedek içeriği geçersiz');
  }
  // Every field is checked before anything is saved: a crafted file must not break the app.
  return {
    holdings: cleanHoldings(data.holdings),
    settings: cleanSettings(data.settings) as Settings,
    budget: data.budget === undefined ? undefined : cleanBudget(data.budget),
    exportedAt: typeof data.exportedAt === 'string' ? data.exportedAt : '',
  };
}
