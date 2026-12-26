import { describe, expect, it } from 'vitest';

import { csvSeparator, findHeader, exportWorkbook, parseSpreadsheet, rowsToHoldings, templateWorkbook, toISODateCell, mergeLots, withoutExisting } from '../spreadsheet';
import type { Holding } from '../types';

let n = 0;
const id = () => `h${++n}`;
const today = '2026-10-29';

describe('dates', () => {
  it('reads Excel serials and the common text formats', () => {
    expect(toISODateCell(45952)).toBe('2025-10-22');
    expect(toISODateCell('2025-10-22')).toBe('2025-10-22');
    // A cell date is local midnight; it must not slip to the day before east of UTC.
    expect(toISODateCell(new Date(2025, 9, 22))).toBe('2025-10-22');
    expect(toISODateCell('22.10.2025')).toBe('2025-10-22');
    expect(toISODateCell('5/3/2024')).toBe('2024-03-05');
    expect(toISODateCell('dün')).toBeUndefined();
  });
});

describe('import', () => {
  it('reads the template columns and flags bad rows without dropping good ones', () => {
    const rows = [
      ['Tür', 'Ad', 'Alış tarihi', 'Miktar', 'Birim maliyet (TL)', 'Güncel birim fiyat (TL)', 'Brüt faiz (%)', 'Vade (gün)', 'Stopaj (%)', 'Altın türü'],
      ['TL mevduat', 'Ziraat', '2025-10-22', '', '100.000', '', '42', '32', '', ''],
      ['Altın', '', '2026-01-10', 4, '9.500', '', '', '', '', 'Çeyrek altın'],
      ['Hisse', 'thyao', '2026-02-01', 100, '250,5', '260', '', '', '', ''],
      ['Tahvil', 'TRT2027', '2026-02-01', 1, 100, '', '', '', '', ''],
      ['Dolar', '', '2030-01-01', 100, 40, '', '', '', '', ''],
    ];
    const r = rowsToHoldings(rows, today, id);
    expect(r.map((x) => !!x.holding)).toEqual([true, true, true, false, false]);
    expect(r[0].holding).toMatchObject({ kind: 'deposit', unitCost: 100000, quantity: 1, grossRate: 42, termDays: 32 });
    expect(r[1].holding).toMatchObject({ kind: 'gold', goldType: 'ceyrek', name: 'Çeyrek altın', quantity: 4 });
    expect(r[2].holding).toMatchObject({ kind: 'stock', name: 'THYAO', unitCost: 250.5, currentPrice: 260 });
    expect(r[3].errors[0]).toMatch(/Tür/);
    expect(r[4].errors[0]).toMatch(/bugün/);
    expect(r[4].line).toBe(6);
  });

  it('reads US stocks, ETFs and crypto rows with their symbol uppercased', () => {
    const rows = [
      ['Tür', 'Ad', 'Alış tarihi', 'Miktar', 'Birim maliyet (TL)'],
      ['ABD hissesi', 'aapl', '2026-02-01', 10, '8.000'],
      ['ETF', 'spy', '2026-02-01', 2, '25.000'],
      ['Kripto', 'btc', '2026-02-01', '0,05', '3.000.000'],
    ];
    const r = rowsToHoldings(rows, today, id);
    expect(r.map((x) => [x.holding?.kind, x.holding?.name, x.holding?.quantity])).toEqual([
      ['usStock', 'AAPL', 10],
      ['etf', 'SPY', 2],
      ['crypto', 'BTC', 0.05],
    ]);
  });

  it('understands a stock tracker export without a type column and subtracts sells', () => {
    const rows = [
      ['Sembol', 'İşlem Tipi', 'Adet', 'Alış Fiyatı', 'Tarih'],
      ['ASELS', 'Alış', 50, 60.25, '15.03.2026'],
      ['ASELS', 'Satış', 10, 70, '01.06.2026'],
    ];
    const r = rowsToHoldings(rows, today, id);
    expect(r[0].holding).toMatchObject({ kind: 'stock', name: 'ASELS', quantity: 40, unitCost: 60.25, buyDate: '2026-03-15' });
    expect(r[1].holding).toBeUndefined();
    expect(r[1].errors).toEqual([]);
    expect(r[1].note).toMatch(/düşüldü/);
  });

  it('turns a broker trade history into what is held today (FIFO, totals, dividends)', () => {
    const rows = [
      ['İşlem Tarihi', 'Menkul Kıymet', 'İşlem Türü', 'Gerçekleşen Adet', 'İşlem Tutarı'],
      ['02.01.2026 10:15:00', 'thyao', 'Alış', 100, 30000],
      ['10.02.2026 11:00:00', 'THYAO', 'Alış', 50, 16000],
      ['01.04.2026 14:30:00', 'THYAO', 'Satış', 120, 40000],
      ['15.05.2026 09:00:00', 'THYAO', 'Temettü', 30, 300],
      ['20.05.2026 09:00:00', 'EREGL', 'Satış', 5, 200],
    ];
    const r = rowsToHoldings(rows, today, id);
    expect(r[0].holding).toBeUndefined();
    expect(r[0].note).toMatch(/Tamamı satılmış/);
    expect(r[1].holding).toMatchObject({ name: 'THYAO', quantity: 30, unitCost: 320, buyDate: '2026-02-10' });
    expect(r[2].note).toMatch(/120 adet satış/);
    expect(r[3].note).toMatch(/Temettü/);
    expect(r[4].errors).toEqual([]);
    expect(r[4].note).toMatch(/EREGL: 5 adet satışın alışı dosyada yok/);
  });

  it('reads semicolon CSV with decimal commas', () => {
    const csv = 'Tür;Ad;Alış tarihi;Miktar;Birim maliyet (TL)\nDolar;;2025-05-01;1.000;38,25\n';
    const [row] = parseSpreadsheet(csv, today, id);
    expect(row.holding).toMatchObject({ kind: 'usd', quantity: 1000, unitCost: 38.25 });
  });
});

