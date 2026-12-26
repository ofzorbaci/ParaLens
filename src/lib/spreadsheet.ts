// Excel/CSV import and export. The template mirrors what Turkish users already know from other
// trackers ("İşlemler" + "Varlık Tipleri", dates as yyyy-aa-gg); the importer also recognises the
// usual column names of other apps' exports. Nothing is saved until the user confirms the preview.

import * as XLSX from 'xlsx';

import { amountsMasked, formatLongDate, isRealDate, parseAmount, toISODate } from './format';
import { GOLD_LABELS, KIND_LABELS, paysDividends, type GoldType, type Holding, type HoldingKind } from './types';

export const SHEET = 'İşlemler';

/** Longest deposit term accepted from a file: ten years. */
const MAX_TERM_DAYS = 3650;

export const COLUMNS = [
  'Tür',
  'Ad',
  'Alış tarihi',
  'Miktar',
  'Birim maliyet (TL)',
  'Güncel birim fiyat (TL)',
  'Brüt faiz (%)',
  'Vade (gün)',
  'Stopaj (%)',
  'Altın türü',
  'Alınan net temettü (TL)',
] as const;

export type Field = 'kind' | 'name' | 'date' | 'quantity' | 'cost' | 'total' | 'current' | 'gross' | 'term' | 'withholding' | 'gold' | 'side' | 'dividends';

/** Header spellings we accept, normalised (lower case, no accents or punctuation). */
const HEADER_ALIASES: Record<Field, string[]> = {
  kind: ['tur', 'varlik turu', 'varlik tipi', 'tip', 'type', 'asset type'],
  name: [
    'ad', 'isim', 'varlik', 'sembol', 'hisse', 'kod', 'fon kodu', 'symbol', 'ticker', 'name',
    'hisse kodu', 'varlik kodu', 'menkul kiymet', 'kiymet', 'enstruman', 'instrument', 'asset',
  ],
  date: ['alis tarihi', 'tarih', 'islem tarihi', 'date', 'baslangic tarihi', 'alim tarihi', 'islem tarihi saati', 'tarih saat'],
  quantity: ['miktar', 'adet', 'lot', 'quantity', 'shares', 'pay adedi', 'nominal', 'gerceklesen adet', 'gerceklesen miktar', 'islem adedi'],
  cost: [
    'birim maliyet tl', 'birim maliyet', 'maliyet', 'alis fiyati', 'ortalama maliyet', 'fiyat', 'price', 'cost', 'anapara',
    'islem fiyati', 'gerceklesen fiyat', 'ortalama alis fiyati', 'maliyet fiyati', 'birim fiyat', 'ort maliyet', 'alim fiyati',
    'average cost', 'avg cost',
  ],
  // A total instead of a unit price (broker statements): divided by the quantity.
  total: ['tutar', 'toplam tutar', 'islem tutari', 'toplam', 'net tutar', 'amount', 'total'],
  current: ['guncel birim fiyat tl', 'guncel fiyat', 'son fiyat', 'current price'],
  gross: ['brut faiz', 'brut faiz %', 'faiz', 'faiz orani', 'interest'],
  term: ['vade gun', 'vade', 'term'],
  withholding: ['stopaj', 'stopaj %'],
  gold: ['altin turu'],
  dividends: ['alinan net temettu tl', 'alinan net temettu', 'alinan temettu'],
  side: ['islem tipi', 'islem', 'alis satis', 'side', 'islem turu', 'yon', 'emir yonu', 'buy sell', 'action'],
};

