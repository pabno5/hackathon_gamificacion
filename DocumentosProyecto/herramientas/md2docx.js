const fs = require('fs');
const {
  Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, WidthType, ShadingType,
  BorderStyle, AlignmentType, LevelFormat, HeadingLevel, Footer, PageNumber,
} = require('docx');

const [,, inPath, outPath] = process.argv;
const lines = fs.readFileSync(inPath, 'utf8').replace(/\r/g, '').split('\n');

const FONT = 'Arial';
const ACCENT = '0E7C86';
const CONTENT_W = 9026; // A4 con márgenes de 1"

const STATUS = {
  '✅': { label: 'Entregado', fill: 'D9F2E3' },
  '🟡': { label: 'Parcial', fill: 'FFF3C4' },
  '⏳': { label: 'Pendiente', fill: 'FDE0D2' },
  '❓': { label: 'Por decidir', fill: 'DDE7F7' },
  '⛔': { label: 'Fuera de alcance', fill: 'E6E6E6' },
};
const EMOJI_RE = /(?:✅|🟡|⏳|❓|⛔)️?/gu;

// --- inline: **bold**, `code`, *italic*
function runs(text, base = {}) {
  text = text.replace(EMOJI_RE, '').replace(/\s{2,}/g, ' ').trim();
  const out = [];
  const re = /(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*)/g;
  let last = 0, m;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(new TextRun({ text: text.slice(last, m.index), font: FONT, ...base }));
    const t = m[0];
    if (t.startsWith('**')) out.push(new TextRun({ text: t.slice(2, -2), bold: true, font: FONT, ...base }));
    else if (t.startsWith('`')) out.push(new TextRun({ text: t.slice(1, -1), font: 'Consolas', ...base }));
    else out.push(new TextRun({ text: t.slice(1, -1), italics: true, font: FONT, ...base }));
    last = m.index + t.length;
  }
  if (last < text.length) out.push(new TextRun({ text: text.slice(last), font: FONT, ...base }));
  return out;
}

const border = { style: BorderStyle.SINGLE, size: 4, color: 'BFBFBF' };
const borders = { top: border, bottom: border, left: border, right: border };

function splitRow(l) {
  return l.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map(s => s.trim());
}

