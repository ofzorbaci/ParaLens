import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { ColumnMapper } from '@/components/column-mapper';
import { ThemedText } from '@/components/themed-text';
import { Button, Card, Disclaimer, IconButton, Screen } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { formatDate, formatTL, todayISO } from '@/lib/format';
import { isBrokerStatement, parseBrokerStatement } from '@/lib/broker-statement';
import { pdfLines, PdfTimeout } from '@/lib/budget/statement-pdf';
import { planImport } from '@/lib/import-plan';
import { detectColumns, findHeader, rowsToHoldings, sheetRows, templateWorkbook, type ColumnMap, type ImportRow } from '@/lib/spreadsheet';
import { pickSpreadsheet, shareWorkbook } from '@/lib/spreadsheet-file';
import { KIND_LABELS, type HoldingKind } from '@/lib/types';
import { plausibilityWarnings } from '@/lib/validate';
import { newId } from '@/lib/ids';
import { addHoldings, useStore } from '@/state/store';

/** Bulk import from Excel/CSV with a preview: nothing is written until the user confirms. */
export default function ImportScreen() {
  const theme = useTheme();
  const prices = useStore((s) => s.prices);
  const [file, setFile] = useState<string>();
  // A PDF statement gives rows straight away; a spreadsheet keeps its cells so the columns can be re-matched.
  const [pdfRows, setPdfRows] = useState<ImportRow[]>();
  const [sheet, setSheet] = useState<{ cells: unknown[][]; headerIndex: number; header: string[] }>();
  const [columns, setColumns] = useState<ColumnMap>({});
  const [kind, setKind] = useState<HoldingKind>('stock');
  const sheetParsed = useMemo(
    () => (sheet ? rowsToHoldings(sheet.cells, todayISO(), newId, { headerIndex: sheet.headerIndex, columns, kind }) : undefined),
    [sheet, columns, kind],
  );
  const rows = pdfRows ?? sheetParsed;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [progress, setProgress] = useState<string>();
  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));

  const allHoldings = useStore((s) => s.allHoldings);
  const activePortfolio = useStore((s) => s.settings.activePortfolio);
  // Lots already in this portfolio are left out, so two overlapping statements add each buy once.
  const existing = allHoldings.filter((h) => !h.sample && h.portfolioId === activePortfolio);
  const checked = rows ? planImport(rows, existing) : undefined;
  const valid = checked?.rows.filter((r) => r.holding) ?? [];
  const invalid = checked?.rows.filter((r) => r.errors.length > 0) ?? [];
  const notes = checked?.rows.filter((r) => r.note && r.errors.length === 0 && !r.routine) ?? [];
  const already = checked?.already ?? 0;
  const routine = (checked?.rows.filter((r) => r.routine).length ?? 0) - already;

  const pick = async () => {
    setError(undefined);
    setBusy(true);
    try {
      const picked = await pickSpreadsheet();
      if (!picked) return;
      setFile(picked.name);
      setPdfRows(undefined);
      setSheet(undefined);
      // A broker's PDF statement ("Hesap Ekstresi"): its trade lines go through the same importer.
      if (/\.pdf$/i.test(picked.name) && typeof picked.data !== 'string') {
        setProgress('PDF açılıyor…');
        const lines = await pdfLines(picked.data, (done, total) => setProgress(`Ekstre okunuyor: ${done} / ${total} sayfa`));
        if (!isBrokerStatement(lines)) {
          setError('Bu PDF’te hisse alış ya da satış satırı bulamadık. Aracı kurumunun hesap ekstresini seçtiysen, bu kurumun düzenini henüz tanımıyor olabiliriz: varlıklarını Excel şablonuyla yükleyebilirsin.');
          return;
        }
        setPdfRows(parseBrokerStatement(lines, todayISO(), newId));
        return;
      }
      const cells = sheetRows(picked.data);
      const found = findHeader(cells);
      if (!found) {
        setError('Dosyada okunacak satır bulunamadı.');
        return;
      }
      setColumns(detectColumns(found.header));
      setKind('stock');
      setSheet({ cells, headerIndex: found.index, header: found.header });
    } catch (e) {
      if (e instanceof PdfTimeout) {
        setError(`${e.message}: okuma çok uzun sürdü. Uygulamayı kapatıp yeniden dene; sürerse bize bildir.`);
        return;
      }
      setError('Dosya okunamadı. Excel (.xlsx, .xls), CSV ya da aracı kurum PDF ekstresi olduğundan emin ol.');
    } finally {
      setProgress(undefined);
      setBusy(false);
    }
  };

  return (
    <Screen tabs={false}>
      <View style={styles.header}>
        <IconButton name={{ ios: 'chevron.left', android: 'arrow_back', web: 'arrow_back' }} label="Geri" onPress={close} />
        <ThemedText style={styles.title}>İçe aktar</ThemedText>
      </View>

      <Card>
        <ThemedText type="smallBold">Dosyanı seç</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          Kendi Excel tablon olduğu gibi gelebilir: sütunları bir sonraki adımda sen eşleştirirsin. Aracı kurumunun ya da
          başka bir uygulamanın Excel/CSV dosyası ya da PDF hesap ekstresi de olur. İşlem geçmişindeki satışlar en eski
          alışlardan düşülür, temettü satırları atlanır; elinde kalan varlıklar eklenir. Ekstre yalnızca seçtiğin tarih
          aralığını kapsar: daha önce aldığın hisseler için not düşeriz.
        </ThemedText>
        <Button title="Excel, CSV ya da PDF seç" onPress={pick} disabled={busy} />
        {busy && <ActivityIndicator />}
        {progress && (
          <ThemedText type="small" themeColor="textSecondary">
            {progress}
          </ThemedText>
        )}
        {error && <ThemedText type="small" style={{ color: theme.negative }}>{error}</ThemedText>}
      </Card>

      {sheet && (
        <ColumnMapper header={sheet.header} columns={columns} onColumns={setColumns} kind={kind} onKind={setKind} />
      )}

      {rows && rows.length > 0 && (
        <Card>
          <ThemedText type="smallBold">Kontrol et</ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            {file} · {valid.length} yeni varlık{invalid.length ? `, ${invalid.length} satır okunamadı` : ''}. Onaylamadan
            hiçbir kayıt yazılmaz.
          </ThemedText>
          {(checked?.replace.length ?? 0) > 0 && (
            <ThemedText type="small" themeColor="textSecondary">
              Aynı hissenin uygulamadaki {checked!.replace.length} ayrı satırı, birleştirilmiş tek satırla değiştirilecek.
            </ThemedText>
          )}
          {already > 0 && (
            <ThemedText type="small" themeColor="textSecondary">
              {already} varlık zaten ekli (aynı hisse, tarih, adet ve fiyat); tekrar eklenmeyecek.
            </ThemedText>
          )}
          {valid.map((r) => {
            const h = r.holding!;
            const warn = plausibilityWarnings(h, { prices })[0];
            return (
              <View key={r.line} style={[styles.row, { borderColor: theme.border }]}>
                <ThemedText type="smallBold">
                  {h.name} · {KIND_LABELS[h.kind]}
                </ThemedText>
                <ThemedText type="small" themeColor="textSecondary">
                  {formatDate(h.buyDate)} · {h.kind === 'deposit' ? formatTL(h.unitCost) : `${h.quantity} × ${formatTL(h.unitCost, true)}`}
                  {h.grossRate !== undefined ? ` · brüt %${h.grossRate}` : ''}
                </ThemedText>
                {warn && (
                  <ThemedText type="small" style={{ color: theme.negative }}>
                    Kontrol et: {warn.message}
                  </ThemedText>
                )}
              </View>
            );
          })}
          {routine > 0 && (
            <ThemedText type="small" themeColor="textSecondary">
              {routine} satır işlendi (satışlar alışlardan düşüldü, aynı hissenin alışları birleştirildi); elinde kalan adetler hesaplandı.
            </ThemedText>
          )}
          {notes.map((r) => (
            <ThemedText key={`n${r.line}`} type="small" themeColor="textSecondary">
              Satır {r.line}: {r.note}
            </ThemedText>
          ))}
          {invalid.map((r) => (
            <View key={r.line} style={[styles.row, { borderColor: theme.negativeBorder }]}>
              <ThemedText type="smallBold" style={{ color: theme.negative }}>
                Satır {r.line} okunamadı
              </ThemedText>
              <ThemedText type="small" style={{ color: theme.negative }}>
                {r.errors.join(' · ')}
              </ThemedText>
            </View>
          ))}
          <Button
            title={`${valid.length} varlığı ekle`}
            disabled={valid.length === 0}
            onPress={() => {
              addHoldings(checked!.add, checked!.replace);
              router.replace('/holdings');
            }}
          />
        </Card>
      )}

      <Card>
        <ThemedText type="small" themeColor="textSecondary">
          Tablon yoksa: şablonu indir, her varlığı bir satıra yaz, sonra yukarıdan seç.
        </ThemedText>
        <Button title="Excel şablonunu indir" kind="secondary" onPress={() => shareWorkbook(templateWorkbook(), 'paralens-sablon.xlsx')} />
      </Card>

      <Disclaimer text="Dosyan telefonunda okunur; hiçbir sunucuya gönderilmez." />
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  title: { fontSize: 26, lineHeight: 32, fontWeight: 800, flex: 1 },
  row: { borderTopWidth: 1, paddingTop: Spacing.two, gap: 2 },
});
