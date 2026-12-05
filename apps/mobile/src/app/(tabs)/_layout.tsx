'use client';

import { Tabs } from 'expo-router';
import { mobileCopy } from '@campuslife/shared';
import { MobileTabBar } from '../../components/tab-bar';
import { useAppTheme } from '../../theme/theme-provider';

export default function TabLayout() {
  const { colors } = useAppTheme();
  return <Tabs tabBar={(props) => <MobileTabBar {...props} />}
    screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: colors.background }, animation: 'none' }}>
    <Tabs.Screen name="index" options={{ title: mobileCopy.navigation.index }} />
    <Tabs.Screen name="students" options={{ title: mobileCopy.navigation.students }} />
    <Tabs.Screen name="scan" options={{ title: mobileCopy.navigation.scan }} />
    <Tabs.Screen name="meetings" options={{ title: mobileCopy.navigation.meetings }} />
    <Tabs.Screen name="more" options={{ title: mobileCopy.navigation.more }} />
  </Tabs>;
}
