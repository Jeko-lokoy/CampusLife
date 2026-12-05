'use client';

import { useEffect, useMemo, useRef } from 'react';
import { stickerHtml, type StickerSize } from '@campuslife/qr-print';
import { qrPrintCopy, type QrPrintRecord } from '@campuslife/shared';

export function PrintPreview({ records, size, authorize }: { records: QrPrintRecord[]; size: StickerSize; authorize: () => boolean }) {
  const html = useMemo(() => stickerHtml(records, size), [records, size]);
  const frame = useRef<HTMLIFrameElement>(null);
  useEffect(() => {
    const handler = (event: MessageEvent) => {
      if (event.source !== frame.current?.contentWindow || !event.data || event.data.campuslifePrint !== true || event.data.type !== 'request' || !['print', 'png'].includes(event.data.action)) return;
      frame.current.contentWindow?.postMessage({ campuslifePermission: true, action: event.data.action, allowed: authorize() }, '*');
    };
    window.addEventListener('message', handler); return () => window.removeEventListener('message', handler);
  }, [authorize]);
  return <iframe ref={frame} title={qrPrintCopy.preview} srcDoc={html} sandbox="allow-scripts allow-modals allow-downloads"
    style={{ border: '1px solid #c4d4cc', width: '100%', height: 730, background: '#fff' }} />;
}
