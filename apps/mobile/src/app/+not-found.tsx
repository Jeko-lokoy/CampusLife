'use client';

import { useRouter } from 'expo-router';
import { mobileCopy as copy } from '@campuslife/shared';
import { Screen } from '../components/screen';
import { Button, EmptyState } from '../components/ui';

export default function NotFoundScreen() {
  const router = useRouter();
  return <Screen back>
    <EmptyState icon="home" headingLevel={1} title={copy.common.notFoundTitle} description={copy.common.notFoundBody} />
    <Button label={copy.common.goHome} icon="home" onPress={() => router.replace('/')} />
  </Screen>;
}
