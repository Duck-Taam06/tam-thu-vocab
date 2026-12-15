import mammoth from 'mammoth';
import { pinyin } from 'pinyin-pro';

const HEADER_KEYWORDS = new Set([
  'stt',
  'no',
  'hanzi',
  'chữ hán',
  'hán tự',
  'từ vựng',
  'từ mới',
  'nghĩa',
  'nghĩa tiếng việt',
  'tiếng việt',
  'meaning',
  'pinyin',
  'phiên âm',
]);

function isHeaderRow(col1, col2) {
  const a = col1.toLowerCase().trim();
  const b = col2.toLowerCase().trim();
  return HEADER_KEYWORDS.has(a) || HEADER_KEYWORDS.has(b);
}

export function generatePinyin(hanzi) {
  if (!hanzi) return '';
  try {
    return pinyin(hanzi, { toneType: 'symbol', nonZh: 'consecutive' }).trim();
  } catch {
    return '';
  }
}

function parseLine(line) {
  const cleaned = line.replace(/\u00a0/g, ' ').trim();
  if (!cleaned) return null;

  // Try tab first, then dash/en-dash/em-dash, then colon
  const separators = [/\t+/, /\s+[-–—]\s+/, /[-–—]/, /\s*[:：]\s*/];
  for (const sep of separators) {
    const idx = cleaned.search(sep);
    if (idx > 0) {
      const match = cleaned.match(sep);
      const left = cleaned.slice(0, idx).trim();
      const right = cleaned.slice(idx + match[0].length).trim();
      if (left && right && !isHeaderRow(left, right)) {
        return {
          hanzi: left,
          pinyin: generatePinyin(left),
          meaning: right,
        };
      }
    }
  }
  return null;
}

export async function parseDocxFile(file) {
  const arrayBuffer = await file.arrayBuffer();
  const { value: html } = await mammoth.convertToHtml({ arrayBuffer });

  const parser = new DOMParser();
  const doc = parser.parseFromString(html, 'text/html');
  const results = [];
  const seen = new Set();

  const pushUnique = (item) => {
    if (!item || !item.hanzi || !item.meaning) return;
    const key = `${item.hanzi}::${item.meaning}`;
    if (seen.has(key)) return;
    seen.add(key);
    results.push(item);
  };

  // 1. Parse tables first (2-column or 3-column)
  const tables = doc.querySelectorAll('table');
  tables.forEach((table) => {
    const rows = table.querySelectorAll('tr');
    rows.forEach((row) => {
      const cells = Array.from(row.querySelectorAll('td, th')).map((c) =>
        c.textContent.replace(/\s+/g, ' ').trim()
      );
      if (cells.length >= 2) {
        const col1 = cells[0];
        const col2 = cells[1];
        const col3 = cells[2] || '';
        if (!col1 || !col2 || isHeaderRow(col1, col2)) return;

        // If 3 columns and col3 is non-empty, treat col2 as pinyin if it has latin chars
        if (col3 && /[a-zA-Z]/.test(col2) && !/[\u4e00-\u9fff]/.test(col2)) {
          pushUnique({
            hanzi: col1,
            pinyin: col2 || generatePinyin(col1),
            meaning: col3,
          });
        } else {
          pushUnique({
            hanzi: col1,
            pinyin: generatePinyin(col1),
            meaning: col2,
          });
        }
      }
    });
  });

  // 2. Parse paragraphs and list items outside tables
  const blocks = doc.querySelectorAll('p, li');
  blocks.forEach((el) => {
    if (el.closest('table')) return;
    const lines = el.textContent.split(/\r?\n/);
    lines.forEach((line) => {
      const parsed = parseLine(line);
      if (parsed) pushUnique(parsed);
    });
  });

  return results;
}
