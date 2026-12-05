'use client';
import {ActionFeedback} from '../components/action-feedback';

import { useMemo, useRef, useState } from 'react';
import { View } from 'react-native';
import WebView from 'react-native-webview';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { File, Paths } from 'expo-file-system';
import { stickerHtml, type StickerSize } from '@campuslife/qr-print';
import { qrPrintCopy as c, type QrPrintRecord } from '@campuslife/shared';
import { Button } from '../components/ui';

export function PrintPreview({ records, size, authorize }: { records: QrPrintRecord[]; size: StickerSize; authorize: () => boolean }) {
  const web = useRef<WebView<Record<never, never>>>(null);
  const html = useMemo(() => stickerHtml(records, size), [records, size]);
  const [prepared, setPrepared] = useState<{ source: string; html: string } | null>(null);
  const [error, setError] = useState(''); const [busy, setBusy] = useState(false);
  const ready = prepared?.source === html;
  async function pdf(share: boolean) {
    if (!ready || !prepared || !authorize()) return;
    setBusy(true); setError('');
    try {
      const result = await Print.printToFileAsync({ html: prepared.html, width: 210 * 72 / 25.4, height: 297 * 72 / 25.4,
        margins: { top: 0, right: 0, bottom: 0, left: 0 }, textZoom: 100 });
      if (share) {
        if (!await Sharing.isAvailableAsync()) { setError(c.unavailable); return; }
        await Sharing.shareAsync(result.uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf' });
      } else await Print.printAsync({ uri: result.uri });
    } catch { setError(c.error); } finally { setBusy(false); }
  }
  async function savePng(data: string) {
    if (!ready || !authorize() || !/^data:image\/png;base64,[A-Za-z0-9+/=]+$/u.test(data) || data.length > 8_000_000) return;
    setBusy(true); setError('');
    try {
      if (!await Sharing.isAvailableAsync()) { setError(c.unavailable); return; }
      const file = new File(Paths.cache, `campuslife-qr-${Date.now()}.png`);
      file.create();
      await file.write(data.slice(data.indexOf(',') + 1), { encoding: 'base64' });
      await Sharing.shareAsync(file.uri, { mimeType: 'image/png', UTI: 'public.png' });
    } catch { setError(c.error); } finally { setBusy(false); }
  }
  return <View style={{ gap: 12 }}>
    <Button label={c.print} disabled={!ready || busy} onPress={() => { void pdf(false); }} />
    <Button label={c.pdf} secondary disabled={!ready || busy} onPress={() => { void pdf(true); }} />
    <Button label={c.share} secondary disabled={!ready || busy || records.length !== 1}
      onPress={() => { if (authorize()) web.current?.injectJavaScript("window.ReactNativeWebView.postMessage(JSON.stringify({type:'png',data:window.campuslifePng(0)}));true;"); }} />
    <ActionFeedback message={error} error onDismiss={()=>setError('')}/>
    <WebView<Record<never, never>> ref={web} key={html} source={{ html, baseUrl: 'about:blank' }} originWhitelist={['about:*']}
      onShouldStartLoadWithRequest={request => request.url === 'about:blank'}
      setSupportMultipleWindows={false} javaScriptEnabled domStorageEnabled={false} forceDarkOn={false}
      onError={() => { setPrepared(null); setError(c.error); }}
      onMessage={event => {
        try {
          const value: unknown = JSON.parse(event.nativeEvent.data);
          if (!value || typeof value !== 'object' || !('type' in value)) return;
          if (value.type === 'ready' && 'valid' in value && value.valid === true && 'html' in value && typeof value.html === 'string' && value.html.length < 8_000_000) {
            setPrepared({ source: html, html: value.html }); setError('');
          } else if (value.type === 'ready') { setPrepared(null); setError(c.longName); }
          else if (value.type === 'png' && 'data' in value && typeof value.data === 'string') void savePng(value.data);
        } catch { setError(c.error); }
      }} style={{ height: 660, backgroundColor: '#fff' }} />
  </View>;
}
