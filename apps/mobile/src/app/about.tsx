'use client';

import Constants from 'expo-constants';
import { StyleSheet, View } from 'react-native';
import { mobileCopy as copy, terminology as t } from '@campuslife/shared';
import { Screen } from '../components/screen';
import { Body, Card, InfoCard } from '../components/ui';
import { Icon } from '../components/icon';
import { useAppTheme } from '../theme/theme-provider';

export default function AboutScreen() {
  const { colors } = useAppTheme();
  return <Screen title={copy.about.title} back>
    <Card style={{ alignItems: 'center', paddingVertical: 30 }}>
      <View style={[styles.logo, { backgroundColor: colors.hero }]}><Icon name="leaf" color={colors.gold} size={38} /></View>
      <Body heading style={styles.name}>{t.appName}</Body><Body muted style={{ textAlign: 'center' }}>{t.tagline}</Body>
      <Body muted style={{ fontSize: 12 }}>{copy.about.version} {Constants.expoConfig?.version ?? copy.common.unavailable}</Body>
    </Card>
    <Body>{copy.about.body}</Body>
    <InfoCard icon="students" title={copy.about.careTitle} body={copy.about.careBody} />
    <Body muted style={{ fontSize: 12, lineHeight: 20 }}>{copy.about.affiliation}</Body>
  </Screen>;
}
const styles = StyleSheet.create({
  logo: { width: 76, height: 76, borderRadius: 25, alignItems: 'center', justifyContent: 'center' },
  name: { fontSize: 30, lineHeight: 38, fontWeight: '600', letterSpacing: -0.9 },
});
