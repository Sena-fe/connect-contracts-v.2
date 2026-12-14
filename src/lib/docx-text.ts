export type DocxParagraph = { text: string; style: string };

async function readDocumentXml(file: File): Promise<string> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const signature = (offset: number) => offset + 4 <= view.byteLength ? view.getUint32(offset, true) : 0;
  let eocd = -1;
  for (let i = Math.max(0, bytes.length - 65_557); i <= bytes.length - 22; i++) {
    if (signature(i) === 0x06054b50) eocd = i;
  }
  if (eocd < 0) throw new Error('This is not a valid Word document. Choose an editable .docx file.');

  const decoder = new TextDecoder();
  const directoryOffset = view.getUint32(eocd + 16, true);
  const entries = view.getUint16(eocd + 10, true);
  let offset = directoryOffset;
  let xml: Uint8Array | undefined;
  let compression = 0;
  for (let i = 0; i < entries; i++) {
    if (signature(offset) !== 0x02014b50) throw new Error('The Word document could not be read. Try saving it again as .docx.');
    const method = view.getUint16(offset + 10, true);
    const compressedSize = view.getUint32(offset + 20, true);
    const nameLength = view.getUint16(offset + 28, true);
    const extraLength = view.getUint16(offset + 30, true);
    const commentLength = view.getUint16(offset + 32, true);
    const localOffset = view.getUint32(offset + 42, true);
    const name = decoder.decode(bytes.subarray(offset + 46, offset + 46 + nameLength));
    if (name === 'word/document.xml') {
      if (signature(localOffset) !== 0x04034b50) throw new Error('The Word document body could not be found.');
      const localNameLength = view.getUint16(localOffset + 26, true);
      const localExtraLength = view.getUint16(localOffset + 28, true);
      const bodyStart = localOffset + 30 + localNameLength + localExtraLength;
      xml = bytes.slice(bodyStart, bodyStart + compressedSize);
      compression = method;
      break;
    }
    offset += 46 + nameLength + extraLength + commentLength;
  }
  if (!xml) throw new Error('No readable text was found in this Word document.');
  const xmlBytes = new Uint8Array(xml.byteLength);
  xmlBytes.set(xml);
  const body = compression === 0
    ? xml
    : compression === 8
      ? new Uint8Array(await new Response(new Blob([xmlBytes.buffer]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer())
      : (() => { throw new Error('This Word document uses an unsupported compression format. Save it again as .docx and retry.'); })();
  return decoder.decode(body);
}

/** Reads text and paragraph styles from the main DOCX body. It does not OCR scanned pages. */
export async function docxParagraphs(file: File): Promise<DocxParagraph[]> {
  const xml = await readDocumentXml(file);
  const parsed = new DOMParser().parseFromString(xml, 'application/xml');
  if (parsed.querySelector('parsererror')) throw new Error('The Word document contains invalid document XML. Save it again as .docx and retry.');
  const wordNamespace = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
  const paragraphs = Array.from(parsed.getElementsByTagNameNS(wordNamespace, 'p'));
  return paragraphs.map(paragraph => {
    const styleElement = paragraph.getElementsByTagNameNS(wordNamespace, 'pStyle').item(0);
    const style = styleElement?.getAttributeNS(wordNamespace, 'val') ?? styleElement?.getAttribute('w:val') ?? '';
    const parts: string[] = [];
    for (const node of Array.from(paragraph.getElementsByTagNameNS(wordNamespace, '*'))) {
      if (node.localName === 't') parts.push(node.textContent ?? '');
      else if (node.localName === 'tab') parts.push('\t');
      else if (node.localName === 'br' || node.localName === 'cr') parts.push('\n');
    }
    return { text: parts.join('').replace(/[ \t]+/g, ' ').trim(), style };
  }).filter(paragraph => paragraph.text.length > 0);
}

/** Read the main text layer of a DOCX in the browser. */
export async function docxText(file: File): Promise<string> {
  return (await docxParagraphs(file)).map(paragraph => paragraph.text).join('\n').trim();
}
