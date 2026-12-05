'use client';

import { Suspense, useEffect, useState } from 'react';
import { Stack, ThemeProvider, DarkTheme, DefaultTheme, type ErrorBoundaryProps } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { mobileCopy } from '@campuslife/shared';
import { AppThemeProvider, useAppTheme } from '../theme/theme-provider';
import { Body, Button, LoadingState } from '../components/ui';
import { FeedbackProvider } from '../components/action-feedback';
import { AuthProvider } from '../auth/auth-provider';
import { MeetingProvider } from '../meetings/provider';
import { SyncProvider } from '../sync/provider';

export const unstable_settings = { anchor: '(tabs)' };

function NavigationRoot() {
  const { colors, mode } = useAppTheme();
  const [ready, setReady] = useState(false);
  useEffect(() => { setReady(true); }, []);
  const base = mode === 'dark' ? DarkTheme : DefaultTheme;
  return <ThemeProvider value={{ ...base, colors: { ...base.colors,
    background: colors.background, card: colors.surface, text: colors.text,
    primary: colors.action, border: colors.border } }}>
    <StatusBar style={mode === 'dark' ? 'light' : 'dark'} />
    <View style={{ flex: 1 }} testID={ready ? 'mobile-ui-ready' : undefined}>
    <Suspense fallback={<LoadingState />}>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background }, animation: 'none' }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="settings" />
        <Stack.Screen name="about" />
        <Stack.Screen name="account" />
        <Stack.Screen name="qr" />
        <Stack.Screen name="sync" />
      </Stack>
    </Suspense>
    </View>
  </ThemeProvider>;
}

export default function RootLayout() {
  return <SafeAreaProvider><AppThemeProvider><FeedbackProvider><AuthProvider><MeetingProvider><SyncProvider><NavigationRoot /></SyncProvider></MeetingProvider></AuthProvider></FeedbackProvider></AppThemeProvider></SafeAreaProvider>;
}

function ErrorContent({ retry }: Pick<ErrorBoundaryProps, 'retry'>) {
  const { colors } = useAppTheme();
  return <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
    <View style={{ flex: 1, padding: 28, gap: 20, justifyContent: 'center', maxWidth: 600, width: '100%', alignSelf: 'center' }}>
      <Body heading headingLevel={1} style={{ fontSize: 30, lineHeight: 38, fontWeight: '600' }}>{mobileCopy.common.errorTitle}</Body>
      <Body muted>{mobileCopy.common.errorBody}</Body>
      <Button label={mobileCopy.common.retry} onPress={() => { void retry(); }} />
    </View>
  </SafeAreaView>;
}

// Do not expose raw exceptions, which can contain sensitive values, in the UI.
export function ErrorBoundary({ retry }: ErrorBoundaryProps) {
  return <SafeAreaProvider><AppThemeProvider><ErrorContent retry={retry} /></AppThemeProvider></SafeAreaProvider>;
}
