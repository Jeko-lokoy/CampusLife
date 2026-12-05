"""Verify only synthetic Phase 8 fixtures using independent PDF/QR implementations."""
import json
import math
import pathlib
import sys

root = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(root / '.tools' / 'pdf-python'))
import fitz
import pypdf
import zxingcpp
from PIL import Image

artifacts = root / '.artifacts' / 'phase8'
fixtures = json.loads((artifacts / 'fixtures.json').read_text(encoding='utf8'))
checked = 0
for size, width, height, columns, rows in [('default', 25, 30, 7, 8), ('alternative', 30, 35, 6, 7)]:
    filename = artifacts / f'{size}-a4.pdf'
    reader = pypdf.PdfReader(filename)
    assert len(reader.pages) == 2, 'Unexpected page count or blank trailing page'
    for page in reader.pages:
        # Chromium quantizes paper dimensions slightly; symbol scale is checked separately.
        assert abs(float(page.mediabox.width) * 25.4 / 72 - 210) < 0.2
        assert abs(float(page.mediabox.height) * 25.4 / 72 - 297) < 0.2
    text = ''.join(page.extract_text() for page in reader.pages)
    assert 'CL1:' not in text and 'gospel_friend' not in text and 'Grade' not in text
    assert 'Synthetic' in text
    document = fitz.open(filename)
    assert all(not page.get_images() for page in document), 'QR graphics unexpectedly rasterized'
    assert document[0].get_drawings(), 'Missing vector graphics'
    qr_paths = [draw for draw in document[0].get_drawings() if draw['fill'] == (0,0,0) and len(draw['items']) > 100]
    assert qr_paths, 'Missing vector QR modules'
    # Byte-mode v4/M has 33 modules; five white modules per side give 43 overall.
    assert abs(qr_paths[0]['rect'].width / 33 * 43 * 25.4 / 72 - width) < 0.05, 'QR scaled in PDF'
    for block in document[0].get_text('dict')['blocks']:
        if 'lines' in block:
            for line in block['lines']:
                for span in line['spans']:
                    assert 5.95 <= span['size'] <= 7.05, 'Name font outside 6–7 pt'
    left = (210 - (columns * width + (columns - 1) * 2)) / 2
    top = (297 - (rows * height + (rows - 1) * 2)) / 2
    for page_index, page in enumerate(document):
        pix = page.get_pixmap(matrix=fitz.Matrix(300/72, 300/72), alpha=False)
        image = Image.frombytes('RGB', (pix.width, pix.height), pix.samples)
        image.save(artifacts / f'{size}-page-{page_index+1}-300dpi.png')
        page.get_pixmap(matrix=fitz.Matrix(1.5,1.5), alpha=False).save(artifacts / f'{size}-page-{page_index+1}-review.png')
        offset = page_index * columns * rows
        count = min(columns * rows, len(fixtures) - offset)
        for index in sorted(set([0, 1, count-1])):
            x = (left + (index % columns) * (width + 2)) * 300 / 25.4
            y = (top + (index // columns) * (height + 2)) * 300 / 25.4
            crop = image.crop((round(x), round(y), round(x + width*300/25.4), round(y + height*300/25.4)))
            decoded = zxingcpp.read_barcodes(crop)
            assert len(decoded) == 1 and decoded[0].text == fixtures[offset+index]['payload'], 'PDF QR did not decode to fixture token'
            quiet = math.floor(width * 300 / 25.4 * 4 / 43) - 2
            qr_pixels = round(width * 300 / 25.4)
            assert crop.crop((2,2,qr_pixels-2,quiet)).getextrema() == ((255,255),(255,255),(255,255)), 'Quiet zone contaminated'
            checked += 1
    png = Image.open(artifacts / f'{size}.png')
    assert png.size == (round(width*600/25.4), round(height*600/25.4))
    assert all(abs(dpi-600)<0.1 for dpi in png.info['dpi']), 'PNG resolution metadata is incorrect'
    decoded = zxingcpp.read_barcodes(png)
    assert len(decoded) == 1 and decoded[0].text == fixtures[0]['payload'], 'PNG token mismatch'
    checked += 1
workflow = artifacts / 'workflow.json'
if workflow.exists():
    values = json.loads(workflow.read_text(encoding='utf8'))
    for label in ['before','after']:
        image = Image.open(artifacts / f'workflow-{label}.png')
        assert all(abs(dpi-600)<0.1 for dpi in image.info['dpi']), 'Downloaded PNG lacks 600 DPI metadata'
        decoded = zxingcpp.read_barcodes(image)
        assert len(decoded) == 1 and decoded[0].text == values[label], 'Workflow PNG/token mismatch'
        checked += 1
print(f'PASS: A4 dimensions/page counts, vector content, quiet zones and {checked} independent QR decodes. No physical scanner test claimed.')
