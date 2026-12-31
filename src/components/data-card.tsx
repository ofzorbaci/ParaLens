import { useState } from 'react';

import { ImportButtons } from '@/components/import-buttons';
import { ThemedText } from '@/components/themed-text';
import { Button, Card } from '@/components/ui';
import { todayISO } from '@/lib/format';
import { exportWorkbook } from '@/lib/spreadsheet';
import { shareWorkbook } from '@/lib/spreadsheet-file';
import { deleteBudget } from '@/state/budget';
import { deleteAllData, useStore } from '@/state/store';

/** "Tüm verimi sil": there is no account, so this removes everything kept on the phone. */
export function DataCard() {
  const [confirming, setConfirming] = useState(false);
  const [done, setDone] = useState(false);
  const holdings = useStore((s) => s.allHoldings);
  return (
    <Card>
      <ThemedText type="smallBold">Verilerim</ThemedText>
      <ThemedText type="caption" themeColor="textSecondary">
        Verin senin: Excel’e aktar ya da Excel’den ekle.
      </ThemedText>
      <Button
        title="Excel’e aktar"
        kind="secondary"
        disabled={holdings.length === 0}
        onPress={() => shareWorkbook(exportWorkbook(holdings), `paralens-${todayISO()}.xlsx`)}
      />
      <ImportButtons />
      <ThemedText type="small" themeColor="textSecondary">
        Veriler yalnızca bu telefonda. Silersen kalıcı olarak gider; şifreli yedek dosyaların ve aboneliğin kalır.
      </ThemedText>
      {done ? (
        <ThemedText type="caption" themeColor="textSecondary">
          Tüm verilerin silindi.
        </ThemedText>
      ) : (
        <Button
          title={confirming ? 'Emin misin? Hepsini kalıcı olarak sil' : 'Tüm verilerimi sil'}
          kind="danger"
          onPress={async () => {
            if (!confirming) return setConfirming(true);
            await Promise.all([deleteAllData(), deleteBudget()]);
            setDone(true);
          }}
        />
      )}
    </Card>
  );
}
