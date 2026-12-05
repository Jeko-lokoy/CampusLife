'use client';

import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { mobileDesignCopy, authCopy, mobileCopy as copy, terminology as t } from '@campuslife/shared';
import { Screen } from '../../components/screen';
import { MenuRow } from '../../components/menu-row';
import { Body, SectionHeading } from '../../components/ui';
import { useAppTheme } from '../../theme/theme-provider';

export default function MoreScreen() {
  const router = useRouter();
  const { preference } = useAppTheme();
  return <Screen title={mobileDesignCopy.settings} description={copy.more.description}>
    <SectionHeading title={copy.more.preferences} />
    <View style={{ gap: 12, marginTop: -8 }}>
      <MenuRow title={authCopy.title} description={authCopy.intro} icon="students" onPress={() => router.push('/account')} />
      <MenuRow title={copy.common.appearance} description={copy.appearance[preference]} icon="sun" onPress={() => router.push('/settings')} />
      <MenuRow title={copy.common.about} description={copy.more.aboutHint} icon="leaf" onPress={() => router.push('/about')} />
    </View>
    <SectionHeading title={copy.more.tools} />
    <View style={{ gap: 12, marginTop: -8 }}>
      <MenuRow title={t.attendanceHistory} description={copy.more.recordsHint} icon="records" disabled />
      <MenuRow title={t.qrStickers} description={copy.more.stickersHint} icon="scan" onPress={() => router.push('/qr')} />
      <MenuRow title={copy.more.synchronization} description={copy.more.syncHint} icon="sync" onPress={() => router.push('/sync')} />
    </View>
    <Body muted style={{ textAlign: 'center', fontSize: 12, marginTop: 6 }}>{t.farewell}</Body>
  </Screen>;
}
