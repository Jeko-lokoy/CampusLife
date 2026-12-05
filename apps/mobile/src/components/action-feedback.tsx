import {createContext,useContext,useState,useCallback,useRef,useId,useEffect,type PropsWithChildren} from 'react';
import {View,Pressable,AccessibilityInfo,Platform} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {useFocusEffect} from 'expo-router';
import {mobileDesignCopy as c} from '@campuslife/shared';
import {useAppTheme} from '../theme/theme-provider';
import {Body} from './ui';
import {Icon} from './icon';
type Notice={id:string;message:string;dismiss:()=>void;error:boolean;autoDismiss:number};
const Context=createContext<{show:(notice:Notice)=>void;clear:(id:string)=>void}>({show:()=>{},clear:()=>{}});
/** Nonmodal popup: announces actions without blocking saves, navigation or continuous scanning. */
export function FeedbackProvider({children}:PropsWithChildren){
  const[notice,setNotice]=useState<Notice|null>(null);const{colors}=useAppTheme();const insets=useSafeAreaInsets();
  const show=useCallback((next:Notice)=>setNotice(next),[]);
  const clear=useCallback((id:string)=>setNotice(current=>current?.id===id?null:current),[]);
  useEffect(()=>{if(!notice)return;if(Platform.OS==='ios'){try{AccessibilityInfo.announceForAccessibility(notice.message);}catch{/* Keep the visual notice if speech feedback is unavailable. */}}
    if(!notice.autoDismiss)return;const timer=setTimeout(()=>{notice.dismiss();clear(notice.id);},notice.autoDismiss);return()=>clearTimeout(timer);
  },[notice,clear]);
  return <Context.Provider value={{show,clear}}><View style={{flex:1}}>{children}
    {notice&&<View pointerEvents="box-none" style={{position:'absolute',top:insets.top+8,left:16,right:16,zIndex:10000,elevation:24,alignItems:'center'}}>
      <View accessibilityRole="alert" accessibilityLiveRegion={notice.error?'assertive':'polite'} testID="action-popup" style={{width:'100%',maxWidth:560,flexDirection:'row',alignItems:'center',gap:10,padding:12,borderRadius:16,backgroundColor:colors.surface,borderWidth:1,borderColor:notice.error?colors.danger:colors.action,shadowColor:'#000000',shadowOpacity:0.16,shadowRadius:16,shadowOffset:{width:0,height:6},elevation:12}}>
        <Icon name="info" color={notice.error?colors.danger:colors.action} size={24}/><View style={{flex:1}}><Body style={{fontSize:14,lineHeight:21}}>{notice.message}</Body></View>
        <Pressable accessibilityRole="button" accessibilityLabel={c.dismissMessage} onPress={()=>{notice.dismiss();clear(notice.id);}} style={{width:48,height:48,alignItems:'center',justifyContent:'center'}}><Icon name="close" color={colors.muted} size={20}/></Pressable>
      </View></View>}
  </View></Context.Provider>;
}
/** Existing action state remains the source of truth; only the presentation changes. */
export function ActionFeedback({message,onDismiss,error=false,autoDismiss=0}:{message:string;onDismiss:()=>void;error?:boolean;autoDismiss?:number}){
  const{show,clear}=useContext(Context);const id=useId();const dismiss=useRef(onDismiss);dismiss.current=onDismiss;
  useFocusEffect(useCallback(()=>{if(message)show({id,message,dismiss:()=>dismiss.current(),error,autoDismiss});return()=>clear(id);},[id,message,error,autoDismiss,show,clear]));
  return null;
}
