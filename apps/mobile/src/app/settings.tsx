'use client';

import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { mobileCopy as copy, terminology as t } from '@campuslife/shared';
import { Screen } from '../components/screen';
import { Body, Card } from '../components/ui';
import { Icon, type IconName } from '../components/icon';
import { useAppTheme } from '../theme/theme-provider';
import type { ThemePreference } from '../theme/tokens';

const choices: ReadonlyArray<{ value: ThemePreference; icon: IconName; hint: string }> = [
  { value: 'system', icon: 'system', hint: copy.appearance.systemHint },
  { value: 'light', icon: 'sun', hint: copy.appearance.lightHint },
  { value: 'dark', icon: 'moon', hint: copy.appearance.darkHint },
];

function ThemeChoice({ value, icon, hint }: typeof choices[number]) {
  const { preference, setPreference, colors } = useAppTheme();
  const [focused, setFocused] = useState(false);
  const selected = value === preference;
  return <Pressable accessibilityRole="radio" accessibilityLabel={copy.appearance[value]}
    accessibilityHint={hint} accessibilityState={{ checked: selected }} aria-checked={selected} onPress={() => setPreference(value)}
    onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
    style={({ pressed }) => [styles.choice, { backgroundColor: selected ? colors.surfaceAlt : colors.surface,
      borderColor: focused || selected ? colors.action : colors.border, opacity: pressed ? 0.8 : 1 }]}>
    <Icon name={icon} color={colors.action} size={23} />
    <View style={{ flex: 1, gap: 4 }}><Body style={{ fontWeight: '600' }}>{copy.appearance[value]}</Body>
      <Body muted style={{ fontSize: 12, lineHeight: 19 }}>{hint}</Body></View>
    <View style={[styles.radio, { borderColor: selected ? colors.action : colors.muted,
      backgroundColor: selected ? colors.action : 'transparent' }]}>
      {selected && <Icon name="check" color={colors.onAction} size={15} />}
    </View>
  </Pressable>;
}

export default function AppearanceScreen() {
  const { colors } = useAppTheme();
  return <Screen title={copy.appearance.title} description={copy.appearance.description} back>
    <View accessibilityRole="radiogroup" accessibilityLabel={copy.appearance.group} style={{ gap: 12 }}>
      {choices.map((choice) => <ThemeChoice key={choice.value} {...choice} />)}
    </View>
    <Body muted style={{ fontSize: 12, lineHeight: 20 }}>{copy.appearance.sessionNote}</Body>
    <Card style={{ gap: 12 }}>
      <View style={[styles.previewIcon, { backgroundColor: colors.surfaceAlt }]}><Icon name="leaf" color={colors.action} size={25} /></View>
      <Body muted style={{ fontSize: 12 }}>{copy.appearance.preview}</Body>
      <Body heading style={{ fontSize: 25, lineHeight: 33, fontWeight: '600', letterSpacing: -0.6 }}>{t.tagline}</Body>
      <Body muted>{copy.appearance.previewBody}</Body>
    </Card>
  </Screen>;
}
const styles = StyleSheet.create({
  choice: { minHeight: 88, padding: 18, borderWidth: 2, borderRadius: 18, flexDirection: 'row', gap: 15, alignItems: 'center' },
  radio: { width: 23, height: 23, borderRadius: 12, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  previewIcon: { width: 48, height: 48, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
});