function buildTable(rows) {
  const header = rows[0];
  const body = rows.slice(2); // salta separador
  const n = header.length;
  const w = header.map((h, i) => {
    const lens = [h, ...body.map(r => (r[i] || '').replace(/[*`]/g, ''))].map(s => s.length);
    const avg = lens.reduce((a, b) => a + b, 0) / lens.length;
    const isId = /^(id|#|sem\.?)$/i.test(h);
    const isEstado = /^estado$/i.test(h);
    if (isId) return 9;
    if (isEstado) return 12;
    if (/^validaci/i.test(h)) return 14;
    if (/^decisi/i.test(h)) return 22;
    if (h === '') return 12;
    return Math.min(Math.max(avg, 12), 60);
  });
  const sum = w.reduce((a, b) => a + b, 0);
  let cols = w.map(x => Math.round((x / sum) * CONTENT_W));
  cols[cols.length - 1] += CONTENT_W - cols.reduce((a, b) => a + b, 0);

  const mkCell = (txt, i, isHeader) => {
    let fill, content = txt, bold = false, color;
    if (isHeader) { fill = ACCENT; bold = true; color = 'FFFFFF'; }
    else {
      const em = (txt.match(EMOJI_RE) || [])[0];
      if (em) {
        const key = em.replace('️', '');
        const st = STATUS[key];
        fill = st.fill;
        const rest = txt.replace(EMOJI_RE, '').trim();
        content = rest || st.label;
        bold = !rest;
      }
    }
    return new TableCell({
      width: { size: cols[i], type: WidthType.DXA },
      borders,
      shading: fill ? { fill, type: ShadingType.CLEAR, color: 'auto' } : undefined,
      margins: { top: 60, bottom: 60, left: 100, right: 100 },
      children: [new Paragraph({
        spacing: { after: 0 },
        children: runs(content, { size: 18, bold, color }),
      })],
    });
  };

  return new Table({
    width: { size: CONTENT_W, type: WidthType.DXA },
    columnWidths: cols,
    rows: [
      new TableRow({ tableHeader: true, cantSplit: true, children: header.map((h, i) => mkCell(h, i, true)) }),
      ...body.map(r => new TableRow({
        cantSplit: true,
        children: Array.from({ length: n }, (_, i) => mkCell(r[i] || '', i, false)),
      })),
    ],
  });
}

const children = [];
let i = 0;
while (i < lines.length) {
  const l = lines[i];
  if (!l.trim() || /^---+$/.test(l.trim())) { i++; continue; }

  if (l.startsWith('# ')) {
    children.push(new Paragraph({
      heading: HeadingLevel.TITLE,
      spacing: { after: 160 },
      children: runs(l.slice(2)),
    }));
    i++; continue;
  }
  if (l.startsWith('## ')) {
    children.push(new Paragraph({ heading: HeadingLevel.HEADING_1, children: runs(l.slice(3)) }));
    i++; continue;
  }
  if (l.startsWith('### ')) {
    children.push(new Paragraph({ heading: HeadingLevel.HEADING_2, children: runs(l.slice(4)) }));
    i++; continue;
  }
  if (l.startsWith('|')) {
    const rows = [];
    while (i < lines.length && lines[i].startsWith('|')) { rows.push(splitRow(lines[i])); i++; }
    children.push(buildTable(rows));
    children.push(new Paragraph({ spacing: { after: 120 }, children: [] }));
    continue;
  }
  if (l.startsWith('>')) {
    const buf = [];
    while (i < lines.length && lines[i].startsWith('>')) { buf.push(lines[i].replace(/^>\s?/, '')); i++; }
    children.push(new Paragraph({
      spacing: { before: 80, after: 160 },
      indent: { left: 200, right: 200 },
      shading: { fill: 'EEF6F7', type: ShadingType.CLEAR, color: 'auto' },
      border: { left: { style: BorderStyle.SINGLE, size: 18, color: ACCENT, space: 8 } },
      children: runs(buf.join(' ')),
    }));
    continue;
  }
  const bullet = l.match(/^[-*]\s+(.*)$/);
  if (bullet) {
    children.push(new Paragraph({ numbering: { reference: 'bullets', level: 0 }, spacing: { after: 60 }, children: runs(bullet[1]) }));
    i++; continue;
  }
  const num = l.match(/^(\d+)\.\s+(.*)$/);
  if (num) {
    children.push(new Paragraph({ numbering: { reference: 'nums', level: 0 }, spacing: { after: 60 }, children: runs(num[2]) }));
    i++; continue;
  }
  // párrafo (une líneas contiguas)
  const buf = [l.trim()];
  i++;
  while (i < lines.length && lines[i].trim() && !/^(#|\||>|---|[-*]\s|\d+\.\s)/.test(lines[i])) { buf.push(lines[i].trim()); i++; }
  children.push(new Paragraph({ spacing: { after: 120 }, children: runs(buf.join(' ')) }));
}

const doc = new Document({
  creator: 'Boyacoding UX',
  title: 'Documento',
  styles: {
    default: { document: { run: { font: FONT, size: 21 } } },
    paragraphStyles: [
      { id: 'Title', name: 'Title', basedOn: 'Normal', next: 'Normal', quickFormat: true,
        run: { font: FONT, size: 44, bold: true, color: ACCENT },
        paragraph: { spacing: { before: 0, after: 160 }, keepNext: true } },
      { id: 'Heading1', name: 'heading 1', basedOn: 'Normal', next: 'Normal', quickFormat: true,
        run: { font: FONT, size: 30, bold: true, color: ACCENT },
        paragraph: { spacing: { before: 360, after: 140 }, keepNext: true, outlineLevel: 0 } },
      { id: 'Heading2', name: 'heading 2', basedOn: 'Normal', next: 'Normal', quickFormat: true,
        run: { font: FONT, size: 25, bold: true, color: '333333' },
        paragraph: { spacing: { before: 260, after: 100 }, keepNext: true, outlineLevel: 1 } },
    ],
  },
  numbering: {
    config: [
      { reference: 'bullets', levels: [{ level: 0, format: LevelFormat.BULLET, text: '•', alignment: AlignmentType.LEFT,
        style: { paragraph: { indent: { left: 540, hanging: 270 } } } }] },
      { reference: 'nums', levels: [{ level: 0, format: LevelFormat.DECIMAL, text: '%1.', alignment: AlignmentType.LEFT,
        style: { paragraph: { indent: { left: 540, hanging: 360 } } } }] },
    ],
  },
  sections: [{
    properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 1300, bottom: 1300, left: 1440, right: 1440 } } },
    footers: {
      default: new Footer({ children: [new Paragraph({
        alignment: AlignmentType.CENTER,
        children: [
          new TextRun({ text: 'Boyacoding UX · Cárdenas Visión · Confidencial · Página ', font: FONT, size: 16, color: '777777' }),
          new TextRun({ children: [PageNumber.CURRENT], font: FONT, size: 16, color: '777777' }),
        ],
      })] }),
    },
    children,
  }],
});

Packer.toBuffer(doc).then(buf => { fs.writeFileSync(outPath, buf); console.log('ok', outPath, buf.length); });
