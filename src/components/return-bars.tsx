import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Pct } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { formatPct } from '@/lib/format';
import { race } from '@/lib/gauge';

export type RealRow = { key: string; label: string; real: number | undefined; note?: string; strong?: boolean };

/** Real returns as bars around one shared line, inflation: right of it beat inflation, left lost to it. */
export function RealBars({ rows, onHero }: { rows: RealRow[]; onHero?: boolean }) {
  const theme = useTheme();
  // The longest bar fills its half, so the rows are comparable with each other.
  const top = Math.max(...rows.map((r) => Math.abs(r.real ?? 0)), 0.001);
  const up = onHero ? theme.heroAccent : theme.positive;
  const down = onHero ? theme.heroNegative : theme.negative;
  return (
    <View style={styles.rows}>
      {rows.map((r) => {
        const real = r.real ?? 0;
        return (
          <View key={r.key} style={styles.row}>
            <View style={styles.line}>
              <View style={styles.flex}>
                <ThemedText style={[styles.label, r.strong && styles.strong, onHero && { color: theme.heroText }]}>{r.label}</ThemedText>
                {r.note ? (
                  <ThemedText type="small" themeColor="textSecondary">
                    {r.note}
                  </ThemedText>
                ) : null}
              </View>
              {onHero ? (
                <ThemedText style={[styles.label, styles.strong, { color: real >= 0 ? up : down }]}>{formatPct(real)}</ThemedText>
              ) : (
                <Pct ratio={r.real} size={18} />
              )}
            </View>
            <View style={[styles.track, { backgroundColor: onHero ? theme.heroTrack : theme.backgroundSelected }]}>
              <View
                style={[
                  styles.bar,
                  { width: `${(Math.abs(real) / top) * 50}%`, backgroundColor: real >= 0 ? up : down },
                  real >= 0 ? styles.fromMiddle : styles.toMiddle,
                ]}
              />
              <View style={[styles.middle, { backgroundColor: onHero ? theme.heroText : theme.text }]} />
            </View>
          </View>
        );
      })}
    </View>
  );
}

/**
 * One holding against inflation on a single track. The grey part only kept up with prices; what
 * passes the inflation mark is blue, what falls short of it is orange.
 */
export function RaceBar({ nominal, inflation, label }: { nominal: number; inflation: number; label: string }) {
  const theme = useTheme();
  const r = race(nominal, inflation);
  const won = nominal >= inflation;
  const kept = Math.min(r.nominal, r.inflation);
  const pct = (n: number) => `${n * 100}%` as const;
  return (
    <View style={styles.race}>
      <View style={[styles.raceTrack, { backgroundColor: theme.backgroundSelected }]}>
        <View style={[styles.piece, { left: pct(r.zero), width: pct(Math.max(0, kept - r.zero)), backgroundColor: theme.chartMuted }]} />
        <View
          style={[
            styles.piece,
            { left: pct(kept), width: pct(Math.abs(r.nominal - r.inflation)), backgroundColor: won ? theme.positive : theme.negative },
          ]}
        />
        <View style={[styles.finish, { left: pct(r.inflation), backgroundColor: theme.text }]} />
      </View>
      <View style={styles.line}>
        <ThemedText type="small" themeColor="textSecondary" style={styles.flex}>
          {label} <ThemedText type="smallBold">{formatPct(nominal, false)}</ThemedText>
        </ThemedText>
        <View style={[styles.key, { backgroundColor: theme.text }]} />
        <ThemedText type="small" themeColor="textSecondary">
          TÜFE <ThemedText type="smallBold">{formatPct(inflation, false)}</ThemedText>
        </ThemedText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  rows: { gap: 14 },
  row: { gap: 6 },
  line: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  label: { fontSize: 17 },
  strong: { fontWeight: 700 },
  track: { height: 8, borderRadius: 4, justifyContent: 'center' },
  bar: { position: 'absolute', height: 8, minWidth: 2 },
  fromMiddle: { left: '50%', borderTopRightRadius: 4, borderBottomRightRadius: 4 },
  toMiddle: { right: '50%', borderTopLeftRadius: 4, borderBottomLeftRadius: 4 },
  middle: { position: 'absolute', left: '50%', marginLeft: -1, width: 2, height: 14, borderRadius: 1 },
  race: { gap: 10, marginTop: Spacing.two },
  raceTrack: { height: 12, borderRadius: 3, justifyContent: 'center' },
  piece: { position: 'absolute', height: 12, borderRadius: 3 },
  finish: { position: 'absolute', marginLeft: -1.5, width: 3, height: 22, borderRadius: 1.5 },
  key: { width: 3, height: 14, borderRadius: 1.5 },
});
