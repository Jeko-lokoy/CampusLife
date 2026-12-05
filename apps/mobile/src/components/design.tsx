import { useId, useState, type PropsWithChildren } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Stop, Rect, Path } from 'react-native-svg';
import { useRouter } from 'expo-router';
import { mobileDesignCopy as c } from '@campuslife/shared';
import { useAuth } from '../auth/auth-provider';
import { useSync } from '../sync/context';
import { useAppTheme } from '../theme/theme-provider';
import { Body, Button, Card } from './ui';
import { useGradientBounds } from './use-gradient-bounds';
import { Icon, type IconName } from './icon';

export function GradientCard({ children, banner=false }: PropsWithChildren<{banner?:boolean}>) {
  const { colors } = useAppTheme();
  const{bounds,onLayout}=useGradientBounds();
  const gradientId=useId().replace(/[^a-zA-Z0-9]/gu,'');
  return <View onLayout={onLayout} style={[styles.gradient,banner&&{minHeight:108}]}>
    {bounds.width>0&&bounds.height>0&&<Svg {...(Platform.OS === 'web' ? {'aria-hidden':true as const,focusable:false} : {accessible:false})} pointerEvents="none" width={bounds.width} height={bounds.height} style={{position:'absolute',left:0,top:0}}>
      <Defs><LinearGradient id={gradientId} x1="0" y1="0" x2="100%" y2="100%"><Stop offset="0%" stopColor={colors.hero}/><Stop offset="55%" stopColor={colors.heroMid}/><Stop offset="100%" stopColor={colors.heroEnd}/></LinearGradient></Defs>
      <Rect width={bounds.width} height={bounds.height} fill={`url(#${gradientId})`}/>
      {banner&&<><Path d="M270 57 315 30l45 27-45-12-45 12Zm10 3h70v48h-70V60Zm10 8v10h10V68h-10Zm24 0v10h10V68h-10Zm22 0v10h8V68h-8Zm-22 22v18h10V90h-10Z" fill="#003A1D" opacity="0.12"/><Path d="M0 110 Q80 60 190 95 T500 60 V150 H0Z" fill={colors.heroMuted} opacity="0.06"/><Path d="M0 130 Q120 80 260 110 T600 80 V160 H0Z" fill={colors.heroMuted} opacity="0.08"/></>}
    </Svg>}{children}
  </View>;
}
export function StatCard({ label, value, icon, accent }: { label:string; value:number|null; icon:IconName; accent:'blue'|'action'|'purple'|'amber'; hint?:string }) {
  const { colors, mode } = useAppTheme();
  const color=mode==='dark' ? colors.heroMuted : accent==='amber' ? '#92400E' : colors[accent];
  const tint=mode==='dark'?colors.surfaceAlt:accent==='blue'?'#EFF8FF':accent==='purple'?'#FBF4FF':accent==='amber'?'#FFFAEF':'#F3FFF1';
  return <Card style={[styles.stat,{backgroundColor:tint}]}>
    <View style={[styles.icon,{backgroundColor:mode==='dark'?colors.surface:colors.surface}]}><Icon name={icon} color={color} size={25}/></View>
    <View style={{flex:1,minWidth:0}}><Body style={{color,fontSize:25,lineHeight:29,fontWeight:'800'}}>{value??'\u2014'}</Body>
    <Body style={{fontSize:12,lineHeight:15}}>{label}</Body></View>
  </Card>;
}
export function CampusSelector() {
  const { client, state }=useAuth();const { colors }=useAppTheme();const router=useRouter();const [expanded,setExpanded]=useState(false);
  const campuses=state.grant?.campuses??[];const current=campuses.find(item=>item.id===state.selectedCampusId);
  return <View style={{gap:8}}><Pressable accessibilityRole="button" accessibilityLabel={c.chooseCampus} accessibilityState={{expanded}}
    onPress={()=>campuses.length?setExpanded(value=>!value):router.push('/account')}
    style={[styles.campus,{backgroundColor:colors.surface,borderColor:colors.border}]}>
    <View style={[styles.icon,{backgroundColor:colors.mint}]}><Icon name="campus" color={colors.onMint} size={20}/></View>
    <View style={{flex:1}}><Body style={{fontWeight:'700',fontSize:14}}>{current?.name??c.chooseCampus}</Body></View><Icon name="chevron" color={colors.muted} size={18}/>
  </Pressable>{expanded&&campuses.map(item=><Button key={item.id} label={item.name} selected={item.id===current?.id} secondary={item.id!==current?.id}
    onPress={()=>{client?.selectCampus(item.id);setExpanded(false);}}/>)}</View>;
}
export function SyncStatusIndicator() {
  const sync=useSync();const {state}=useAuth();const{colors}=useAppTheme();const router=useRouter();
  const label=sync.busy?c.syncing:sync.counts.pending?`${c.pending}: ${sync.counts.pending}`:state.status==='online'?c.online:state.status==='offline'?c.offline:state.status==='loading'?c.checking:c.signedOut;
  return <Pressable accessibilityRole="button" accessibilityLabel={`${c.sync}: ${label}`} onPress={()=>router.push('/sync')} style={[styles.campus,{backgroundColor:colors.surface,borderColor:colors.border}]}>
    <Icon name="sync" color={colors.action} size={20}/><View style={{flex:1}}><Body style={{fontWeight:'600',fontSize:13}}>{label}</Body><Body muted style={{fontSize:11,lineHeight:17}}>{c.sessionHint}</Body></View><Icon name="chevron" color={colors.muted} size={16}/>
  </Pressable>;
}
export function InitialsAvatar({ name }: { name:string }) {
  const{colors}=useAppTheme();return <View accessible={false} style={[styles.avatar,{backgroundColor:colors.mint}]}><Body style={{color:colors.onMint,fontWeight:'700',fontSize:18}}>{name.trim().split(/\s+/u).slice(0,2).map(word=>Array.from(word)[0]).join('').toUpperCase()}</Body></View>;
}
export function FilterChips<T extends string>({ options, value, onChange, disabled=false }: {options:readonly {value:T;label:string}[]; value:T; onChange:(value:T)=>void;disabled?:boolean}) {
  const{colors}=useAppTheme();return <View style={styles.chips}>{options.map(option=><Pressable key={option.value} accessibilityRole="button" accessibilityLabel={option.label}
    accessibilityState={{selected:value===option.value,disabled}} disabled={disabled} onPress={()=>onChange(option.value)}
    style={[styles.chip,{backgroundColor:value===option.value?colors.mint:colors.surface,borderColor:'transparent'}]}>
    <Body style={{fontSize:12,fontWeight:'600',color:value===option.value?colors.onMint:colors.muted}}>{option.label}</Body></Pressable>)}</View>;
}
const styles=StyleSheet.create({
  gradient:{borderRadius:20,overflow:'hidden',padding:16,gap:8,backgroundColor:'#064E3B'},
  stat:{flexBasis:'44%',flexGrow:1,minWidth:0,gap:10,padding:12,flexDirection:'row',alignItems:'center',minHeight:78}, icon:{width:38,height:38,borderRadius:12,alignItems:'center',justifyContent:'center'},
  campus:{flexDirection:'row',alignItems:'center',gap:12,padding:12,minHeight:48,borderWidth:1,borderRadius:16},
  avatar:{width:44,height:44,borderRadius:22,alignItems:'center',justifyContent:'center'},
  chips:{flexDirection:'row',flexWrap:'wrap',gap:8},chip:{minHeight:48,paddingHorizontal:12,paddingVertical:12,borderRadius:14,borderWidth:1,justifyContent:'center'},
});
