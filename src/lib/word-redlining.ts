import { CURRENCIES, TEMPLATES, clausePlainText, type DraftClause, type DraftContent, type WordClauseChange } from '@/data/contracts';
import type { DocxParagraph } from '@/lib/docx-text';

const MIME_DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const WORD_NS = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';

function escapeXml(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');
}

function wordParagraph(text: string, style = ''): string {
  const paragraphStyle = style ? `<w:pPr><w:pStyle w:val="${style}"/></w:pPr>` : '';
  const runs = text.split('\n').map((line, index) => `${index ? '<w:r><w:br/></w:r>' : ''}<w:r><w:t xml:space="preserve">${escapeXml(line)}</w:t></w:r>`).join('');
  return `<w:p>${paragraphStyle}${runs}</w:p>`;
}

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function zipStored(entries: { name: string; text: string }[]): Uint8Array {
  const encoder = new TextEncoder();
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let localOffset = 0;
  const write16 = (view: DataView, at: number, value: number) => view.setUint16(at, value, true);
  const write32 = (view: DataView, at: number, value: number) => view.setUint32(at, value, true);
  for (const entry of entries) {
    const name = encoder.encode(entry.name);
    const data = encoder.encode(entry.text);
    const checksum = crc32(data);
    const local = new Uint8Array(30 + name.length + data.length);
    const lv = new DataView(local.buffer);
    write32(lv, 0, 0x04034b50); write16(lv, 4, 20); write16(lv, 6, 0); write16(lv, 8, 0);
    write16(lv, 10, 0); write16(lv, 12, 0); write32(lv, 14, checksum); write32(lv, 18, data.length);
    write32(lv, 22, data.length); write16(lv, 26, name.length); write16(lv, 28, 0);
    local.set(name, 30); local.set(data, 30 + name.length); localParts.push(local);

    const central = new Uint8Array(46 + name.length);
    const cv = new DataView(central.buffer);
    write32(cv, 0, 0x02014b50); write16(cv, 4, 20); write16(cv, 6, 20); write16(cv, 8, 0); write16(cv, 10, 0);
    write16(cv, 12, 0); write16(cv, 14, 0); write32(cv, 16, checksum); write32(cv, 20, data.length); write32(cv, 24, data.length);
    write16(cv, 28, name.length); write16(cv, 30, 0); write16(cv, 32, 0); write16(cv, 34, 0); write16(cv, 36, 0);
    write32(cv, 38, 0); write32(cv, 42, localOffset); central.set(name, 46); centralParts.push(central);
    localOffset += local.length;
  }
  const centralSize = centralParts.reduce((sum, part) => sum + part.length, 0);
  const end = new Uint8Array(22); const ev = new DataView(end.buffer);
  write32(ev, 0, 0x06054b50); write16(ev, 4, 0); write16(ev, 6, 0); write16(ev, 8, entries.length);
  write16(ev, 10, entries.length); write32(ev, 12, centralSize); write32(ev, 16, localOffset); write16(ev, 20, 0);
  const result = new Uint8Array(localOffset + centralSize + end.length);
  let cursor = 0;
  for (const part of [...localParts, ...centralParts, end]) { result.set(part, cursor); cursor += part.length; }
  return result;
}

