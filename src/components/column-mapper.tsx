import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Card, Choice } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import type { ColumnMap, Field } from '@/lib/spreadsheet';
import { KIND_LABELS, type HoldingKind } from '@/lib/types';

const NONE = '-';

/** The fields a user can point at a column, required ones first. */
const FIELDS: { field: Field; label: string; required?: boolean }[] = [
  { field: 'name', label: 'Varlık adı ya da kodu', required: true },
  { field: 'date', label: 'Alış tarihi', required: true },
  { field: 'quantity', label: 'Adet / miktar', required: true },
  { field: 'cost', label: 'Birim fiyat (alış)' },
  { field: 'total', label: 'Toplam tutar (birim fiyat yoksa)' },
  { field: 'side', label: 'Alış / satış (varsa)' },
  { field: 'kind', label: 'Tür (varsa)' },
];

const KINDS: HoldingKind[] = ['stock', 'fund', 'usStock', 'etf', 'crypto', 'usd', 'eur', 'gold', 'other'];

/**
 * "Hangi sütun ne?": the user's own spreadsheet, any layout. Detected columns come pre-selected;
 * each field can be pointed at another column or at none.
 */
export function ColumnMapper({
  header,
  columns,
  onColumns,
  kind,
  onKind,
}: {
  header: string[];
  columns: ColumnMap;
  onColumns: (c: ColumnMap) => void;
  kind: HoldingKind;
  onKind: (k: HoldingKind) => void;
}) {
  const options = [{ value: NONE, label: 'Yok' }, ...header.map((h, i) => ({ value: String(i), label: h || `${i + 1}. sütun` }))];
  const missing = FIELDS.filter((f) => f.required && columns[f.field] === undefined).map((f) => f.label);
  const noPrice = columns.cost === undefined && columns.total === undefined;

  return (
    <Card>
      <ThemedText type="smallBold">Sütunları eşleştir</ThemedText>
      <ThemedText type="small" themeColor="textSecondary">
        Dosyandaki sütunlardan hangisinin ne olduğunu seç. Tanıdıklarımızı seçtik; değiştirebilirsin.
      </ThemedText>
      {FIELDS.map((f) => (
        <View key={f.field} style={styles.field}>
          <ThemedText type="small">
            {f.label}
            {f.required ? ' *' : ''}
          </ThemedText>
          <Choice
            options={options}
            value={columns[f.field] === undefined ? NONE : String(columns[f.field])}
            onChange={(v) => onColumns({ ...columns, [f.field]: v === NONE ? undefined : Number(v) })}
          />
        </View>
      ))}
      {columns.kind === undefined && (
        <View style={styles.field}>
          <ThemedText type="small">Tür sütunu yok: bu dosyadaki varlıklar</ThemedText>
          <Choice options={KINDS.map((k) => ({ value: k, label: KIND_LABELS[k] }))} value={kind} onChange={onKind} />
        </View>
      )}
      {(missing.length > 0 || noPrice) && (
        <ThemedText type="small" themeColor="textSecondary">
          Eksik: {[...missing, ...(noPrice ? ['birim fiyat ya da toplam tutar'] : [])].join(', ')}.
        </ThemedText>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  field: { gap: Spacing.one },
});