describe('export', () => {
  it('round-trips through the importer and leaves out examples', () => {
    const holdings: Holding[] = [
      { id: 'a', kind: 'deposit', name: 'Mevduat', buyDate: '2025-10-22', quantity: 1, unitCost: 100000, grossRate: 42, termDays: 32, withholding: 17.5 },
      { id: 'b', kind: 'gold', goldType: 'tam', name: 'Tam altın', buyDate: '2026-01-10', quantity: 2, unitCost: 30000 },
      { id: 'c', kind: 'usd', name: 'Örnek', buyDate: '2025-01-10', quantity: 1, unitCost: 33, sample: true },
    ];
    const back = parseSpreadsheet(exportWorkbook(holdings), today, id).map((r) => r.holding);
    expect(back).toHaveLength(2);
    expect(back[0]).toMatchObject({ kind: 'deposit', grossRate: 42, termDays: 32, withholding: 17.5 });
    expect(back[1]).toMatchObject({ kind: 'gold', goldType: 'tam', quantity: 2 });
  });

  it('produces a template whose example row imports', () => {
    const rows = parseSpreadsheet(templateWorkbook(), today, id);
    expect(rows).toHaveLength(1);
    expect(rows[0].holding?.kind).toBe('deposit');
  });
});

describe('importing the same trades twice', () => {
  const rows = [
    ['Sembol', 'İşlem Tipi', 'Adet', 'Alış Fiyatı', 'Tarih'],
    ['BIMAS', 'Alış', 10, 376.5, '03.06.2026'],
    ['ASTOR', 'Alış', 5, 255.25, '17.09.2026'],
  ];

  it('adds nothing that the portfolio already has', () => {
    const first = rowsToHoldings(rows, today, id).map((r) => r.holding!);
    const again = withoutExisting(rowsToHoldings(rows, today, id), first);
    expect(again.already).toBe(2);
    expect(again.rows.filter((r) => r.holding)).toEqual([]);
  });

  it('keeps a different lot of the same stock and matches each saved lot once', () => {
    const saved = [rowsToHoldings(rows, today, id)[0].holding!];
    const twice = [...rows, ['BIMAS', 'Alış', 10, 376.5, '03.06.2026'], ['BIMAS', 'Alış', 10, 380, '04.06.2026']];
    const r = withoutExisting(rowsToHoldings(twice, today, id), saved);
    expect(r.already).toBe(1);
    expect(r.rows.filter((x) => x.holding).map((x) => [x.holding!.name, x.holding!.unitCost])).toEqual([
      ['ASTOR', 255.25],
      ['BIMAS', 376.5],
      ['BIMAS', 380],
    ]);
  });
});

