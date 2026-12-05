import qrcode from 'qrcode-generator';
import { formatQrPayload, qrPrintRecordSchema, qrPrintCopy, stickerSpecifications, type QrPrintRecord } from '@campuslife/shared';

export type StickerSize = 'default' | 'alternative';
export function qrMatrix(token: string): boolean[][] {
  const symbol = qrcode(0, 'M'); symbol.addData(formatQrPayload(token), 'Byte'); symbol.make();
  const count = symbol.getModuleCount();
  return Array.from({ length: count }, (_, row) => Array.from({ length: count }, (_, col) => symbol.isDark(row, col)));
}
export function sheetLayout(size: StickerSize) {
  const sticker = stickerSpecifications[size];
  if (!sticker) throw new Error('Unknown sticker size.');
  const pageWidth = 210; const pageHeight = 297; const margin = 10; const gap = 2;
  const columns = Math.floor((pageWidth - 2 * margin + gap) / (sticker.widthMm + gap));
  const rows = Math.floor((pageHeight - 2 * margin + gap) / (sticker.heightMm + gap));
  return { ...sticker, columns, rows, capacity: columns * rows, gap, pageWidth, pageHeight,
    left: (pageWidth - (columns * sticker.widthMm + (columns - 1) * gap)) / 2,
    top: (pageHeight - (rows * sticker.heightMm + (rows - 1) * gap)) / 2 };
}
const escape = (text: string) => text.replace(/[&<>"']/gu, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]!);

/** Local-only printable HTML. No remote fonts, images, scripts, analytics or student metadata. */
export function stickerHtml(raw: readonly QrPrintRecord[], size: StickerSize = 'default'): string {
  if (!raw.length || raw.length > 100) throw new Error('Select 1–100 stickers.');
  const records = raw.map(record => qrPrintRecordSchema.parse(record));
  if (new Set(records.map(record => record.id)).size !== records.length) throw new Error('Duplicate sticker selection.');
  // One extra white module provides trim tolerance beyond the required four modules.
  const layout = sheetLayout(size); const quiet = stickerSpecifications.minimumQuietZoneModules + 1;
  const pages: string[] = []; const matrices = records.map(record => qrMatrix(record.qrToken));
  for (let offset = 0; offset < records.length; offset += layout.capacity) {
    const labels = records.slice(offset, offset + layout.capacity).map((record, index) => {
      const x = layout.left + (index % layout.columns) * (layout.widthMm + layout.gap);
      const y = layout.top + Math.floor(index / layout.columns) * (layout.heightMm + layout.gap);
      const matrix = matrices[offset + index]; const total = matrix.length + 2 * quiet;
      let path = '';
      matrix.forEach((row, r) => row.forEach((dark, c) => { if (dark) path += `M${c + quiet} ${r + quiet}h1v1h-1z`; }));
      // Crop marks are outside the complete sticker, never in its QR quiet zone.
      const marks = [[x, y], [x + layout.widthMm, y], [x, y + layout.heightMm], [x + layout.widthMm, y + layout.heightMm]]
        .map(([cx, cy], corner) => {
          const dx = corner % 2 ? 1 : -1; const dy = corner > 1 ? 1 : -1;
          return `<path d="M${cx + dx * .25} ${cy}h${dx * .55} M${cx} ${cy + dy * .25}v${dy * .55}"/>`;
        }).join('');
      return `<svg class="cuts" viewBox="0 0 210 297" aria-hidden="true"><g stroke="#000" stroke-width=".08" fill="none">${marks}</g></svg>
        <article class="sticker" data-index="${offset + index}" style="left:${x}mm;top:${y}mm" aria-label="${escape(record.fullName)}">
        <svg class="symbol" viewBox="0 0 ${total} ${total}" role="img" aria-label="QR code" shape-rendering="crispEdges"><rect width="${total}" height="${total}" fill="#fff"/><path d="${path}" fill="#000"/></svg>
        <div class="name" data-name="${escape(record.fullName)}"></div></article>`;
    }).join('');
    pages.push(`<section class="page">${labels}</section>`);
  }
  // JSON is embedded as data, with '<' escaped so names cannot terminate a script element.
  const data = JSON.stringify({ matrices, width: layout.widthMm, height: layout.heightMm, qrArea: layout.qrAreaMm, quiet,
    longName: qrPrintCopy.longName }).replace(/</gu, '\\u003c');
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; connect-src 'none'">
  <title>CampusLife QR stickers</title><style>
  @page{size:A4;margin:0}*{box-sizing:border-box}html,body{margin:0;padding:0;background:#e7ebe8;font-family:Arial,sans-serif;color:#000;color-scheme:light;-webkit-text-size-adjust:100%;text-size-adjust:100%}
  .controls{padding:16px;position:sticky;top:0;z-index:3;background:#fff;border-bottom:1px solid #ccc;font:14px/1.5 Arial,sans-serif}
  button{font:inherit;padding:10px;margin:4px;min-height:44px}#status{margin:8px 0}.page{background:#fff;width:210mm;height:297mm;position:relative;overflow:hidden;break-after:page;page-break-after:always}
  .page:last-of-type{break-after:auto;page-break-after:auto}.cuts{position:absolute;width:210mm;height:297mm;left:0;top:0;pointer-events:none}
  .sticker{position:absolute;width:${layout.widthMm}mm;height:${layout.heightMm}mm;background:#fff;overflow:visible}
  .symbol{display:block;width:${layout.qrAreaMm}mm;height:${layout.qrAreaMm}mm;margin:0 auto}
  .name{height:${layout.heightMm - layout.qrAreaMm}mm;text-align:center;color:#000;padding:0 .4mm;font-family:Arial,sans-serif;font-size:6.5pt;line-height:7pt;white-space:pre}
  @media print{html,body{background:#fff}.controls{display:none}body.invalid .page{display:none}}
  </style></head><body class="invalid"><div class="controls"><p>${escape(qrPrintCopy.note)}</p><p id="status">${escape(qrPrintCopy.waiting)}</p>
  <button id="print" disabled>${escape(qrPrintCopy.print)}</button><button id="png" ${records.length !== 1 ? 'hidden' : ''} disabled>${escape(qrPrintCopy.png)}</button></div>
  ${pages.join('')}<script>(()=>{const configuration=${data};
  const statusElement=document.getElementById('status');
  function notify(value){if(window.ReactNativeWebView)window.ReactNativeWebView.postMessage(JSON.stringify(value));else if(parent!==window)parent.postMessage({campuslifePrint:true,...value},'*');}
  function wrapName(name,context,width){
    const lines=[];let line='';for(const word of name.trim().split(/\\s+/u)){const candidate=line?line+' '+word:word;
      if(context.measureText(candidate).width<=width){line=candidate;continue;}if(line){lines.push(line);line='';}
      const segments=typeof Intl.Segmenter==='function'?Array.from(new Intl.Segmenter(undefined,{granularity:'grapheme'}).segment(word),s=>s.segment):Array.from(word);
      for(const char of segments){if(line&&context.measureText(line+char).width>width){lines.push(line);line=char;}else line+=char;}
    }if(line)lines.push(line);return lines;
  }
  async function prepare(){await document.fonts.ready;const context=document.createElement('canvas').getContext('2d');let valid=true;
    document.querySelectorAll('.name').forEach(element=>{let lines=[];let font=6.5;for(const candidate of [6.5,6]){font=candidate;context.font=(font*96/72)+'px Arial';lines=wrapName(element.dataset.name,context,(configuration.width-.8)*96/25.4);if(lines.length<=2)break;}
      element.style.fontSize=font+'pt';element.style.lineHeight=(font+.5)+'pt';element.textContent=lines.join(String.fromCharCode(10));element.dataset.font=String(font);element.dataset.lines=JSON.stringify(lines);
      if(lines.length>2||element.scrollHeight>element.clientHeight+1)valid=false;
    });
    document.body.classList.toggle('invalid',!valid);document.getElementById('print').disabled=!valid;document.getElementById('png').disabled=!valid;
    statusElement.textContent=valid?${JSON.stringify(qrPrintCopy.ready)}:configuration.longName;window.campuslifeReady=valid;
    const clone=document.documentElement.cloneNode(true);clone.querySelectorAll('script,.controls').forEach(e=>e.remove());
    notify({type:'ready',valid,html:'<!doctype html>'+clone.outerHTML});
  }
  function resolution(data){const raw=Uint8Array.from(atob(data.split(',')[1]),c=>c.charCodeAt(0));const chunk=new Uint8Array(21);const view=new DataView(chunk.buffer);view.setUint32(0,9);chunk.set([112,72,89,115],4);view.setUint32(8,23622);view.setUint32(12,23622);chunk[16]=1;
    let crc=0xffffffff;for(let i=4;i<17;i++){crc^=chunk[i];for(let bit=0;bit<8;bit++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);}view.setUint32(17,(crc^0xffffffff)>>>0);
    const parts=[raw.slice(0,8)];for(let offset=8;offset<raw.length;){const length=new DataView(raw.buffer,raw.byteOffset+offset,4).getUint32(0);const type=String.fromCharCode(...raw.slice(offset+4,offset+8));if(type!=='pHYs')parts.push(raw.slice(offset,offset+12+length));if(type==='IHDR')parts.push(chunk);offset+=12+length;}
    const output=new Uint8Array(parts.reduce((sum,part)=>sum+part.length,0));let offset=0;for(const part of parts){output.set(part,offset);offset+=part.length;}let binary='';for(let index=0;index<output.length;index+=32768)binary+=String.fromCharCode(...output.slice(index,index+32768));return 'data:image/png;base64,'+btoa(binary);
  }
  function png(index=0){if(!window.campuslifeReady)throw Error('Layout not ready');const scale=600/25.4;const matrix=configuration.matrices[index];const total=matrix.length+2*configuration.quiet;
    const canvas=document.createElement('canvas');canvas.width=Math.round(configuration.width*scale);canvas.height=Math.round(configuration.height*scale);const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.fillStyle='#000';
    const area=Math.round(configuration.qrArea*scale);const left=Math.round((canvas.width-area)/2);
    matrix.forEach((row,r)=>row.forEach((dark,c)=>{if(dark){const x=Math.round((c+configuration.quiet)*area/total);const y=Math.round((r+configuration.quiet)*area/total);ctx.fillRect(left+x,y,Math.round((c+configuration.quiet+1)*area/total)-x,Math.round((r+configuration.quiet+1)*area/total)-y);}}));
    const element=document.querySelector('.sticker[data-index="'+index+'"] .name');const font=Number(element.dataset.font);ctx.font=(font*600/72)+'px Arial';ctx.textAlign='center';ctx.textBaseline='top';
    JSON.parse(element.dataset.lines).forEach((line,i)=>ctx.fillText(line,canvas.width/2,area+i*(font+.5)*600/72));return resolution(canvas.toDataURL('image/png'));
  }
  function perform(action){if(!window.campuslifeReady)return;if(action==='print')window.print();else if(action==='png'){const data=png();if(window.ReactNativeWebView)notify({type:'png',data});else{const anchor=document.createElement('a');anchor.download='campuslife-qr.png';anchor.href=data;anchor.click();}}}
  window.addEventListener('message',event=>{if(event.source===parent&&event.data&&event.data.campuslifePermission===true){if(event.data.allowed)perform(event.data.action);else statusElement.textContent=${JSON.stringify(qrPrintCopy.error)};}});
  function request(action){if(parent!==window)notify({type:'request',action});else perform(action);}
  window.campuslifePng=png;document.getElementById('print').onclick=()=>request('print');document.getElementById('png').onclick=()=>request('png');
  if(window.ReactNativeWebView)document.querySelector('.controls').style.display='none';
  prepare().catch(()=>{statusElement.textContent=configuration.longName;notify({type:'ready',valid:false});});})();
  </script></body></html>`;
}
