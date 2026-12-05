'use client';

import type { PropsWithChildren, ReactNode, ComponentRef } from 'react';
import { useState,useEffect,useRef,useCallback } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter,useFocusEffect } from 'expo-router';
import { mobileCopy as copy, mobileDesignCopy as design, terminology as t } from '@campuslife/shared';
import { useAppTheme } from '../theme/theme-provider';
import { fontFamily } from '../theme/fonts';
import { Icon, type IconName } from './icon';
import { Body } from './ui';

export function Screen({ children, title, description, back = false, home = false, floatingAction, scrollToTopKey = 0, icon }: PropsWithChildren<{
  title?: string; description?: string; back?: boolean; home?: boolean; floatingAction?: ReactNode; scrollToTopKey?:number; icon?:IconName;
}>) {
  const { colors, mode } = useAppTheme();
  const router = useRouter();
  const[screenActive,setScreenActive]=useState(false);
  useFocusEffect(useCallback(()=>{setScreenActive(true);return()=>setScreenActive(false);},[]));
  const insets = useSafeAreaInsets();
  const {width}=useWindowDimensions();
  const scroll=useRef<ComponentRef<typeof ScrollView>>(null);
  useEffect(()=>{scroll.current?.scrollTo({y:0,animated:false});},[scrollToTopKey]);
  const [focused, setFocused] = useState(false);
  return <SafeAreaView aria-hidden={!screenActive} accessibilityElementsHidden={!screenActive} importantForAccessibility={screenActive?'auto':'no-hide-descendants'} edges={['top', 'left', 'right']} style={[styles.page, { backgroundColor: colors.background }]}>
      <View testID={`app-header-${title??'Home'}`} style={[styles.header,{backgroundColor:colors.surface,paddingHorizontal:width<390?16:20}]}>
        {back ? <Pressable accessibilityRole="button" accessibilityLabel={copy.common.back}
          onPress={() => router.canGoBack() ? router.back() : router.replace('/more')}
          style={({ pressed }) => [styles.back, { backgroundColor: colors.surface, borderColor: colors.border, opacity: pressed ? 0.7 : 1 }]}>
          <Icon name="back" color={colors.text} size={20} /><Body>{copy.common.back}</Body>
        </Pressable> : <View style={styles.brand}>
          <View style={[styles.logo, { backgroundColor: colors.action }]}><Icon name="book" color={colors.onHero} size={25} /></View>
          <View><Text style={[styles.wordmark, { color: colors.text }]}>Campus<Text style={{color:colors.action}}>Life</Text></Text><Text style={{fontFamily,fontSize:11,lineHeight:16,color:colors.muted}}>{design.subtitle}</Text></View>
        </View>}
        {!back && <View style={{flexDirection:'row',gap:4}}><Pressable accessibilityRole="button" accessibilityLabel={copy.common.openAppearance}
          onPress={() => router.push('/settings')} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
          style={({ pressed }) => [styles.appearance, { backgroundColor: colors.surface,
            borderColor: focused ? colors.focus : 'transparent', opacity: pressed ? 0.75 : 1 }]}>
          <Icon name={mode === 'dark' ? 'moon' : 'sun'} color={colors.text} size={21} />
        </Pressable><Pressable accessibilityRole="button" accessibilityLabel={design.account} onPress={()=>router.push('/account')}
          style={[styles.appearance,{backgroundColor:colors.action,borderColor:colors.action,borderRadius:24}]}><Icon name="account" color={colors.onAction} size={21}/></Pressable></View>}
      </View>
    <ScrollView ref={scroll} contentContainerStyle={[styles.content, { paddingHorizontal:width<390?16:20, paddingBottom: (floatingAction ? 96 : 32) + (back ? insets.bottom : 0) }]}
      keyboardShouldPersistTaps="handled">
      {title && <View style={styles.heading}>
        {home && <Text style={[styles.eyebrow, { color: colors.muted }]}>{t.greeting}</Text>}
        <View style={{flexDirection:'row',gap:10,alignItems:'center'}}>{icon&&<Icon name={icon} color={colors.action} size={28}/>}<Body heading headingLevel={1} style={styles.title}>{title}</Body></View>
        {description && <Body muted style={{fontSize:13,lineHeight:19}}>{description}</Body>}
      </View>}
      {children}
    </ScrollView>
    {floatingAction&&<View style={{position:'absolute',bottom:16,right:16,left:16,alignItems:'flex-end'}} pointerEvents="box-none">{floatingAction}</View>}
  </SafeAreaView>;
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  content: { width: '100%', maxWidth: 680, alignSelf: 'center', paddingHorizontal: 16, paddingTop: 12, gap: 12 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingVertical:8, width:'100%',maxWidth:680,alignSelf:'center' },
  brand: { flexDirection: 'row', gap: 11, alignItems: 'center', flexShrink: 1 },
  logo: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  wordmark: { fontFamily, fontSize: 22, fontWeight: '700', letterSpacing: -0.8 },
  appearance: { width: 48, height: 48, borderRadius: 14, borderWidth: 2, justifyContent: 'center', alignItems: 'center' },
  back: { minHeight: 48, flexDirection: 'row', gap: 10, alignItems: 'center', paddingHorizontal: 14, borderRadius: 14, borderWidth: 1 },
  heading: { gap: 4 },
  title: { fontSize: 24, lineHeight: 31, fontWeight: '600', letterSpacing: -1.05 },
  eyebrow: { fontSize: 11, lineHeight: 18, letterSpacing: 1.5, fontWeight: '600', textTransform: 'uppercase' },
});
