import { useEffect, useRef, useState, type PropsWithChildren } from 'react';
import { Icon } from './icon';
import { AccessibilityInfo, Animated, Easing, StyleSheet, View } from 'react-native';

/** Decorative only; capture/persistence never depend on animation completion. */
function useReducedMotion() {
  const [reduced,setReduced]=useState(true);
  useEffect(()=>{let active=true;void AccessibilityInfo.isReduceMotionEnabled().then(value=>{if(active)setReduced(value);}).catch(()=>{});
    const listener=AccessibilityInfo.addEventListener('reduceMotionChanged',setReduced);return()=>{active=false;listener.remove();};},[]);
  return reduced;
}
export function SuccessFeedback({children}:{children:PropsWithChildren['children']}) {
  const reduced=useReducedMotion();const opacity=useRef(new Animated.Value(1)).current;
  useEffect(()=>{if(reduced)return;opacity.setValue(0.7);const animation=Animated.timing(opacity,{toValue:1,duration:180,useNativeDriver:true});animation.start();return()=>animation.stop();},[opacity,reduced]);
  return <Animated.View accessibilityLiveRegion="polite" style={{opacity}}>{children}</Animated.View>;
}
export function QRScannerFrame() {
  const[frameSize,setFrameSize]=useState(220);
  const position=useRef(new Animated.Value(0)).current;const reduced=useReducedMotion();
  useEffect(()=>{if(reduced)return;const loop=Animated.loop(Animated.sequence([
    Animated.timing(position,{toValue:1,duration:1800,easing:Easing.inOut(Easing.quad),useNativeDriver:true}),
    Animated.timing(position,{toValue:0,duration:1800,easing:Easing.inOut(Easing.quad),useNativeDriver:true}),
  ]));loop.start();return()=>{loop.stop();position.setValue(0);};},[position,reduced]);
  return <View pointerEvents="none" accessible={false} style={styles.overlay}><View onLayout={event=>setFrameSize(event.nativeEvent.layout.width)} style={styles.frame}>
    <View style={{...StyleSheet.absoluteFill,alignItems:'center',justifyContent:'center'}}><Icon name="scan" color="#FFFFFF" size={42}/></View>
    {['tl','tr','bl','br'].map(corner=><View key={corner} style={[styles.corner,styles[corner as 'tl'|'tr'|'bl'|'br']]}/>)}
    <Animated.View style={[styles.line,{transform:[{translateY:position.interpolate({inputRange:[0,1],outputRange:[0,Math.max(0,frameSize-40)]})}]}]}/>
  </View></View>;
}
const styles=StyleSheet.create({overlay:{position:'absolute',top:0,bottom:0,left:0,right:0,alignItems:'center',justifyContent:'center'},
  frame:{width:'72%',maxWidth:280,aspectRatio:1},corner:{position:'absolute',width:30,height:30,borderColor:'#65DD20'},
  tl:{top:0,left:0,borderTopWidth:4,borderLeftWidth:4,borderTopLeftRadius:12},tr:{top:0,right:0,borderTopWidth:4,borderRightWidth:4,borderTopRightRadius:12},
  bl:{bottom:0,left:0,borderBottomWidth:4,borderLeftWidth:4,borderBottomLeftRadius:12},br:{bottom:0,right:0,borderBottomWidth:4,borderRightWidth:4,borderBottomRightRadius:12},
  line:{position:'absolute',left:12,right:12,top:20,height:2,backgroundColor:'#65DD20'},
});

