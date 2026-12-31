import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button, Field } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { fromMinor, toMinor } from '@/lib/budget/calc';
import { parseAmount } from '@/lib/format';

/** A button that opens an amount field to set, change or remove a lira limit. Amounts in minor units. */
export function LimitEditor({ label, set, change, value, placeholder, onSave }: {
  label: string;
  /** the button without a limit, and with one */
  set: string;
  change: string;
  value?: number;
  placeholder: string;
  onSave: (minor: number | undefined) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState('');
  const done = (minor: number | undefined) => {
    onSave(minor);
    setEditing(false);
  };
  if (!editing) {
    return (
      <Button
        title={value ? change : set}
        kind="secondary"
        compact
        onPress={() => {
          setText(value ? String(fromMinor(value)).replace('.', ',') : '');
          setEditing(true);
        }}
      />
    );
  }
  return (
    <>
      <Field label={label} prefix="₺" keyboardType="decimal-pad" autoFocus placeholder={placeholder} value={text} onChangeText={setText} />
      <View style={styles.pair}>
        <View style={styles.flex}>
          <Button title="Kaydet" disabled={!parseAmount(text)} onPress={() => done(toMinor(parseAmount(text)!))} />
        </View>
        <View style={styles.flex}>
          <Button title={value ? 'Kaldır' : 'Vazgeç'} kind="secondary" onPress={() => (value ? done(undefined) : setEditing(false))} />
        </View>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  pair: { flexDirection: 'row', gap: Spacing.two },
});
