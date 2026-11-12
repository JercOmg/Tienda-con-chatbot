// Utilidades comunes para generar los entregables .docx con un estilo uniforme.
const fs = require('fs')
const path = require('path')
const {
  Document, Packer, Paragraph, TextRun, HeadingLevel, AlignmentType, Table, TableRow, TableCell, WidthType,
  ShadingType, BorderStyle, ImageRun, PageBreak, Header, Footer, PageNumber, TableOfContents, LevelFormat,
} = require('docx')

const NAVY = '12344A'
const ORANGE = 'D0873F'
const GRAY = '5F6B70'
const LIGHT = 'F4F1EA'
const FONT = 'Calibri'
const PAGE_W = 11906 // A4
const MARGIN = 1134 // 2 cm
const CONTENT_W = PAGE_W - 2 * MARGIN // 9638 DXA

const ROOT = path.join(__dirname, '..')
const PROJ = path.join(__dirname, '..', '..')
const img = (rel) => path.join(PROJ, rel)

// Texto con **negritas** y `código` en línea
function runs(text, base = {}) {
  const out = []
  const re = /(\*\*[^*]+\*\*|`[^`]+`)/g
  let last = 0
  let m
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(new TextRun({ text: text.slice(last, m.index), ...base }))
    const t = m[0]
    if (t.startsWith('**')) out.push(new TextRun({ text: t.slice(2, -2), bold: true, ...base }))
    else out.push(new TextRun({ text: t.slice(1, -1), font: 'Consolas', size: 19, color: '7A3E12', ...base }))
    last = m.index + t.length
  }
  if (last < text.length) out.push(new TextRun({ text: text.slice(last), ...base }))
  return out
}

const P = (text, opts = {}) => new Paragraph({ children: runs(text), spacing: { after: 120, line: 288 }, alignment: AlignmentType.JUSTIFIED, ...opts })
const H1 = (text) => new Paragraph({ text, heading: HeadingLevel.HEADING_1, pageBreakBefore: true })
const H1n = (text) => new Paragraph({ text, heading: HeadingLevel.HEADING_1 })
const H2 = (text) => new Paragraph({ text, heading: HeadingLevel.HEADING_2 })
const H3 = (text) => new Paragraph({ text, heading: HeadingLevel.HEADING_3 })
const B = (text, level = 0) => new Paragraph({ children: runs(text), numbering: { reference: 'bullets', level }, spacing: { after: 60, line: 276 } })
const N = (text, ref = 'steps') => new Paragraph({ children: runs(text), numbering: { reference: ref, level: 0 }, spacing: { after: 60, line: 276 } })
const BR = () => new Paragraph({ children: [new PageBreak()] })

function Code(lines) {
  return (Array.isArray(lines) ? lines : lines.split('\n')).map(
    (l, i, arr) =>
      new Paragraph({
        children: [new TextRun({ text: l || ' ', font: 'Consolas', size: 17, color: '1E2B33' })],
        shading: { type: ShadingType.CLEAR, color: 'auto', fill: 'F2F4F5' },
        spacing: { before: i === 0 ? 80 : 0, after: i === arr.length - 1 ? 140 : 0, line: 240 },
        indent: { left: 140, right: 140 },
        border: { left: { style: BorderStyle.SINGLE, size: 12, color: ORANGE, space: 6 } },
      })
  )
}

function Note(text) {
  return new Paragraph({
    children: runs(text, { size: 20 }),
    shading: { type: ShadingType.CLEAR, color: 'auto', fill: 'FFF5EA' },
    border: { left: { style: BorderStyle.SINGLE, size: 18, color: ORANGE, space: 8 } },
    spacing: { before: 80, after: 160, line: 276 },
    indent: { left: 160, right: 160 },
  })
}

let figN = 0
let tabN = 0
function Figure(rel, caption, widthCm = 16) {
  const file = img(rel)
  const buf = fs.readFileSync(file)
  // tamaño real del PNG (cabecera IHDR)
  const w = buf.readUInt32BE(16)
  const h = buf.readUInt32BE(20)
  let wPx = (widthCm / 2.54) * 96
  let hPx = (wPx * h) / w
  const maxH = (21 / 2.54) * 96
  if (hPx > maxH) {
    hPx = maxH
    wPx = (hPx * w) / h
  }
  figN++
  return [
    new Paragraph({ children: [new ImageRun({ data: buf, type: 'png', transformation: { width: Math.round(wPx), height: Math.round(hPx) } })], alignment: AlignmentType.CENTER, spacing: { before: 120, after: 60 }, keepNext: true }),
    new Paragraph({ children: [new TextRun({ text: `Figura ${figN}. `, bold: true, size: 18, color: GRAY }), new TextRun({ text: caption, italics: true, size: 18, color: GRAY })], alignment: AlignmentType.CENTER, spacing: { after: 200 } }),
  ]
}

// Tabla: headers[], rows[][], widths[] en fracciones (suman 1)
function T(headers, rows, widths, caption) {
  const cols = widths || headers.map(() => 1 / headers.length)
  const colW = cols.map((f) => Math.round(f * CONTENT_W))
  colW[colW.length - 1] = CONTENT_W - colW.slice(0, -1).reduce((a, b) => a + b, 0)
  const border = { style: BorderStyle.SINGLE, size: 4, color: 'D5D9D5' }
  const borders = { top: border, bottom: border, left: border, right: border }
  const cell = (text, i, head, zebra) =>
    new TableCell({
      width: { size: colW[i], type: WidthType.DXA },
      borders,
      shading: { type: ShadingType.CLEAR, color: 'auto', fill: head ? NAVY : zebra ? 'F7F6F2' : 'FFFFFF' },
      margins: { top: 60, bottom: 60, left: 100, right: 100 },
      children: String(text)
        .split('\n')
        .map((line) => new Paragraph({ children: runs(line, head ? { bold: true, color: 'FFFFFF', size: 19 } : { size: 19 }), spacing: { after: 0, line: 252 } })),
    })
  const out = []
  if (caption) {
    tabN++
    out.push(new Paragraph({ children: [new TextRun({ text: `Tabla ${tabN}. `, bold: true, size: 18, color: GRAY }), new TextRun({ text: caption, italics: true, size: 18, color: GRAY })], spacing: { before: 160, after: 60 }, keepNext: true }))
  }
  out.push(
    new Table({
      width: { size: CONTENT_W, type: WidthType.DXA },
      columnWidths: colW,
      rows: [
        new TableRow({ tableHeader: true, children: headers.map((h, i) => cell(h, i, true)) }),
        ...rows.map((r, ri) => new TableRow({ cantSplit: true, children: r.map((c, i) => cell(c, i, false, ri % 2 === 1)) })),
      ],
    })
  )
  out.push(new Paragraph({ text: '', spacing: { after: 120 } }))
  return out
}

function Cover({ titulo, subtitulo, fase }) {
  const line = (text, opts) => new Paragraph({ children: [new TextRun({ text, ...opts })], alignment: AlignmentType.LEFT, spacing: { after: 120 } })
  return [
    new Paragraph({ text: '', spacing: { before: 1800 } }),
    line('NEXO MARKET', { font: 'Consolas', size: 24, color: ORANGE, bold: true }),
    new Paragraph({ children: [new TextRun({ text: titulo, size: 60, bold: true, color: NAVY })], spacing: { before: 200, after: 200 } }),
    line(subtitulo, { size: 28, color: GRAY }),
    new Paragraph({ text: '', border: { bottom: { style: BorderStyle.SINGLE, size: 18, color: ORANGE, space: 1 } }, spacing: { after: 400 } }),
    line(fase, { size: 22, color: NAVY, bold: true }),
    line('Proyecto final — Ingeniería de Software II', { size: 22, color: GRAY }),
    line('Arquitectura e implementación de una plataforma distribuida inteligente', { size: 22, color: GRAY }),
    new Paragraph({ text: '', spacing: { before: 2600 } }),
    line('Versión 2.0 · Noviembre de 2026', { size: 20, color: GRAY }),
    BR(),
  ]
}

function TOC() {
  return [
    new Paragraph({ children: [new TextRun({ text: 'Contenido', size: 32, bold: true, color: NAVY })], spacing: { after: 200 } }),
    new TableOfContents('Contenido', { hyperlink: true, headingStyleRange: '1-2' }),
    new Paragraph({ children: [new TextRun({ text: 'Si el índice aparece vacío, en Word haga clic derecho sobre él → «Actualizar campo».', italics: true, size: 16, color: GRAY })] }),
  ]
}

function build(file, titulo, children) {
  const doc = new Document({
    creator: 'Equipo NEXO MARKET',
    title: titulo,
    styles: {
      default: { document: { run: { font: FONT, size: 22, color: '1E2B33' } } },
      paragraphStyles: [
        { id: 'Heading1', name: 'Heading 1', basedOn: 'Normal', next: 'Normal', quickFormat: true, run: { font: FONT, size: 34, bold: true, color: NAVY }, paragraph: { spacing: { before: 240, after: 160 }, keepNext: true, outlineLevel: 0, border: { bottom: { style: BorderStyle.SINGLE, size: 8, color: ORANGE, space: 4 } } } },
        { id: 'Heading2', name: 'Heading 2', basedOn: 'Normal', next: 'Normal', quickFormat: true, run: { font: FONT, size: 27, bold: true, color: NAVY }, paragraph: { spacing: { before: 280, after: 120 }, keepNext: true, outlineLevel: 1 } },
        { id: 'Heading3', name: 'Heading 3', basedOn: 'Normal', next: 'Normal', quickFormat: true, run: { font: FONT, size: 23, bold: true, color: 'B06A2A' }, paragraph: { spacing: { before: 200, after: 80 }, keepNext: true, outlineLevel: 2 } },
      ],
    },
    numbering: {
      config: [
        { reference: 'bullets', levels: [0, 1].map((level) => ({ level, format: LevelFormat.BULLET, text: level ? '–' : '•', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 360 + level * 360, hanging: 260 } } } })) },
        ...['steps', 'steps2', 'steps3', 'steps4', 'steps5', 'steps6'].map((reference) => ({
          reference,
          levels: [{ level: 0, format: LevelFormat.DECIMAL, text: '%1.', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 400, hanging: 300 } } } }],
        })),
      ],
    },
    sections: [
      {
        properties: { page: { size: { width: PAGE_W, height: 16838 }, margin: { top: MARGIN, bottom: MARGIN, left: MARGIN, right: MARGIN } }, titlePage: true },
        headers: { default: new Header({ children: [new Paragraph({ children: [new TextRun({ text: `NEXO MARKET · ${titulo}`, size: 16, color: GRAY })], alignment: AlignmentType.RIGHT })] }) },
        footers: { default: new Footer({ children: [new Paragraph({ children: [new TextRun({ children: ['Página ', PageNumber.CURRENT, ' de ', PageNumber.TOTAL_PAGES], size: 16, color: GRAY })], alignment: AlignmentType.CENTER })] }) },
        children: children.flat(),
      },
    ],
  })
  figN = 0
  tabN = 0
  return Packer.toBuffer(doc).then((buf) => {
    const out = path.join(ROOT, file)
    fs.writeFileSync(out, buf)
    console.log('✓', file, `(${Math.round(buf.length / 1024)} KB)`)
  })
}

module.exports = { P, H1, H1n, H2, H3, B, N, BR, Code, Note, Figure, T, Cover, TOC, build }
