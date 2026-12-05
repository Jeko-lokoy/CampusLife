import Svg, { Path } from 'react-native-svg';
import { Platform } from 'react-native';

const paths = {
  close: 'M6 6l12 12M18 6 6 18',
  clock: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm0 4v5l4 2',
  filter: 'M3 4h18l-7 8v7l-4 2v-9L3 4Z',
  book: 'M3 6c4-1 7 0 9 3 2-3 5-4 9-3v13c-4-1-7 0-9 2-2-2-5-3-9-2V6Zm9 3v12M6 10c2 0 3 1 4 2m4 0c1-1 2-2 4-2M12 4v2',
  heart: 'M20 5a5 5 0 0 0-8 1 5 5 0 0 0-8-1c-4 5 4 11 8 15 4-4 12-10 8-15Z',
  campus: 'M3 21h18M5 21V8h14v13M3 8l9-5 9 5M9 12v2m6-2v2m-6 3v2m6-2v2M12 6v1',
  qr: 'M3 3h6v6H3V3Zm12 0h6v6h-6V3ZM3 15h6v6H3v-6Zm12 0h2v2h-2v-2Zm4 0h2v6h-6v-2h2m-5-7h2m4 0h2M3 12h4m5-9v4m0 9v5',
  account: 'M20 21v-2a7 7 0 0 0-14 0v2M13 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z',
  settings: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM9 3h6l1 3 3 1 2 5-2 5-3 1-1 3H9l-1-3-3-1-2-5 2-5 3-1 1-3Z',
  flash: 'm13 2-9 12h7l-1 8 10-13h-7l1-7Z',
  search: 'M10 3a7 7 0 1 0 0 14 7 7 0 0 0 0-14Zm5 12 6 6',
  leaf: 'M20 4C9 3 3 8 5 15c2 5 11 7 14-1 1-3 1-6 1-10ZM4 21 15 10M8 17v-6m3 3h6',
  home: 'm3 10 9-7 9 7M5 9v11h5v-6h4v6h5V9',
  students: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2m20 0v-2a4 4 0 0 0-3-3.87M9 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8Zm8 .13a4 4 0 0 1 0 7.75',
  scan: 'M8 3H5a2 2 0 0 0-2 2v3m13-5h3a2 2 0 0 1 2 2v3M3 16v3a2 2 0 0 0 2 2h3m13-5v3a2 2 0 0 1-2 2h-3M7 12h10',
  meetings: 'M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Zm3-2v4m8-4v4M3 11h18m-13 5h2m4 0h2',
  more: 'M4 6h16M4 12h16M4 18h16',
  arrow: 'M5 12h14m-6-6 6 6-6 6',
  back: 'M19 12H5m6-6-6 6 6 6',
  chevron: 'm9 5 7 7-7 7',
  sun: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5',
  moon: 'M20.5 13A8.5 8.5 0 0 1 11 3.5 8.5 8.5 0 1 0 20.5 13Z',
  system: 'M4 3h16a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1Zm4 18h8m-4-4v4',
  shield: 'm12 3 8 3v6c0 5-8 9-8 9s-8-4-8-9V6l8-3Zm-4 9 3 3 5-6',
  sync: 'M3 10a9 9 0 0 1 15-5l3 3m0-5v5h-5M21 14A9 9 0 0 1 6 19l-3-3m0 5v-5h5',
  info: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm0 8v6m0-10v.1',
  check: 'm5 12 4 4L19 6',
  plus: 'M12 5v14M5 12h14',
  records: 'M6 3h9l4 4v14H5V3m9 0v5h5M8 12h8m-8 4h6',
} as const;
export type IconName = keyof typeof paths;

export function Icon({ name, color, size = 24 }: { name: IconName; color: string; size?: number }) {
  const accessibilityProps = Platform.OS === 'web'
    ? { 'aria-hidden': true as const, focusable: false }
    : { accessible: false, accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' as const };
  return <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" {...accessibilityProps}>
    <Path d={paths[name]} stroke={color} strokeWidth={1.65} strokeLinecap="round" strokeLinejoin="round" />
  </Svg>;
}
