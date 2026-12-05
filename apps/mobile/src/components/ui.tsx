'use client';

import type { PropsWithChildren } from 'react';
import { useState } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import { mobileCopy,mobileWorkflowCopy } from '@campuslife/shared';
import { useAppTheme } from '../theme/theme-provider';
import { radii, shadows } from '../theme/tokens';
import { fontFamily } from '../theme/fonts';
import Svg,{Defs,LinearGradient,Stop,Rect} from 'react-native-svg';
import { useId } from 'react';
import { useGradientBounds } from './use-gradient-bounds';
import { Icon, type IconName } from './icon';

export function Body({ children, muted = false, style, heading = false, headingLevel = 2, selectable }: PropsWithChildren<{
  muted?: boolean; style?: StyleProp<TextStyle>; heading?: boolean; headingLevel?: 1 | 2 | 3; selectable?: boolean;
}>) {
  const { colors } = useAppTheme();
  return <Text selectable={selectable} accessibilityRole={heading ? 'header' : undefined}
    aria-level={heading ? headingLevel : undefined}
    style={[styles.body, { color: muted ? colors.muted : colors.text }, style]}>{children}</Text>;
}

export function Card({ children, style }: PropsWithChildren<{ style?: StyleProp<ViewStyle> }>) {
  const { colors, mode } = useAppTheme();
  return <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border, ...(mode === 'dark' ? {shadowOpacity:0,elevation:0} : {}) }, style]}>{children}</View>;
}

export function Badge({ label, neutral = false }: { label: string; neutral?: boolean }) {
  const { colors } = useAppTheme();
  return <View style={[styles.badge, { backgroundColor: neutral ? colors.surfaceAlt : colors.accentSurface }]}>
    <Text style={[styles.badgeText, { color: neutral ? colors.muted : colors.onAccent }]}>{label}</Text>
  </View>;
}

export function Button({ label, onPress, icon, disabled = false, secondary = false, hero = false, selected, busy = false, busyLabel = mobileWorkflowCopy.working, iconOnly=false }: {
  label: string; onPress?: () => void; icon?: IconName; disabled?: boolean; secondary?: boolean; hero?: boolean; selected?: boolean; busy?: boolean; busyLabel?: string; iconOnly?:boolean;
}) {
  const { colors } = useAppTheme();
  const [focused, setFocused] = useState(false);
  const{bounds,onLayout}=useGradientBounds();
  const gradientId=useId().replace(/[^a-zA-Z0-9]/gu,'');
  disabled=disabled||busy;
  const background = disabled ? colors.surfaceAlt : hero ? colors.gold : secondary ? colors.surfaceAlt : colors.action;
  const foreground = disabled ? colors.muted : hero ? colors.hero : secondary ? colors.action : colors.onAction;
  return <Pressable onLayout={!secondary&&!hero?onLayout:undefined} accessibilityRole="button" accessibilityLabel={label}
    accessibilityState={{ disabled, selected, busy }} aria-pressed={selected} aria-disabled={disabled} disabled={disabled} onPress={onPress}
    onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
    style={({ pressed }) => [styles.button, { backgroundColor: background,
      borderColor: focused ? colors.focus : secondary ? colors.border : 'transparent',borderRadius:secondary?14:999,overflow:'hidden',
      opacity: pressed ? 0.85 : 1,...(iconOnly?{width:56,height:56,paddingHorizontal:0,paddingVertical:0}: {}) }]}>
    {!secondary&&!disabled&&!hero&&bounds.width>0&&bounds.height>0&&<Svg {...(Platform.OS==='web'?{'aria-hidden':true as const,focusable:false}:{accessible:false})} pointerEvents="none" width={bounds.width} height={bounds.height} style={{position:'absolute',left:0,top:0}}><Defs><LinearGradient id={gradientId} x1="0" y1="0" x2="0%" y2="100%"><Stop offset="0%" stopColor={colors.action}/><Stop offset="48%" stopColor={colors.actionMid}/><Stop offset="100%" stopColor={colors.actionEnd}/></LinearGradient></Defs><Rect width={bounds.width} height={bounds.height} fill={`url(#${gradientId})`}/></Svg>}
    <View pointerEvents="none" style={{position:'relative',zIndex:1,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:8,flexShrink:1}}>
    {busy&&<ActivityIndicator color={foreground} size="small"/>}
    {!busy&&icon && <Icon name={icon} color={foreground} size={20} />}
    {!iconOnly&&<Text style={[styles.buttonText, { color: foreground }]}>{busy?busyLabel:label}</Text>}
    </View>
  </Pressable>;
}

