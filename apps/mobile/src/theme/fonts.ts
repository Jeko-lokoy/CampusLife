import { Platform } from 'react-native';
/** Local fonts work without a download. */
export const fontFamily=Platform.OS==='web'?'system-ui, sans-serif':Platform.OS==='android'?'sans-serif':'System';
