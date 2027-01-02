import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { IconButton, Screen } from '@/components/ui';
import { Spacing } from '@/constants/theme';

/** A page opened from the Profil tab: back button, title, content. */
export function SettingsScreen({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Screen tabs={false}>
      <View style={styles.header}>
        <IconButton
          name={{ ios: 'chevron.left', android: 'arrow_back', web: 'arrow_back' }}
          label="Geri"
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/profile'))}
        />
        <ThemedText style={styles.title}>{title}</ThemedText>
      </View>
      {children}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  title: { fontSize: 24, lineHeight: 30, fontWeight: 800, flex: 1 },
});