export function EmptyState({ icon, title, description, children, headingLevel = 2 }: PropsWithChildren<{
  icon: IconName; title: string; description: string; headingLevel?: 1 | 2;
}>) {
  const { colors } = useAppTheme();
  return <Card style={styles.empty}>
    <View style={[styles.emptyIcon, { backgroundColor: colors.surfaceAlt }]}>
      <Icon name={icon} color={colors.action} size={34} />
    </View>
    <Body heading headingLevel={headingLevel} style={styles.emptyTitle}>{title}</Body>
    <Body muted style={styles.centered}>{description}</Body>
    {children}
  </Card>;
}

export function InfoCard({ icon, title, body }: { icon: IconName; title: string; body: string }) {
  const { colors } = useAppTheme();
  return <Card style={styles.info}>
    <Icon name={icon} color={colors.action} size={22} />
    <View style={styles.flex}><Body heading style={styles.infoTitle}>{title}</Body><Body muted>{body}</Body></View>
  </Card>;
}

export function SectionHeading({ title, detail }: { title: string; detail?: string }) {
  return <View style={styles.sectionHeading}><Body heading style={styles.sectionTitle}>{title}</Body>
    {detail && <Body muted style={styles.small}>{detail}</Body>}
  </View>;
}

export function KeyValue({ label, value, last = false }: { label: string; value: string; last?: boolean }) {
  const { colors } = useAppTheme();
  return <View style={[styles.keyValue, { borderBottomColor: colors.border, borderBottomWidth: last ? 0 : 1 }]}>
    <Body muted style={styles.keyLabel}>{label}</Body><Body style={styles.keyText}>{value}</Body>
  </View>;
}

export function LoadingState() {
  const { colors } = useAppTheme();
  return <View accessibilityRole="progressbar" accessibilityLabel={mobileCopy.common.loading}
    style={[styles.loading, { backgroundColor: colors.background }]}>
    <ActivityIndicator color={colors.action} size="large" /><Body muted>{mobileCopy.common.loading}</Body>
  </View>;
}

export const styles = StyleSheet.create({
  body: { fontFamily, fontSize: 15, lineHeight: 23 },
  small: { fontSize: 13, lineHeight: 20 },
  card: { ...shadows.card, borderWidth: 0, borderRadius: radii.card, padding: 16, gap: 16 },
  badge: { alignSelf: 'flex-start', borderRadius: radii.pill, paddingHorizontal: 11, paddingVertical: 6 },
  badgeText: { fontFamily, fontSize: 12, lineHeight: 18, fontWeight: '600' },
  button: { minHeight: 48, borderRadius: radii.sm, borderWidth: 1, paddingVertical: 10,
    paddingHorizontal: 18, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 9 },
  buttonText: { fontFamily, fontSize: 14, lineHeight: 21, fontWeight: '600', flexShrink: 1, textAlign: 'center' },
  empty: { alignItems: 'center', paddingVertical: 32, gap: 18 },
  emptyIcon: { width: 64, height: 64, borderRadius: 20, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  emptyTitle: { fontSize: 23, lineHeight: 30, fontWeight: '600', textAlign: 'center' },
  centered: { textAlign: 'center', maxWidth: 390 },
  info: { flexDirection: 'row', alignItems: 'flex-start', gap: 14 },
  infoTitle: { fontSize: 15, fontWeight: '600', marginBottom: 6 },
  flex: { flex: 1 },
  sectionHeading: { gap: 6 },
  sectionTitle: { fontSize: 19, lineHeight: 27, fontWeight: '600', letterSpacing: -0.4 },
  keyValue: { paddingVertical: 13, gap: 5 },
  keyLabel: { fontSize: 13, lineHeight: 20 },
  keyText: { fontSize: 14, fontWeight: '500' },
  loading: { flex: 1, padding: 32, alignItems: 'center', justifyContent: 'center', gap: 20 },
});
