export class CsvWriter {
  static serialize(headers: string[], rows: Array<Array<string | number | boolean | null | undefined>>): string {
    const escapeCell = (val: string | number | boolean | null | undefined): string => {
      if (val === null || val === undefined) return '';
      let str = String(val);
      // Prevent CSV formula injection
      if (/^[=+\-@]/.test(str)) {
        str = `'${str}`;
      }
      if (/[",\n\r]/.test(str)) {
        return `"${str.replace(/"/g, '""')}"`;
      }
      return str;
    };

    const lines = [headers.map(escapeCell).join(',')];
    for (const row of rows) {
      lines.push(row.map(escapeCell).join(','));
    }
    return lines.join('\r\n');
  }
}
