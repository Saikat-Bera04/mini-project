import * as XLSX from 'xlsx';
import { ValidationError } from '../../core/errors/AppError';

export class SpreadsheetParser {
  parseBuffer(buffer: Buffer): Array<Record<string, string>> {
    if (!buffer || buffer.byteLength === 0) {
      throw new ValidationError('Uploaded spreadsheet is empty');
    }

    const workbook = XLSX.read(buffer, { type: 'buffer' });
    const firstSheetName = workbook.SheetNames[0];
    if (!firstSheetName) {
      throw new ValidationError('Spreadsheet contains no sheets');
    }

    const sheet = workbook.Sheets[firstSheetName];
    if (!sheet) {
      throw new ValidationError('Could not read first sheet');
    }

    const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
      defval: '',
    });

    if (rawRows.length === 0) {
      throw new ValidationError('Spreadsheet has no data rows');
    }

    return rawRows.map((row) => {
      const normalized: Record<string, string> = {};
      for (const [k, v] of Object.entries(row)) {
        normalized[k.trim().toLowerCase().replace(/[\s_-]+/g, '')] = String(v ?? '').trim();
      }
      return normalized;
    });
  }
}
