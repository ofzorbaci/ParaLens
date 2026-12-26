// Part of the add/edit holding form: dividends or profit shares received since the purchase.

import { Field } from '@/components/ui';

export function DividendField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <Field
      label="Aldığın net temettü (isteğe bağlı)"
      prefix="₺"
      keyboardType="decimal-pad"
      placeholder="0"
      value={value}
      onChangeText={onChange}
      hint="Alıştan bu yana hesabına geçen toplam. Getirine eklenir."
    />
  );
}
