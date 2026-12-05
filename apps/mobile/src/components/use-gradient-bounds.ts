import {useCallback,useState} from 'react';
import type {LayoutChangeEvent} from 'react-native';
/** Measure the border box: native SVG percentages otherwise inherit content-box sizing. */
export function useGradientBounds(){
  const[bounds,setBounds]=useState({width:0,height:0});
  const onLayout=useCallback((event:LayoutChangeEvent)=>{
    const{width,height}=event.nativeEvent.layout;
    if(!Number.isFinite(width)||!Number.isFinite(height)||width<=0||height<=0)return;
    setBounds(current=>current.width===width&&current.height===height?current:{width,height});
  },[]);
  return{bounds,onLayout};
}