function previewHtmlToWord(html: string): string {
  const parsed = new DOMParser().parseFromString(`<div id="preview-root">${html}</div>`, 'text/html');
  const root = parsed.getElementById('preview-root');
  if (!root) return '';

  const run = (text: string, bold = false, italic = false): string => {
    if (!text) return '';
    const properties = bold || italic ? `<w:rPr>${bold ? '<w:b/>' : ''}${italic ? '<w:i/>' : ''}</w:rPr>` : '';
    return text.split(/\r?\n/).map((line, index) => `${index ? '<w:r><w:br/></w:r>' : ''}<w:r>${properties}<w:t xml:space="preserve">${escapeXml(line)}</w:t></w:r>`).join('');
  };
  const inline = (node: Node, bold = false, italic = false): string => {
    if (node.nodeType === Node.TEXT_NODE) return run(node.textContent ?? '', bold, italic);
    if (!(node instanceof HTMLElement)) return '';
    if (node.hidden || node.getAttribute('aria-hidden') === 'true') return '';
    if (node.tagName === 'IMG') return run(node.getAttribute('alt') ?? '', bold, italic);
    const nextBold = bold || ['B', 'STRONG'].includes(node.tagName) || /font-semibold|font-bold/.test(node.className);
    const nextItalic = italic || ['I', 'EM'].includes(node.tagName);
    if (node.tagName === 'BR') return '<w:r><w:br/></w:r>';
    return Array.from(node.childNodes).map((child, index) => `${index > 0 && ['DIV', 'P'].includes(node.tagName) ? '<w:r><w:br/></w:r>' : ''}${inline(child, nextBold, nextItalic)}`).join('');
  };
  const paragraph = (element: HTMLElement, opts: { heading?: number; pageBreak?: boolean; baseFont?: string } = {}): string => {
    const classes = element.className;
    const style = element.style;
    const fontName = style.fontFamily?.split(',')[0]?.replace(/["']/g, '').trim() || (/font-serif/.test(classes) ? 'Georgia' : /font-sans/.test(classes) ? 'Arial' : opts.baseFont);
    const computedSize = Number.parseFloat(style.fontSize);
    const fontSize = computedSize ? Math.round(computedSize * 1.5) : /text-\[10px\]/.test(classes) ? 16 : /text-xs/.test(classes) ? 18 : /text-sm/.test(classes) ? 20 : /text-base/.test(classes) ? 22 : /text-lg/.test(classes) ? 24 : /text-xl/.test(classes) ? 30 : /text-2xl/.test(classes) ? 36 : undefined;
    const before = Number.parseFloat(style.marginTop || style.paddingTop || '0') * 15;
    const after = Number.parseFloat(style.marginBottom || style.paddingBottom || '0') * 15;
    const lineHeight = Number.parseFloat(style.lineHeight);
    const alignment = style.textAlign || (/text-center/.test(classes) ? 'center' : /text-right/.test(classes) ? 'right' : /text-justify/.test(classes) ? 'justify' : '');
    const properties = [
      opts.heading ? `<w:pStyle w:val="Heading${opts.heading}"/>` : '',
      opts.pageBreak ? '<w:pageBreakBefore/>' : '',
      alignment ? `<w:jc w:val="${alignment === 'justify' ? 'both' : alignment}"/>` : '',
      before || after || lineHeight ? `<w:spacing${before || after ? ` w:before="${Math.round(before)}" w:after="${Math.round(after)}"` : ''}${lineHeight ? ` w:line="${Math.round(lineHeight * 15)}" w:lineRule="auto"` : ''}/>` : /mt-1|mb-1/.test(classes) ? '<w:spacing w:before="60" w:after="60"/>' : /mt-2|mb-2/.test(classes) ? '<w:spacing w:before="120" w:after="120"/>' : /mt-3|mb-3/.test(classes) ? '<w:spacing w:before="180" w:after="180"/>' : '',
      /tabular-nums/.test(classes) ? '<w:tabs><w:tab w:val="right" w:pos="720"/></w:tabs><w:ind w:left="720" w:hanging="720"/>' : /pl-6/.test(classes) ? '<w:ind w:left="720"/>' : /pl-5/.test(classes) ? '<w:ind w:left="600"/>' : /pl-4/.test(classes) ? '<w:ind w:left="480"/>' : '',
      fontName ? `<w:rPr><w:rFonts w:ascii="${fontName}" w:hAnsi="${fontName}"/>${fontSize ? `<w:sz w:val="${fontSize}"/>` : ''}${Number(style.fontWeight) >= 600 || /font-bold|font-semibold|font-medium/.test(classes) || Boolean(opts.heading) ? '<w:b/>' : ''}${style.fontStyle === 'italic' || /italic/.test(classes) ? '<w:i/>' : ''}</w:rPr>` : '',
    ].filter(Boolean).join('');
    const baseBold = /font-bold|font-semibold|font-medium/.test(classes) || Boolean(opts.heading);
    const baseItalic = /italic/.test(classes);
    const children = Array.from(element.childNodes).map((child, index) => `${/tabular-nums/.test(classes) && index === 1 ? '<w:r><w:tab/></w:r>' : ''}${inline(child, baseBold, baseItalic)}`).join('');
    return `<w:p>${properties ? `<w:pPr>${properties}</w:pPr>` : ''}${children || '<w:r><w:t></w:t></w:r>'}</w:p>`;
  };
  const cell = (element: HTMLElement, baseFont: string): string => {
    const content = paragraph(element, { baseFont });
    return `<w:tc><w:tcPr><w:tcMar><w:top w:w="80" w:type="dxa"/><w:bottom w:w="80" w:type="dxa"/><w:start w:w="100" w:type="dxa"/><w:end w:w="100" w:type="dxa"/></w:tcMar></w:tcPr>${content}</w:tc>`;
  };
  const table = (element: HTMLElement, baseFont: string): string => {
    const rows = Array.from((element as HTMLTableElement).rows);
    const renderedRows = rows.map(row => `<w:tr>${Array.from(row.children).map(item => cell(item as HTMLElement, baseFont)).join('')}</w:tr>`).join('');
    const columnCount = Math.max(1, rows[0]?.children.length ?? 1);
    const widths = Array.from({ length: columnCount }, (_, index) => {
      const percent = rows[0]?.children[index]?.getAttribute('class')?.match(/w-\[(\d+)%\]/)?.[1];
      const totalPx = Number.parseFloat(element.style.width);
      const px = Number.parseFloat((rows[0]?.children[index] as HTMLElement | undefined)?.style.width || '');
      return percent ? Math.round(9000 * Number(percent) / 100) : totalPx && px ? Math.round(9000 * px / totalPx) : Math.floor(9000 / columnCount);
    });
    const grid = `<w:tblGrid>${widths.map(width => `<w:gridCol w:w="${width}"/>`).join('')}</w:tblGrid>`;
    return `<w:tbl><w:tblPr><w:tblW w:w="9000" w:type="dxa"/><w:tblBorders><w:top w:val="single" w:sz="4" w:color="AAB2BD"/><w:left w:val="single" w:sz="4" w:color="AAB2BD"/><w:bottom w:val="single" w:sz="4" w:color="AAB2BD"/><w:right w:val="single" w:sz="4" w:color="AAB2BD"/><w:insideH w:val="single" w:sz="4" w:color="AAB2BD"/><w:insideV w:val="single" w:sz="4" w:color="AAB2BD"/></w:tblBorders></w:tblPr>${grid}${renderedRows}</w:tbl>`;
  };
  function render(element: HTMLElement, pageBreak = false, baseFont = 'Georgia'): string[] {
    if (element.hidden || element.getAttribute('aria-hidden') === 'true') return [];
    if (element.tagName === 'TABLE') return [table(element, baseFont)];
    if (/^H[1-6]$/.test(element.tagName)) return [paragraph(element, { heading: Number(element.tagName.slice(1)), pageBreak, baseFont })];
    if (element.tagName === 'P') return [paragraph(element, { pageBreak, baseFont })];
    if (element.tagName === 'DIV' && /grid-cols-/.test(element.className) && element.children.length) {
      const columnCount = Number(element.className.match(/grid-cols-(\d+)/)?.[1] ?? 2);
      const children = Array.from(element.children);
      const rows: string[] = [];
      for (let index = 0; index < children.length; index += columnCount) {
        rows.push(`<w:tr>${children.slice(index, index + columnCount).map(child => cell(child as HTMLElement, baseFont)).join('')}</w:tr>`);
      }
      const tracks = (element.style.gridTemplateColumns || '').match(/[\d.]+px/g)?.map(value => Number.parseFloat(value)) ?? [];
      const totalTrackWidth = tracks.reduce((sum, value) => sum + value, 0);
      const grid = `<w:tblGrid>${Array.from({ length: columnCount }, (_, index) => `<w:gridCol w:w="${totalTrackWidth ? Math.round(9000 * (tracks[index] ?? 0) / totalTrackWidth) : Math.floor(9000 / columnCount)}"/>`).join('')}</w:tblGrid>`;
      return [`<w:tbl><w:tblPr><w:tblW w:w="9000" w:type="dxa"/><w:tblLayout w:type="fixed"/><w:tblBorders><w:top w:val="single" w:sz="4" w:color="AAB2BD"/><w:left w:val="single" w:sz="4" w:color="AAB2BD"/><w:bottom w:val="single" w:sz="4" w:color="AAB2BD"/><w:right w:val="single" w:sz="4" w:color="AAB2BD"/><w:insideH w:val="single" w:sz="4" w:color="AAB2BD"/><w:insideV w:val="single" w:sz="4" w:color="AAB2BD"/></w:tblBorders></w:tblPr>${grid}${rows.join('')}</w:tbl>`];
    }
    if (element.tagName === 'OL' || element.tagName === 'UL') {
      const items = Array.from(element.children).filter(child => child.tagName === 'LI');
      const alpha = /lower-alpha/.test(element.className);
      return items.map((item, index) => {
        const ordinal = alpha ? String.fromCharCode(97 + (index % 26)) : String(index + 1);
        const marker = element.tagName === 'UL' ? '•' : alpha ? `${ordinal})` : `${ordinal}.`;
        return `<w:p><w:pPr>${pageBreak && index === 0 ? '<w:pageBreakBefore/>' : ''}<w:ind w:left="360" w:hanging="240"/></w:pPr><w:r><w:t xml:space="preserve">${marker} </w:t></w:r>${Array.from(item.childNodes).map(child => inline(child)).join('')}</w:p>`;
      });
    }
    if (element.tagName === 'LI') return [`<w:p>${pageBreak ? '<w:pPr><w:pageBreakBefore/></w:pPr>' : ''}<w:r><w:t xml:space="preserve">• </w:t></w:r>${Array.from(element.childNodes).map(child => inline(child)).join('')}</w:p>`];
    if (element.tagName === 'DIV' && element.classList.contains('flex') && Array.from(element.children).every(child => child.tagName === 'SPAN')) return [paragraph(element, { pageBreak, baseFont })];
    const children = Array.from(element.children).flatMap((child, index) => render(child as HTMLElement, pageBreak && index === 0, baseFont));
    if (children.length) {
      const hasBottomBorder = Number.parseFloat(element.style.borderBottomWidth) > 0 && element.style.borderBottomStyle !== 'none';
      const hasTopBorder = Number.parseFloat(element.style.borderTopWidth) > 0 && element.style.borderTopStyle !== 'none';
      const rule = '<w:p><w:pPr><w:spacing w:before="40" w:after="40"/><w:pBdr><w:bottom w:val="single" w:sz="4" w:color="AAB2BD"/></w:pBdr></w:pPr><w:r><w:t></w:t></w:r></w:p>';
      return [...(hasTopBorder ? [rule] : []), ...children, ...(hasBottomBorder ? [rule] : [])];
    }
    return element.textContent?.trim() ? [paragraph(element, { pageBreak, baseFont })] : [];
  }

  const pages = Array.from(root.querySelectorAll(':scope > article[aria-label^="Contract preview page"]'));
  const targets = pages.length ? pages : [root];
  return targets.flatMap((page, index) => [
    ...(index > 0 ? ['<w:p><w:pPr><w:pageBreakBefore/></w:pPr><w:r><w:t></w:t></w:r></w:p>'] : []),
    ...Array.from(page.children).flatMap(child => render(child as HTMLElement, false, /\[font-family:Arial,sans-serif\]/.test((page as HTMLElement).className) ? 'Arial' : 'Georgia')),
  ]).join('');
}

export function contractDocxBlob(content: DraftContent, contractId: string, version: number, previewHtml?: string): Blob {
  const translated = (key: string, fallback: string) => content.bilingualLanguage ? content.bilingualTranslations?.[key] || fallback : fallback;
  const language = content.bilingualLanguage;
  const labels = language === 'pt-BR'
    ? { type: 'Tipo de contrato', supplier: 'Fornecedor', parent: 'Contrato principal', entity: 'Entidade compradora', effective: 'Data de vigência', end: 'Data final', spend: 'Valor do contrato', commercial: 'Condições comerciais', basis: 'Base do valor', due: 'Base do vencimento', run: 'Frequência de pagamento', structure: 'Estrutura de pagamento', term: 'Condições de vigência', termType: 'Tipo de prazo', renewal: 'Prazo de renovação', limit: 'Limite de renovações', notice: 'Prazo de aviso', schedule: 'Cronograma de pagamento', law: 'Lei aplicável', scope: 'Escopo e entregáveis', payment: 'Condições de pagamento', pricing: 'Detalhes de preço' }
    : language === 'es'
      ? { type: 'Tipo de contrato', supplier: 'Proveedor', parent: 'Contrato principal', entity: 'Entidad compradora', effective: 'Fecha de vigencia', end: 'Fecha de finalización', spend: 'Valor del contrato', commercial: 'Condiciones comerciales', basis: 'Base del valor', due: 'Base de vencimiento', run: 'Frecuencia de pago', structure: 'Estructura de pago', term: 'Condiciones del plazo', termType: 'Tipo de plazo', renewal: 'Plazo de renovación', limit: 'Límite de renovaciones', notice: 'Plazo de aviso', schedule: 'Calendario de pagos', law: 'Ley aplicable', scope: 'Alcance y entregables', payment: 'Condiciones de pago', pricing: 'Detalles de precios' }
      : { type: 'Agreement type', supplier: 'Supplier', parent: 'Parent agreement', entity: 'Buyer entity', effective: 'Effective date', end: 'End date', spend: 'Contract spend', commercial: 'Commercial settings', basis: 'Value basis', due: 'Due date basis', run: 'Payment run frequency', structure: 'Payment structure', term: 'Term settings', termType: 'Term type', renewal: 'Renewal term', limit: 'Renewal limit', notice: 'Notice period', schedule: 'Payment schedule', law: 'Governing law', scope: 'Scope & Deliverables', payment: 'Payment Terms', pricing: 'Pricing details' };
  const scopeText = translated('scope', clausePlainText(content.scope));
  const paymentText = content.paymentTermsClause ? translated('payment-terms', clausePlainText(content.paymentTermsClause)) : '';
  const sections = [wordParagraph(content.title || 'Contract draft', 'Title'), wordParagraph(`Contract ID: ${contractId} · version ${version}`),
    wordParagraph(`${labels.type}: ${TEMPLATES.find(template=>template.id===content.templateId)?.type??content.templateId}`), wordParagraph(`${labels.supplier}: ${content.supplier || 'Not specified'}`),
    ...(content.parentId ? [wordParagraph(`${labels.parent}: ${content.parentId}`)] : []),
    wordParagraph(`${labels.entity}: ${(content.legalEntities?.length ? content.legalEntities : [content.entity]).filter(Boolean).join(', ') || 'Not specified'}`),
    wordParagraph(`${labels.effective}: ${content.start || 'Not specified'} · ${labels.end}: ${content.end || 'Not specified'}`),
    wordParagraph(`${labels.spend}: ${content.value || '0'} ${content.currency || 'USD'}`),
    wordParagraph(`${labels.commercial}: ${labels.basis}: ${content.valueBasis || 'Not set'} · ${labels.due}: ${content.paymentTermMethod || 'Not set'} · ${labels.run}: ${content.paymentRunFrequency || 'Not set'} · ${labels.structure}: ${content.paymentTiers?.mode || 'single-term'}`),
    wordParagraph(`${labels.term}: ${labels.termType}: ${content.termType || 'Fixed Term'} · ${labels.renewal}: ${content.termType === 'Automatic Renewal' ? `${content.renewalTermMonths ?? 12} months` : 'Not applicable'} · ${labels.limit}: ${content.termType === 'Automatic Renewal' ? content.renewalLimit == null ? 'Unlimited' : String(content.renewalLimit) : 'Not applicable'} · ${labels.notice}: ${content.terminationNoticeDays || 'Not set'} days`),
    wordParagraph(`${labels.schedule}: mode=${content.paymentTiers?.mode ?? 'single-term'}${content.paymentTiers ? `; ${content.paymentTiers.tiers.map(tier => `${tier.label} | ${tier.percent} | ${tier.days}`).join('; ')}` : ''}`),
    wordParagraph(`${labels.law}: ${content.law || 'Not specified'}`),
    wordParagraph(labels.scope, 'Heading1'), wordParagraph(scopeText || 'No scope has been added.')];
  if (paymentText) {
    sections.push(wordParagraph(labels.payment, 'Heading1'), wordParagraph(paymentText));
  }
  for (const clause of content.clauses) {
    if (clause.name.trim().toLowerCase() === 'payment terms' && content.paymentTermsClause) continue;
    sections.push(wordParagraph(translated(`title:${clause.id}`, clause.name), 'Heading1'), wordParagraph(translated(clause.id, clausePlainText(clause.text))));
  }
  if (content.pricingVolume) {
    sections.push(wordParagraph(labels.pricing, 'Heading1'));
    sections.push(wordParagraph(content.pricingVolume.columns.map(column => column.label).join(' | ')));
    for (const row of content.pricingVolume.rows) sections.push(wordParagraph(translated('pricing-table', row.join(' | '))));
  }
  const previewSections = previewHtml ? previewHtmlToWord(previewHtml) : '';
  const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="${WORD_NS}" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><w:body>${previewSections || sections.join('')}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="708" w:footer="708" w:gutter="0"/></w:sectPr></w:body></w:document>`;
  const stylesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles xmlns:w="${WORD_NS}"><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:rPr><w:sz w:val="22"/></w:rPr></w:style><w:style w:type="paragraph" w:styleId="Title"><w:name w:val="Title"/><w:basedOn w:val="Normal"/><w:pPr><w:keepNext/></w:pPr><w:rPr><w:b/><w:sz w:val="36"/></w:rPr></w:style><w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:basedOn w:val="Normal"/><w:pPr><w:keepNext/><w:spacing w:before="300" w:after="100"/></w:pPr><w:rPr><w:b/><w:sz w:val="28"/></w:rPr></w:style></w:styles>`;
  const entries = [
    { name: '[Content_Types].xml', text: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/></Types>' },
    { name: '_rels/.rels', text: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>' },
    { name: 'word/document.xml', text: documentXml },
    { name: 'word/styles.xml', text: stylesXml },
    { name: 'word/_rels/document.xml.rels', text: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>' },
  ];
  const zip=zipStored(entries);
  return new Blob([zip.buffer.slice(zip.byteOffset,zip.byteOffset+zip.byteLength) as ArrayBuffer], { type: MIME_DOCX });
}

type Section = { key: string; name: string; text: string; clauseId?: string };
const normalizeName = (value: string) => value.toLocaleLowerCase().replace(/^\s*\d+(?:\.\d+)*[.)]?\s*/, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const normalizeText = (value: string) => value.replace(/\r/g, '').replace(/[\t ]+/g, ' ').replace(/\s*\n\s*/g, '\n').trim();

function baselineSections(content: DraftContent): Section[] {
  const sections: Section[] = [{ key: 'scope', name: 'Scope & Deliverables', text: clausePlainText(content.scope) }];
  if (content.paymentTermsClause) {
    sections.push({ key: 'payment-terms', clauseId: 'payment-terms', name: 'Payment Terms', text: clausePlainText(content.paymentTermsClause) });
  }
  for (const clause of content.clauses) {
    if (clause.name.trim().toLowerCase() === 'payment terms' && content.paymentTermsClause) continue;
    sections.push({ key: clause.id, clauseId: clause.id, name: clause.name, text: clausePlainText(clause.text) });
  }
  if (content.pricingVolume) {
    const text = [content.pricingVolume.columns.map(column => column.label).join(' | '), ...content.pricingVolume.rows.map(row => row.join(' | '))].join('\n');
    sections.push({ key: 'pricing-table', clauseId: 'pricing-table', name: 'Pricing details', text });
  }
  return sections;
}

export function compareReturnedWord(content: DraftContent, paragraphs: DocxParagraph[]): WordClauseChange[] {
  const baseline = baselineSections(content);
  const names = new Map(baseline.map(section => [normalizeName(section.name), section]));
  const headingParagraphs = paragraphs.filter(paragraph => /heading\s*1/i.test(paragraph.style) || names.has(normalizeName(paragraph.text)));
  if (!headingParagraphs.length) throw new Error('No clause headings were found. Keep the Connect heading styles or restore the clause titles, then upload the Word document again.');
  const incoming: Section[] = [];
  for (let i = 0; i < paragraphs.length; i++) {
    const paragraph = paragraphs[i]!;
    const isHeading = /heading\s*1/i.test(paragraph.style) || names.has(normalizeName(paragraph.text));
    if (!isHeading) continue;
    const name = paragraph.text.replace(/^\s*\d+(?:\.\d+)*[.)]?\s*/, '').trim();
    if (!name || ['contract details'].includes(normalizeName(name))) continue;
    const body: string[] = [];
    for (let j = i + 1; j < paragraphs.length; j++) {
      const next = paragraphs[j]!;
      if (/heading\s*1/i.test(next.style) || names.has(normalizeName(next.text))) break;
      body.push(next.text);
    }
    incoming.push({ key: normalizeName(name), name, text: body.join('\n').trim() });
  }
  const incomingByName = new Map(incoming.map(section => [normalizeName(section.name), section]));
  const changes: WordClauseChange[] = [];
  for (const original of baseline) {
    const returned = incomingByName.get(normalizeName(original.name));
    if (!returned) {
      const pricingTable=original.clauseId==='pricing-table';
      changes.push({ id: `word-${changes.length + 1}`, kind: 'Removed', ...(original.clauseId?{clauseId:original.clauseId}:{}), clauseName: original.name, originalText: original.text, proposedText: '', resolution: 'Pending', ...(pricingTable?{structuredField:'pricingVolume' as const,structuredValue:''}:{}) });
    } else if (normalizeText(original.text) !== normalizeText(returned.text)) {
      const isPaymentTerms=original.clauseId==='payment-terms';
      const parsedDays=isPaymentTerms?returned.text.match(/\(\s*(\d{1,3})\s*\)\s*(?:calendar\s+)?days?\b/i)?.[1]??returned.text.match(/\b(\d{1,3})\s+(?:calendar\s+)?days?\b/i)?.[1]:undefined;
      const isGoverningLaw=/governing\s+law|applicable\s+law/i.test(original.name);
      const parsedLaw=isGoverningLaw?returned.text.match(/(?:governed\s+by|laws?\s+of|law\s+of)\s+(?:the\s+)?([^.;,\n]+)/i)?.[1]?.trim():undefined;
      const isPricingTable=original.clauseId==='pricing-table';
      changes.push({ id: `word-${changes.length + 1}`, kind: 'Modified', ...(original.clauseId?{clauseId:original.clauseId}:{}), clauseName: original.name, originalText: original.text, proposedText: returned.text, resolution: 'Pending', ...(isPaymentTerms?{structuredField:'paymentDays' as const,...(parsedDays?{structuredValue:parsedDays}:{})}:{}),...(isGoverningLaw?{structuredField:'law' as const,...(parsedLaw?{structuredValue:parsedLaw}:{})}:{}),...(isPricingTable?{structuredField:'pricingVolume' as const,structuredValue:returned.text}:{}) });
    }
  }
  for (const returned of incoming) {
    if (names.has(normalizeName(returned.name))) continue;
    const isPricingTable=normalizeName(returned.name)==='pricing details';
    changes.push({ id: `word-${changes.length + 1}`, kind: 'Added', ...(isPricingTable?{clauseId:'pricing-table'}:{}), clauseName: returned.name || 'Custom clause', originalText: '', proposedText: returned.text, resolution: 'Pending', ...(isPricingTable?{structuredField:'pricingVolume' as const,structuredValue:returned.text}:{}) });
  }
  const details = paragraphs.map(paragraph => paragraph.text).join('\n');
  const addFieldChange = (structuredField: NonNullable<WordClauseChange['structuredField']>, clauseName: string, originalText: string, proposedText: string, structuredValue?:string) => {
    const canonical=(value:string)=>normalizeText(value).replace(/,/g,'').toLowerCase();
    if (canonical(originalText) === canonical(proposedText)) return;
    changes.push({ id: `word-${changes.length + 1}`, kind: 'Modified', clauseId: `field-${structuredField}`, clauseName, originalText, proposedText, resolution: 'Pending', structuredField, ...(structuredValue?{structuredValue}:{}) });
  };
  const field = (label:string) => details.match(new RegExp(`^${label}:\\s*([^\\r\\n]*)`,'im'))?.[1]?.trim();
  const fieldChanges:[NonNullable<WordClauseChange['structuredField']>,string,string|undefined,string|undefined][]=[
    ['title','Contract name',content.title,paragraphs.find(paragraph=>/title/i.test(paragraph.style))?.text?.trim()],
    ['templateId','Agreement type',TEMPLATES.find(template=>template.id===content.templateId)?.type??content.templateId,field('Agreement type')],
    ['supplier','Supplier',content.supplier,field('Supplier')],
    ['parentId','Parent agreement',content.parentId||'Not specified',field('Parent agreement')],
    ['legalEntities','Buyer entity',(content.legalEntities?.length?content.legalEntities:[content.entity]).filter(Boolean).join(', ')||'Not specified',field('Buyer entity')],
    ['law','Governing law',content.law,field('Governing law')],
  ];
  for(const [key,label,before,after] of fieldChanges){if(before!==undefined&&after!==undefined&&normalizeText(before)!==normalizeText(after)&&after!=='Not specified'){const value=key==='templateId'?TEMPLATES.find(template=>template.id===after||template.type.toLowerCase()===after.toLowerCase())?.id??after:after;addFieldChange(key,label,before,after,value);}}
  const spend = details.match(/Contract spend:\s*([^\r\n]+)/i)?.[1]?.trim();
  if (spend) {
    const money=(value:string)=>{
      const amount=value.match(/(?:^|[^\d])([\d,]+(?:\.\d+)?)/)?.[1]?.replace(/,/g,'');
      const code=CURRENCIES.find(currency=>new RegExp(`\\b${currency}\\b`,'i').test(value));
      const symbol=/€/.test(value)?'EUR':/£/.test(value)?'GBP':/R\$/.test(value)?'BRL':/\$/.test(value)?'USD':undefined;
      return {amount,currency:code??symbol};
    };
    const before=money(`${content.value||'0'} ${content.currency||'USD'}`);const after=money(spend);
    if(after.amount&&after.amount!==String(Number(before.amount??0)))addFieldChange('value','Committed value',content.value||'0',spend,after.amount);
    if(after.currency&&after.currency!==content.currency)addFieldChange('currency','Currency',content.currency||'USD',after.currency,after.currency);
  }
  const dates = details.match(/Effective date:\s*(.*?)\s*[·|]\s*End date:\s*([^\r\n]+)/i);
  if (dates) {
    const isoDate=(value:string)=>/^\d{4}-\d{2}-\d{2}$/.test(value.trim())?value.trim():undefined;
    if(!/^not specified$/i.test(dates[1]!.trim()))addFieldChange('effectiveDate', 'Effective date', content.start || 'Not specified', dates[1]!.trim(),isoDate(dates[1]!));
    if(!/^not specified$/i.test(dates[2]!.trim()))addFieldChange('endDate', 'End date', content.end || 'Not specified', dates[2]!.trim(),isoDate(dates[2]!));
  }
  const settings=field('Commercial settings');
  if(settings){
    const setting=(label:string)=>settings.match(new RegExp(`${label}:\\s*([^·]+)`,'i'))?.[1]?.trim();
    const checks:[NonNullable<WordClauseChange['structuredField']>,string,string|undefined,string|undefined][]=[
      ['valueBasis','Spend basis',content.valueBasis,setting('Value basis')],
      ['paymentTermMethod','Payment due date basis',content.paymentTermMethod,setting('Due date basis')],
      ['paymentRunFrequency','Payment run frequency',content.paymentRunFrequency,setting('Payment run frequency')],
      ['paymentStructure','Payment structure',content.paymentTiers?.mode??'single-term',setting('Payment structure')],
    ];
    for(const [key,label,before,after] of checks){const previous=before??'Not set';if(after&&after!=='Not set'&&normalizeText(previous)!==normalizeText(after)){const value=key==='paymentStructure'?after.toLowerCase().replace(/\s+/g,'-'):after;addFieldChange(key,label,previous,after,value);}}
  }
  const termSettings=field('Term settings');
  if(termSettings){
    const setting=(label:string)=>termSettings.match(new RegExp(`${label}:\\s*([^·]+)`,'i'))?.[1]?.trim();
    const checks:[NonNullable<WordClauseChange['structuredField']>,string,string|undefined,string|undefined][]=[
      ['termType','Term type',content.termType??'Fixed Term',setting('Term type')],
      ['renewalTermMonths','Renewal term',content.renewalTermMonths===undefined?'Not set':`${content.renewalTermMonths} months`,setting('Renewal term')],
      ['renewalLimit','Renewal limit',content.renewalLimit==null?'Unlimited':String(content.renewalLimit),setting('Renewal limit')],
      ['terminationNoticeDays','Notice period',content.terminationNoticeDays??'Not set',setting('Notice period')?.replace(/\s*days?$/i,'')],
    ];
    for(const [key,label,before,after] of checks){
      if(!after||after==='Not applicable'&&(key==='renewalTermMonths'||key==='renewalLimit')||normalizeText(before??'Not set')===normalizeText(after))continue;
      const normalized=key==='renewalTermMonths'?after.replace(/\s*months?$/i,'').trim():after;
      addFieldChange(key,label,before??'Not set',after,normalized);
    }
  }
  const paymentSchedule=field('Payment schedule');
  if(paymentSchedule&&!/^mode=single-term$/i.test(paymentSchedule)){
    const before=`mode=${content.paymentTiers?.mode??'single-term'}${content.paymentTiers?`; ${content.paymentTiers.tiers.map(tier=>`${tier.label} | ${tier.percent} | ${tier.days}`).join('; ')}`:''}`;
    const after=paymentSchedule.trim();
    if(normalizeText(before)!==normalizeText(after))addFieldChange('paymentTiers','Payment schedule',before,after,after);
  }
  return changes;
}

export function wordClauseCount(content: DraftContent): number { return baselineSections(content).length; }

export function downloadBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url; anchor.download = fileName; anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
