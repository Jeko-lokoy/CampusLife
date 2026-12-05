'use client';

import { BottomTabBarHeightCallbackContext, type BottomTabBarProps } from 'expo-router/js-tabs';
import { useContext, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { mobileCopy, mobileDesignCopy } from '@campuslife/shared';
import { useAppTheme } from '../theme/theme-provider';
import { fontFamily } from '../theme/fonts';
import { Icon, type IconName } from './icon';

const tabs: Record<string, { label: string; icon: IconName }> = {
  index: { label: mobileCopy.navigation.index, icon: 'home' },
  students: { label: mobileCopy.navigation.students, icon: 'students' },
  scan: { label: mobileCopy.navigation.scan, icon: 'scan' },
  meetings: { label: mobileCopy.navigation.meetings, icon: 'meetings' },
  more: { label: mobileDesignCopy.settings, icon: 'settings' },
};

function TabItem({ label, icon, selected, onPress, onLongPress }: {
  label: string; icon: IconName; selected: boolean; onPress: () => void; onLongPress: () => void;
}) {
  const { colors } = useAppTheme();
  const [focused, setFocused] = useState(false);
  return <Pressable accessibilityRole="tab" accessibilityLabel={label}
    accessibilityState={{ selected }} aria-selected={selected} onPress={onPress} onLongPress={onLongPress}
    onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
    style={({ pressed }) => [styles.item, { backgroundColor:selected?colors.mint:'transparent', borderColor: focused ? colors.focus : 'transparent', opacity: pressed ? 0.65 : 1 }]}>
    <View style={[styles.iconSlot, { backgroundColor:'transparent',
      borderRadius: 14 }]}>
      <Icon name={icon} color={selected ? colors.action : colors.muted} size={22} />
    </View>
    <Text style={[styles.label, { color: selected ? colors.action : colors.muted, fontWeight: selected ? '700' : '500' }]}>{label}</Text>
  </Pressable>;
}

export function MobileTabBar({ state, emitter, navigateToTab, insets }: BottomTabBarProps) {
  const { colors } = useAppTheme();
  const reportHeight = useContext(BottomTabBarHeightCallbackContext);
  return <View onLayout={(event) => reportHeight?.(event.nativeEvent.layout.height)}
    style={[styles.container, { backgroundColor: colors.surface, borderTopColor: colors.border,
    paddingBottom: Math.max(insets.bottom, 10) }]}>
    <View accessibilityRole="tablist" style={styles.row}>
      {state.routes.map((route, index) => {
        const tab = tabs[route.name];
        if (!tab) return null;
        const selected = state.index === index;
        return <TabItem key={route.key} {...tab} selected={selected}
          onPress={() => {
            const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
            if (!selected && !event.defaultPrevented) navigateToTab(route.key);
          }} onLongPress={() => emitter.emit({ type: 'tabLongPress', target: route.key })} />;
      })}
    </View>
  </View>;
}

const styles = StyleSheet.create({
  container: { borderTopWidth: 1, paddingTop: 8, paddingHorizontal: 8, flexShrink: 0 },
  row: { width: '100%', maxWidth: 680, alignSelf: 'center', flexDirection: 'row', alignItems: 'stretch' },
  item: { flex: 1, minHeight: 60, padding: 2, borderWidth: 2, borderRadius: 14, gap: 4, alignItems: 'center', justifyContent: 'flex-start' },
  iconSlot: { width: 44, height: 32, justifyContent: 'center', alignItems: 'center' },
  label: { fontFamily, fontSize: 11, lineHeight: 16, textAlign: 'center' },
});