function normalise(s: unknown): string {
  return String(s ?? '')
    .toLocaleLowerCase('tr-TR')
    .replace(/[çğıöşü]/g, (c) => ({ ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u' })[c]!)
    .replace(/[^a-z0-9% ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const FX_DEPOSIT: Record<string, 'usd' | 'eur'> = {
  'dolar mevduat': 'usd', 'usd mevduat': 'usd', 'euro mevduat': 'eur', 'eur mevduat': 'eur',
};

const KIND_ALIASES: Record<string, HoldingKind> = {
  mevduat: 'deposit', 'tl mevduat': 'deposit', deposit: 'deposit', vadeli: 'deposit',
  'dolar mevduat': 'deposit', 'usd mevduat': 'deposit', 'euro mevduat': 'deposit', 'eur mevduat': 'deposit',
  dolar: 'usd', usd: 'usd', 'abd dolari': 'usd',
  euro: 'eur', eur: 'eur', avro: 'eur',
  sterlin: 'gbp', gbp: 'gbp', pound: 'gbp', 'ingiliz sterlini': 'gbp',
  altin: 'gold', 'gram altin': 'gold', gold: 'gold', ceyrek: 'gold', 'ceyrek altin': 'gold', yarim: 'gold',
  'yarim altin': 'gold', tam: 'gold', 'tam altin': 'gold', cumhuriyet: 'gold', 'cumhuriyet altini': 'gold',
  hisse: 'stock', 'hisse senedi': 'stock', bist: 'stock', stock: 'stock',
  fon: 'fund', 'yatirim fonu': 'fund', tefas: 'fund', fund: 'fund',
  'abd hissesi': 'usStock', 'abd hisse': 'usStock', 'us stock': 'usStock', 'yabanci hisse': 'usStock', nasdaq: 'usStock', nyse: 'usStock',
  etf: 'etf', 'borsa yatirim fonu': 'etf',
  kripto: 'crypto', 'kripto para': 'crypto', crypto: 'crypto', coin: 'crypto',
  diger: 'other', other: 'other',
};

const GOLD_ALIASES: Record<string, GoldType> = {
  gram: 'gram', 'gram altin': 'gram', ceyrek: 'ceyrek', 'ceyrek altin': 'ceyrek', yarim: 'yarim', 'yarim altin': 'yarim',
  tam: 'tam', 'tam altin': 'tam', cumhuriyet: 'cumhuriyet', 'cumhuriyet altini': 'cumhuriyet', ata: 'cumhuriyet',
};

function toNumber(v: unknown): number | undefined {
  if (typeof v === 'number') return Number.isFinite(v) ? v : undefined;
  if (v === undefined || v === null || String(v).trim() === '') return undefined;
  return parseAmount(String(v).replace('%', ''));
}

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

/** Excel serial numbers, yyyy-aa-gg, gg.aa.yyyy and gg/aa/yyyy. */
export function toISODateCell(v: unknown): string | undefined {
  const iso = dateCell(v);
  // "2025-13-01" or "31.02.2025" would become an invalid date that later breaks the screens.
  return iso && isRealDate(iso) ? iso : undefined;
}

function dateCell(v: unknown): string | undefined {
  if (typeof v === 'number' && v > 20_000 && v < 80_000) {
    const d = XLSX.SSF.parse_date_code(v);
    return d ? `${d.y}-${pad(d.m)}-${pad(d.d)}` : undefined;
  }
  // A cell date is local midnight; toISOString would move it to the day before in Turkey (UTC+3).
  if (v instanceof Date && !Number.isNaN(v.getTime())) return toISODate(v);
  const s = String(v ?? '').trim();
  let m = /^(\d{4})[-./](\d{1,2})[-./](\d{1,2})/.exec(s);
  if (m) return `${m[1]}-${pad(+m[2])}-${pad(+m[3])}`;
  m = /^(\d{1,2})[./](\d{1,2})[./](\d{4})/.exec(s);
  if (m) return `${m[3]}-${pad(+m[2])}-${pad(+m[1])}`;
  return undefined;
}

/** `note` explains a row that was handled on purpose (a sell subtracted, a dividend skipped). */
export type ImportRow = {
  line: number;
  holding?: Holding;
  errors: string[];
  note?: string;
  /** a sell matched to its buys, or a lot sold in full: counted, not listed one by one */
  routine?: boolean;
};

type Sell = { line: number; kind: HoldingKind; name: string; quantity: number; /** when the row has a readable date */ date?: string };

/** Which column holds which field; the user can change what was detected. */
export type ColumnMap = Partial<Record<Field, number>>;

const filled = (r: unknown) => (Array.isArray(r) ? r.filter((c) => String(c ?? '').trim() !== '').length : 0);

/**
 * The header row: among the first 15, the first that names at least two known columns, else the
 * first with two or more cells (exports often start with a title or an account line).
 */
export function findHeader(rows: unknown[][]): { index: number; header: string[] } | undefined {
  const top = rows.slice(0, 15);
  let index = top.findIndex((r) => Object.keys(detectColumns((r as unknown[]).map(normalise))).length >= 2 && filled(r) >= 2);
  if (index < 0) index = top.findIndex((r) => filled(r) >= 2);
  if (index < 0) index = rows.findIndex((r) => filled(r) >= 1);
  return index < 0 ? undefined : { index, header: (rows[index] as unknown[]).map((c) => String(c ?? '').trim()) };
}

/** Columns recognised by their usual names. */
export function detectColumns(header: string[]): ColumnMap {
  const names = header.map(normalise);
  const col: ColumnMap = {};
  for (const [field, aliases] of Object.entries(HEADER_ALIASES) as [Field, string[]][]) {
    const i = names.findIndex((h) => aliases.includes(h));
    if (i >= 0) col[field] = i;
  }
  return col;
}

export type ImportOptions = {
  /** columns chosen by the user; detected when left out */
  columns?: ColumnMap;
  headerIndex?: number;
  /** the type of every row when the file has no type column */
  kind?: HoldingKind;
};

/** Maps a sheet (array of rows) to holdings with per-row errors. */
export function rowsToHoldings(rows: unknown[][], today: string, id: () => string, opts: ImportOptions = {}): ImportRow[] {
  const found = findHeader(rows);
  const headerIndex = opts.headerIndex ?? found?.index;
  if (headerIndex === undefined || headerIndex < 0) return [];
  const col: ColumnMap = opts.columns ?? detectColumns((rows[headerIndex] as unknown[]).map((c) => String(c ?? '')));

  const out: ImportRow[] = [];
  const sells: Sell[] = [];
  rows.slice(headerIndex + 1).forEach((r, k) => {
    if (!Array.isArray(r) || r.every((c) => String(c ?? '').trim() === '')) return;
    const line = headerIndex + k + 2;
    const get = (f: Field) => (col[f] === undefined ? undefined : r[col[f]!]);
    const errors: string[] = [];

    const side = normalise(get('side'));
    if (side && /temettu|dividend|kar payi|bolunme|bedelsiz|split/.test(side)) {
      out.push({ line, errors: [], note: 'Temettü ya da bölünme satırı atlandı. Aldığın net temettüyü varlığı düzenlerken yazabilirsin.' });
      return;
    }

    const rawKind = normalise(get('kind'));
    // Exports with a symbol but no type column (e.g. stock trackers) are stocks.
    const kind: HoldingKind | undefined = rawKind ? KIND_ALIASES[rawKind] : (opts.kind ?? (col.name !== undefined ? 'stock' : undefined));

    // A sell is subtracted from the earlier buys of the same asset once every row is read.
    if (side && /sat|sell/.test(side)) {
      const sold = toNumber(get('quantity'));
      const soldName = String(get('name') ?? '').trim();
      if (kind && soldName && sold && sold > 0) sells.push({ line, kind, name: upperName(kind, soldName), quantity: sold, date: toISODateCell(get('date')) });
      else out.push({ line, errors: ['Satış satırında varlık adı ya da adet okunamadı'] });
      return;
    }
    if (!kind) errors.push(`Tür anlaşılamadı: “${String(get('kind') ?? '')}”`);
    const goldType = kind === 'gold' ? (GOLD_ALIASES[normalise(get('gold'))] ?? GOLD_ALIASES[rawKind] ?? 'gram') : undefined;

    const buyDate = toISODateCell(get('date'));
    if (!buyDate) errors.push('Alış tarihi okunamadı (yyyy-aa-gg)');
    else if (buyDate > today || buyDate < '2005-01-01') errors.push('Alış tarihi 2005 ile bugün arasında olmalı');

    // "Dolar mevduat" / "Euro mevduat": principal in that currency under Miktar, the day's rate under Birim maliyet.
    const depositCurrency = kind === 'deposit' ? FX_DEPOSIT[rawKind] : undefined;
    const quantity = kind === 'deposit' && !depositCurrency ? 1 : toNumber(get('quantity'));
    if (!(quantity && quantity > 0)) errors.push('Miktar sıfırdan büyük olmalı');
    const total = toNumber(get('total'));
    const cost = toNumber(get('cost')) ?? (total && quantity ? total / quantity : undefined);
    if (!(cost && cost > 0)) errors.push('Birim maliyet ya da tutar sıfırdan büyük olmalı');
    const gross = toNumber(get('gross'));
    const term = toNumber(get('term'));
    if (kind === 'deposit' && gross === undefined) errors.push('Mevduat için brüt faiz gerekli');
    if (kind === 'deposit' && term !== undefined && !(term >= 1 && term <= MAX_TERM_DAYS)) {
      errors.push(`Vade 1 ile ${MAX_TERM_DAYS} gün arasında olmalı`);
    }

    if (errors.length || !kind || !buyDate || !cost || !quantity) {
      out.push({ line, errors });
      return;
    }
    const name =
      String(get('name') ?? '').trim() ||
      (goldType ? GOLD_LABELS[goldType] : depositCurrency ? `${depositCurrency === 'usd' ? 'Dolar' : 'Euro'} mevduat` : KIND_LABELS[kind]);
    out.push({
      line,
      errors: [],
      holding: {
        id: id(),
        kind,
        name: upperName(kind, name),
        buyDate,
        quantity,
        unitCost: cost,
        currentPrice: toNumber(get('current')),
        grossRate: kind === 'deposit' ? gross : undefined,
        termDays: kind === 'deposit' ? Math.round(term ?? 32) : undefined,
        withholding: kind === 'deposit' ? toNumber(get('withholding')) : undefined,
        depositCurrency,
        goldType,
        dividends: paysDividends(kind) ? toNumber(get('dividends')) : undefined,
      },
    });
  });
  applySells(out, sells);
  return out.sort((a, b) => a.line - b.line);
}

/** Tickers and fund codes upper case, the way the price feeds spell them. */
function upperName(kind: HoldingKind, name: string): string {
  if (kind === 'stock' || kind === 'fund') return name.toLocaleUpperCase('tr-TR');
  if (kind === 'usStock' || kind === 'etf' || kind === 'crypto') return name.toUpperCase();
  return name;
}

/**
 * Subtracts each sell from the oldest buys of the same asset first (FIFO), so a broker's or
 * another tracker's full trade history imports as what is held today. A lot sold in full is
 * not added; the remaining lots keep their own date and cost. A sell never touches shares bought
 * after it: those are still held, and what was sold was bought before the file starts.
 */
function applySells(out: ImportRow[], sells: Sell[]) {
  for (const sell of [...sells].sort((a, b) => (a.date ?? '').localeCompare(b.date ?? ''))) {
    const lots = out
      .filter((r) => r.holding && r.holding.kind === sell.kind && r.holding.name === sell.name && (!sell.date || r.holding.buyDate <= sell.date))
      .sort((a, b) => a.holding!.buyDate.localeCompare(b.holding!.buyDate));
    let left = sell.quantity;
    for (const lot of lots) {
      if (left <= 0) break;
      const take = Math.min(left, lot.holding!.quantity);
      left -= take;
      const remaining = lot.holding!.quantity - take;
      if (remaining > 1e-9) lot.holding = { ...lot.holding!, quantity: remaining };
      else {
        lot.holding = undefined;
        lot.note = 'Tamamı satılmış; eklenmedi.';
        lot.routine = true;
      }
    }
    out.push(
      left > 1e-9
        ? // Usually shares bought before the file starts (a statement covers a date range).
          { line: sell.line, errors: [], note: `${sell.name}: ${groupQty(left)} adet satışın alışı dosyada yok; dosyanın başladığı tarihten önce alınmış olmalı.` }
        : { line: sell.line, errors: [], note: `${sell.name}: ${groupQty(sell.quantity)} adet satış, önceki alışlardan düşüldü.`, routine: true },
    );
  }
}

function groupQty(n: number): string {
  return new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 8 }).format(n);
}

/** ';' for a file that uses it. Judged on the first lines together: a title line often has none. */
export function csvSeparator(text: string): ';' | undefined {
  const lines = text.split('\n', 15);
  // A decimal comma ("38,25") is not a separator, so lines are compared by whether ';' appears at all.
  const semicolons = lines.filter((l) => l.includes(';')).length;
  const commas = lines.filter((l) => !l.includes(';') && l.includes(',')).length;
  return semicolons > commas ? ';' : undefined;
}

/** The rows of an .xlsx/.xls/.csv file: the "İşlemler" sheet if present, else the first sheet. */
export function sheetRows(data: Uint8Array | string): unknown[][] {
  const isText = typeof data === 'string';
  // Turkish CSV files are usually separated by semicolons because the comma is the decimal mark.
  const fs = isText ? csvSeparator(data) : undefined;
  // Text files are read raw, so "38,25" and "1.000" reach our Turkish-aware number parser intact.
  const wb = XLSX.read(data, { type: isText ? 'string' : 'array', cellDates: false, ...(isText && { raw: true }), ...(fs && { FS: fs }) });
  const ws = wb.Sheets[SHEET] ?? wb.Sheets[wb.SheetNames[0]];
  return XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, raw: true, defval: '' });
}

export function parseSpreadsheet(data: Uint8Array | string, today: string, id: () => string): ImportRow[] {
  return rowsToHoldings(sheetRows(data), today, id);
}

function holdingRow(h: Holding): (string | number)[] {
  const kind = h.depositCurrency ? `${h.depositCurrency === 'usd' ? 'Dolar' : 'Euro'} mevduat` : KIND_LABELS[h.kind];
  return [
    h.goldType && h.goldType !== 'gram' ? 'Altın' : kind,
    h.name,
    h.buyDate,
    h.quantity,
    h.unitCost,
    h.currentPrice ?? '',
    h.grossRate ?? '',
    h.termDays ?? '',
    h.withholding ?? '',
    h.goldType ? GOLD_LABELS[h.goldType] : '',
    h.dividends ?? '',
  ];
}

function typesSheet(): XLSX.WorkSheet {
  return XLSX.utils.aoa_to_sheet([
    ['Tür', 'Ne zaman', 'Not'],
    ['TL mevduat', 'Vadeli hesap', 'Miktar 1; Birim maliyet = anapara; Brüt faiz ve Vade gerekli; Stopaj boşsa vadeye göre otomatik'],
    ['Dolar', 'USD', 'Miktar = dolar; Birim maliyet = alış kuru'],
    ['Dolar mevduat', 'USD vadeli hesap', 'Miktar = yatırılan dolar; Birim maliyet = o günkü kur; Brüt faiz ve Vade gerekli; Stopaj boşsa %25'],
    ['Euro mevduat', 'EUR vadeli hesap', 'Miktar = yatırılan euro; Birim maliyet = o günkü kur; Brüt faiz ve Vade gerekli; Stopaj boşsa %25'],
    ['Euro', 'EUR', 'Miktar = euro; Birim maliyet = alış kuru'],
    ['Sterlin', 'GBP', 'Miktar = sterlin; Birim maliyet = alış kuru'],
    ['Altın', 'Gram ya da ziynet', 'Altın türü: Gram altın, Çeyrek altın, Yarım altın, Tam altın, Cumhuriyet altını'],
    ['Hisse', 'BIST', 'Ad = hisse kodu (THYAO); Güncel birim fiyat elle'],
    ['Fon', 'TEFAS', 'Ad = fon kodu (TTE); Güncel birim fiyat elle'],
    ['Diğer', 'Her şey', 'Güncel birim fiyat elle'],
    [],
    ['Tarihler yyyy-aa-gg biçiminde (2025-10-22). Ondalık için virgül ya da nokta kullanılabilir.'],
  ]);
}

function book(rows: (string | number)[][]): Uint8Array {
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([[...COLUMNS], ...rows]), SHEET);
  XLSX.utils.book_append_sheet(wb, typesSheet(), 'Varlık Tipleri');
  return new Uint8Array(XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer);
}

/** Empty template with one example row the user overwrites. */
export function templateWorkbook(): Uint8Array {
  return book([['TL mevduat', 'Örnek mevduat (bu satırı sil)', '2025-10-22', 1, 100000, '', 42, 32, '', '']]);
}

/** Every holding, in the same columns the importer reads, so the file round-trips. */
export function exportWorkbook(holdings: Holding[]): Uint8Array {
  return book(holdings.filter((h) => !h.sample).map(holdingRow));
}

/** The same lot: asset, buy date, quantity and unit cost all match. */
export function sameLot(a: Holding, b: Holding): boolean {
  const near = (x: number | undefined, y: number | undefined) => (x ?? 0) === (y ?? 0) || Math.abs((x ?? 0) - (y ?? 0)) < 1e-6;
  return (
    a.kind === b.kind &&
    a.name.toLocaleUpperCase('tr-TR') === b.name.toLocaleUpperCase('tr-TR') &&
    a.buyDate === b.buyDate &&
    near(a.quantity, b.quantity) &&
    near(a.unitCost, b.unitCost) &&
    (a.depositCurrency ?? '') === (b.depositCurrency ?? '') &&
    (a.goldType ?? '') === (b.goldType ?? '')
  );
}

/**
 * Leaves out lots the portfolio already has, so importing two overlapping statements (or the same
 * file twice) adds each lot once. Each existing lot is matched at most once, so two genuinely
 * identical buys in one file still both count when only one is saved.
 */
export function withoutExisting(rows: ImportRow[], existing: Holding[]): { rows: ImportRow[]; already: number } {
  const pool = [...existing];
  let already = 0;
  const kept = rows.map((r) => {
    if (!r.holding) return r;
    const i = pool.findIndex((h) => sameLot(h, r.holding!));
    if (i < 0) return r;
    pool.splice(i, 1);
    already += 1;
    return { ...r, holding: undefined, note: `${r.holding.name}: bu alış zaten ekli; tekrar eklenmedi.`, routine: true };
  });
  return { rows: kept, already };
}

const DAY = 86_400_000;

/**
 * One line per asset: several buys of the same stock, fund or coin become one holding with the
 * weighted average cost. Real return needs a buy date, so the merged line takes the
 * money-weighted average date (when the money went in, on average) rather than the first buy,
 * which would charge the later buys inflation they never saw. Deposits stay separate (each has
 * its own rate and term).
 */
/** Same asset: what mergeLots groups by. */
export function lotKey(h: Holding): string {
  return `${h.kind}|${h.name.toLocaleUpperCase('tr-TR')}|${h.goldType ?? ''}|${h.depositCurrency ?? ''}`;
}

export function mergeLots(rows: ImportRow[]): ImportRow[] {
  const key = lotKey;
  const groups = new Map<string, ImportRow[]>();
  for (const r of rows) {
    if (!r.holding || r.holding.kind === 'deposit') continue;
    const k = key(r.holding);
    groups.set(k, [...(groups.get(k) ?? []), r]);
  }
  const merged = new Map<ImportRow, ImportRow>();
  for (const lots of groups.values()) {
    if (lots.length < 2) continue;
    const hs = lots.map((r) => r.holding!);
    const quantity = hs.reduce((s, h) => s + h.quantity, 0);
    const cost = hs.reduce((s, h) => s + h.quantity * h.unitCost, 0);
    const when = hs.reduce((s, h) => s + h.quantity * h.unitCost * Date.parse(`${h.buyDate}T00:00:00Z`), 0) / cost;
    const buyDate = new Date(Math.round(when / DAY) * DAY).toISOString().slice(0, 10);
    const first = lots[0];
    const unitCost = cost / quantity;
    const dividends = hs.reduce((s, h) => s + (h.dividends ?? 0), 0) || undefined;
    merged.set(first, {
      ...first,
      holding: { ...hs[0], quantity, unitCost, buyDate, dividends, currentPrice: hs.find((h) => h.currentPrice !== undefined)?.currentPrice },
      note: `${hs[0].name}: ${lots.length} alış tek satırda birleştirildi; ağırlıklı ortalama maliyet ₺${amountsMasked() ? '•••••' : new Intl.NumberFormat('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 4 }).format(unitCost)}, ortalama alış tarihi ${formatLongDate(buyDate)}.`,
    });
    for (const r of lots.slice(1)) merged.set(r, { ...r, holding: undefined, note: `${r.holding!.name}: birleştirildi.`, routine: true });
  }
  return rows.map((r) => merged.get(r) ?? r);
}
