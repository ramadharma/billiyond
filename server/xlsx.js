const xml = text => String(text).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[char]);
const spreadsheet = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const relation = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const header = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const xmlfile = value => header + value;
// A cell is a plain value, or { value, bold, digits } where digits groups thousands and sets the decimal places.
const formats = [0, 3, 4];
const cellOf = cell => cell && typeof cell === 'object' ? cell : { value: cell };
const styleOf = ({ bold, digits }) => (bold ? formats.length : 0) + (digits == null ? 0 : digits ? 2 : 1);
const styles = `<styleSheet xmlns="${spreadsheet}"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="${formats.length * 2}">${[0, 1].map(font => formats.map(format => `<xf numFmtId="${format}" fontId="${font}" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1"/>`).join('')).join('')}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;

export function xlsx(sheets) {
  const names = Object.keys(sheets);
  const each = render => names.map((name, i) => render(name, i + 1)).join('');
  const relationship = (id, type, target) => `<Relationship Id="rId${id}" Type="${relation}/${type}" Target="${target}"/>`;
  const relationships = content => xmlfile(`<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${content}</Relationships>`);
  const files = {
    '[Content_Types].xml': xmlfile(`<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${each((_, n) => `<Override PartName="/xl/worksheets/sheet${n}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`)}</Types>`),
    '_rels/.rels': relationships(relationship(1, 'officeDocument', 'xl/workbook.xml')),
    'xl/workbook.xml': xmlfile(`<workbook xmlns="${spreadsheet}" xmlns:r="${relation}"><sheets>${each((name, n) => `<sheet name="${xml(name)}" sheetId="${n}" r:id="rId${n}"/>`)}</sheets></workbook>`),
    'xl/_rels/workbook.xml.rels': relationships(each((_, n) => relationship(n, 'worksheet', `worksheets/sheet${n}.xml`)) + relationship(names.length + 1, 'styles', 'styles.xml')),
    'xl/styles.xml': xmlfile(styles)
  };
  names.forEach((name, i) => {
    const rows = sheets[name].map((row, r) => `<row r="${r + 1}">${row.map((cell, c) => {
      const { value } = cellOf(cell);
      const style = styleOf(cellOf(cell));
      const ref = String.fromCharCode(65 + c) + (r + 1) + (style ? `" s="${style}` : '');
      if (value == null) return `<c r="${ref}"/>`;
      if (typeof value === 'number' && Number.isFinite(value)) return `<c r="${ref}"><v>${value}</v></c>`;
      return `<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${xml(value)}</t></is></c>`;
    }).join('')}</row>`).join('');
    const columns = Array.from({ length: Math.max(...sheets[name].slice(0, 50).map(row => row.length), 1) }, (_, c) => {
      const width = Math.max(13, Math.min(32, 3 + Math.max(...sheets[name].slice(0, 50).map(row => String(cellOf(row[c]).value ?? '').length))));
      return `<col min="${c + 1}" max="${c + 1}" width="${width}" customWidth="1"/>`;
    }).join('');
    files[`xl/worksheets/sheet${i + 1}.xml`] = xmlfile(`<worksheet xmlns="${spreadsheet}"><cols>${columns}</cols><sheetData>${rows}</sheetData></worksheet>`);
  });
  return zip(files);
}

const crcTable = Array.from({ length: 256 }, (_, i) => {
  for (let bit = 0; bit < 8; bit++) i = (i & 1) ? 0xedb88320 ^ (i >>> 1) : i >>> 1;
  return i;
});
const crc32 = data => {
  let crc = 0xffffffff;
  for (const byte of data) crc = crcTable[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
};
function zip(files) {
  const encoder = new TextEncoder();
  const local = [];
  const directory = [];
  let offset = 0;
  let directorySize = 0;
  for (const [path, contents] of Object.entries(files)) {
    const name = encoder.encode(path);
    const data = encoder.encode(contents);
    const crc = crc32(data);
    const file = new Uint8Array(30 + name.length);
    const l = new DataView(file.buffer);
    l.setUint32(0, 0x04034b50, true);
    l.setUint16(4, 20, true);
    l.setUint16(12, 33, true);
    l.setUint32(14, crc, true);
    l.setUint32(18, data.length, true);
    l.setUint32(22, data.length, true);
    l.setUint16(26, name.length, true);
    file.set(name, 30);
    local.push(file, data);
    const index = new Uint8Array(46 + name.length);
    const d = new DataView(index.buffer);
    d.setUint32(0, 0x02014b50, true);
    d.setUint16(4, 20, true);
    d.setUint16(6, 20, true);
    d.setUint16(14, 33, true);
    d.setUint32(16, crc, true);
    d.setUint32(20, data.length, true);
    d.setUint32(24, data.length, true);
    d.setUint16(28, name.length, true);
    d.setUint32(42, offset, true);
    index.set(name, 46);
    directory.push(index);
    directorySize += index.length;
    offset += file.length + data.length;
  }
  const out = new Uint8Array(offset + directorySize + 22);
  let cursor = 0;
  for (const block of [...local, ...directory]) {
    out.set(block, cursor);
    cursor += block.length;
  }
  const end = new DataView(out.buffer, cursor);
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, directory.length, true);
  end.setUint16(10, directory.length, true);
  end.setUint32(12, directorySize, true);
  end.setUint32(16, offset, true);
  return out;
}
