import { CsvTargetField, Vehicle } from '../types/vehicle';

export interface ParsedCsv {
  headers: string[];
  rows: string[][];
}

/**
 * RFC-4180 compatible CSV parser supporting UTF-8 BOM, quoted fields,
 * escaped quotes (""), and CRLF/LF line endings.
 */
export function parseCsvText(rawText: string, hasHeaderRow = true): ParsedCsv {
  const text = rawText.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentVal = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    const nextChar = text[i + 1];

    if (inQuotes) {
      if (char === '"' && nextChar === '"') {
        currentVal += '"';
        i++;
      } else if (char === '"') {
        inQuotes = false;
      } else {
        currentVal += char;
      }
    } else {
      if (char === '"') {
        inQuotes = true;
      } else if (char === ',') {
        currentRow.push(currentVal.trim());
        currentVal = '';
      } else if (char === '\r' && nextChar === '\n') {
        currentRow.push(currentVal.trim());
        if (currentRow.some((cell) => cell !== '')) {
          rows.push(currentRow);
        }
        currentRow = [];
        currentVal = '';
        i++;
      } else if (char === '\n' || char === '\r') {
        currentRow.push(currentVal.trim());
        if (currentRow.some((cell) => cell !== '')) {
          rows.push(currentRow);
        }
        currentRow = [];
        currentVal = '';
      } else {
        currentVal += char;
      }
    }
  }

  if (currentVal.length > 0 || currentRow.length > 0) {
    currentRow.push(currentVal.trim());
    if (currentRow.some((cell) => cell !== '')) {
      rows.push(currentRow);
    }
  }

  if (rows.length === 0) {
    return { headers: [], rows: [] };
  }

  const maxCols = Math.max(...rows.map((r) => r.length));

  if (!hasHeaderRow) {
    const defaultHeaders = ['車庫', '廠牌', '車輛', '備註'];
    const headers = Array.from({ length: maxCols }, (_, idx) => defaultHeaders[idx] ?? `欄位_${idx + 1}`);
    const dataRows = rows.map((row) => {
      const padded = [...row];
      while (padded.length < headers.length) padded.push('');
      return padded.slice(0, headers.length);
    });
    return { headers, rows: dataRows };
  }

  const headers = Array.from({ length: maxCols }, (_, idx) => rows[0][idx] || `欄位_${idx + 1}`);
  const dataRows = rows.slice(1).map((row) => {
    const padded = [...row];
    while (padded.length < headers.length) {
      padded.push('');
    }
    return padded.slice(0, headers.length);
  });

  return { headers, rows: dataRows };
}

const HEADER_MATCHERS: Array<{ field: CsvTargetField; keywords: string[] }> = [
  {
    field: 'garage',
    keywords: ['車庫', '停放車庫', '位置', '地點', 'garage', 'location', 'storage', 'property'],
  },
  {
    field: 'manufacturer',
    keywords: ['廠牌', '品牌', '製造商', 'manufacturer', 'make', 'brand'],
  },
  {
    field: 'name',
    keywords: ['車輛', '車名', '車輛名稱', '載具名稱', '名稱', 'name', 'vehicle', 'model', 'car'],
  },
  {
    field: 'notes',
    keywords: ['備註', '說明', '筆記', 'notes', 'note', 'comment', 'description', 'remark'],
  },
];

export function autoDetectCsvMapping(headers: string[]): Record<number, CsvTargetField> {
  const mapping: Record<number, CsvTargetField> = {};
  const usedFields = new Set<CsvTargetField>();

  headers.forEach((header, idx) => {
    const normalized = header.toLowerCase().trim();
    let matched: CsvTargetField = 'ignore';

    // Exact match first, then substring match
    for (const rule of HEADER_MATCHERS) {
      if (usedFields.has(rule.field)) continue;
      if (rule.keywords.some((kw) => normalized === kw.toLowerCase())) {
        matched = rule.field;
        break;
      }
    }

    if (matched === 'ignore') {
      for (const rule of HEADER_MATCHERS) {
        if (usedFields.has(rule.field)) continue;
        if (rule.keywords.some((kw) => normalized.includes(kw.toLowerCase()))) {
          matched = rule.field;
          break;
        }
      }
    }

    if (matched !== 'ignore') {
      usedFields.add(matched);
    }
    mapping[idx] = matched;
  });

  return mapping;
}

export function convertCsvRowsToVehicles(
  headers: string[],
  rows: string[][],
  mapping: Record<number, CsvTargetField>
): Vehicle[] {
  const now = new Date().toISOString();

  return rows
    .map((row, rowIndex): Vehicle | null => {
      let garage = '';
      let manufacturer = '';
      let name = '';
      let notes = '';
      const extraNotes: string[] = [];

      headers.forEach((header, colIdx) => {
        const target = mapping[colIdx];
        const rawVal = (row[colIdx] ?? '').trim();
        if (!target || target === 'ignore' || rawVal === '') return;

        switch (target) {
          case 'garage':
            garage = rawVal;
            break;
          case 'manufacturer':
            manufacturer = rawVal;
            break;
          case 'name':
            name = rawVal;
            break;
          case 'notes':
            notes = rawVal;
            break;
          case 'appendToNotes':
            extraNotes.push(`${header}: ${rawVal}`);
            break;
        }
      });

      if (!name) return null;

      const combinedNotes = [notes, ...extraNotes].filter(Boolean).join(' | ');

      return {
        id: `csv-${Date.now()}-${rowIndex}-${Math.random().toString(36).slice(2, 7)}`,
        garage: garage || '未分類車庫',
        manufacturer,
        name,
        notes: combinedNotes,
        isFavorite: false,
        updatedAt: now,
      };
    })
    .filter((v): v is Vehicle => v !== null);
}

function escapeCsvCell(val: string | null | undefined): string {
  if (val === null || val === undefined) return '';
  const str = String(val);
  if (str.includes(',') || str.includes('"') || str.includes('\n') || str.includes('\r')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportVehiclesToCsv(vehicles: Vehicle[]): string {
  const headers = ['車庫', '廠牌', '車輛', '備註'];

  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...vehicles.map((v) =>
      [v.garage, v.manufacturer, v.name, v.notes].map(escapeCsvCell).join(',')
    ),
  ];

  // Include UTF-8 BOM for seamless Excel Traditional Chinese compatibility
  return `\uFEFF${lines.join('\r\n')}`;
}

export function downloadCsvFile(filename: string, content: string): void {
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