describe('several buys of the same stock', () => {
  it('become one line with the weighted cost and the money-weighted date', () => {
    const rows = [
      ['Sembol', 'İşlem Tipi', 'Adet', 'Alış Fiyatı', 'Tarih'],
      ['HLGYO', 'Alış', 100, 6, '01.01.2026'],
      ['HLGYO', 'Alış', 300, 8, '01.04.2026'],
      ['BIMAS', 'Alış', 10, 376.5, '03.06.2026'],
    ];
    const r = mergeLots(rowsToHoldings(rows, today, id));
    const held = r.filter((x) => x.holding).map((x) => x.holding!);
    expect(held).toHaveLength(2);
    // 100 × 6 + 300 × 8 = 3.000 for 400 shares → 7,50; 600 TL in January, 2.400 TL in April.
    expect(held[0]).toMatchObject({ name: 'HLGYO', quantity: 400, unitCost: 7.5 });
    expect(held[0].buyDate).toBe('2026-03-14');
    expect(held[1]).toMatchObject({ name: 'BIMAS', quantity: 10 });
    expect(r[0].note).toMatch(/2 alış tek satırda birleştirildi/);
    expect(r[1].routine).toBe(true);
  });

  it('keeps deposits apart', () => {
    const rows = [
      ['Tür', 'Ad', 'Alış tarihi', 'Miktar', 'Birim maliyet (TL)', 'Brüt faiz (%)', 'Vade (gün)'],
      ['TL mevduat', 'Mevduat', '2026-01-01', 1, 100000, 40, 32],
      ['TL mevduat', 'Mevduat', '2026-02-01', 1, 50000, 42, 32],
    ];
    expect(mergeLots(rowsToHoldings(rows, today, id)).filter((x) => x.holding)).toHaveLength(2);
  });
});

describe('any spreadsheet, with the user’s own columns', () => {
  const sheet = [
    ['Hesap: 12345 · Portföy dökümü'],
    [],
    ['Menkul', 'Lot', 'Ort. Fiyat', 'Gün'],
    ['THYAO', 10, 300, '05.02.2026'],
    ['KCHOL', 5, 150, '06.02.2026'],
  ];

  it('finds the header below a title line', () => {
    expect(findHeader(sheet)).toEqual({ index: 2, header: ['Menkul', 'Lot', 'Ort. Fiyat', 'Gün'] });
  });

  it('imports with the columns the user picked and the type they chose', () => {
    const r = rowsToHoldings(sheet, today, id, { headerIndex: 2, columns: { name: 0, quantity: 1, cost: 2, date: 3 }, kind: 'fund' });
    expect(r.map((x) => [x.holding?.kind, x.holding?.name, x.holding?.quantity, x.holding?.unitCost])).toEqual([
      ['fund', 'THYAO', 10, 300],
      ['fund', 'KCHOL', 5, 150],
    ]);
  });

  it('without a date column, says the date is missing instead of guessing', () => {
    const r = rowsToHoldings(sheet, today, id, { headerIndex: 2, columns: { name: 0, quantity: 1, cost: 2 } });
    expect(r[0].errors[0]).toMatch(/Alış tarihi/);
  });
});

describe('sells and later buys', () => {
  it('never takes a sell out of shares bought after it', () => {
    const rows = [
      ['Tarih', 'Sembol', 'İşlem', 'Adet', 'Fiyat'],
      ['2026-02-10', 'THYAO', 'Satış', 10, 300],
      ['2026-03-05', 'THYAO', 'Alış', 10, 320],
    ];
    const r = rowsToHoldings(rows, today, id);
    expect(r[1].holding).toMatchObject({ name: 'THYAO', quantity: 10, unitCost: 320 });
    expect(r[0].note).toMatch(/10 adet satışın alışı dosyada yok/);
  });

  it('subtracts sells in date order whatever order the file lists them in', () => {
    const rows = [
      ['Tarih', 'Sembol', 'İşlem', 'Adet', 'Fiyat'],
      ['2026-05-01', 'THYAO', 'Satış', 10, 350],
      ['2026-02-10', 'THYAO', 'Satış', 10, 300],
      ['2026-01-05', 'THYAO', 'Alış', 10, 280],
      ['2026-03-05', 'THYAO', 'Alış', 15, 320],
    ];
    const held = rowsToHoldings(rows, today, id).filter((x) => x.holding);
    expect(held.map((x) => [x.holding!.buyDate, x.holding!.quantity])).toEqual([['2026-03-05', 5]]);
  });
});

describe('dividends and separators', () => {
  const rows = [
    ['Tür', 'Ad', 'Alış tarihi', 'Miktar', 'Birim maliyet (TL)', 'Alınan net temettü (TL)'],
    ['Hisse', 'THYAO', '2026-01-05', 10, 300, 100],
    ['Hisse', 'THYAO', '2026-02-05', 10, 320, 50],
  ];

  it('reads net dividends and adds them up when buys merge', () => {
    const merged = mergeLots(rowsToHoldings(rows, today, id)).filter((x) => x.holding);
    expect(merged.map((x) => x.holding!.dividends)).toEqual([150]);
  });

  it('finds the semicolon below a title line, and is not misled by decimal commas', () => {
    expect(csvSeparator('Hesap hareketleri\nTarih;Ad;Tutar\n01.01.2026;A;1,5')).toBe(';');
    expect(csvSeparator('Date,Name,Amount\n2026-01-01,A,1.5')).toBeUndefined();
  });
});
