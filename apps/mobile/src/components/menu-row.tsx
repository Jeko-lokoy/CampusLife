'use client';

import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { mobileCopy } from '@campuslife/shared';
import { useAppTheme } from '../theme/theme-provider';
import { Icon, type IconName } from './icon';
import { Badge, Body } from './ui';

export function MenuRow({ title, description, icon, onPress, disabled = false }: {
  title: string; description: string; icon: IconName; onPress?: () => void; disabled?: boolean;
}) {
  const { colors } = useAppTheme();
  const [focused, setFocused] = useState(false);
  return <Pressable accessibilityRole="button" accessibilityLabel={title}
    accessibilityHint={disabled ? mobileCopy.common.unavailable : description}
    accessibilityState={{ disabled }} aria-disabled={disabled} disabled={disabled} onPress={onPress}
    onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
    style={({ pressed }) => [styles.row, { backgroundColor: colors.surface,
      borderColor: focused ? colors.focus : colors.border, opacity: pressed ? 0.8 : 1 }]}>
    <View style={[styles.icon, { backgroundColor: colors.surfaceAlt }]}><Icon name={icon} color={colors.action} size={22} /></View>
    <View style={styles.text}><Body style={styles.title}>{title}</Body><Body muted style={styles.description}>{description}</Body>
      {disabled && <Badge neutral label={mobileCopy.common.comingSoon} />}
    </View>
    {!disabled && <Icon name="chevron" color={colors.muted} size={18} />}
  </Pressable>;
}
const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 13, padding: 16, borderWidth: 2, borderRadius: 18, minHeight: 88 },
  icon: { width: 40, height: 40, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  text: { flex: 1, gap: 4 }, title: { fontSize: 14, fontWeight: '600' },
  description: { fontSize: 12, lineHeight: 18 },
});
