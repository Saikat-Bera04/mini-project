import PDFDocument from 'pdfkit';

export interface MarksheetCourseRow {
  code: string;
  name: string;
  credits: number;
  semester: number;
  totalPercent: number;
  letter: string;
  gradePoint: number;
}

export interface MarksheetInput {
  studentName: string;
  rollNumber: string;
  departmentName: string;
  sectionName: string;
  courses: MarksheetCourseRow[];
  cgpa: number;
  earnedCredits: number;
  generatedAt: Date;
}

export interface ReceiptInput {
  receiptNumber: string;
  studentName: string;
  rollNumber: string;
  feeName: string;
  category: string;
  amountPaise: number;
  paidAt: Date;
  razorpayPaymentId: string;
  razorpayOrderId: string;
  /** Set for payments recorded at the office: e.g. "Cash", with optional reference */
  offline?: { method: string; reference: string | null } | null;
}

export interface ReportPdfInput {
  title: string;
  subtitle: string;
  headers: string[];
  rows: Array<Array<string | number>>;
  generatedAt: Date;
}

export class PdfService {
  private escapeText(value: string): string {
    // Strip control characters except newline/tab
    return Array.from(value)
      .filter((ch) => {
        const code = ch.charCodeAt(0);
        return code === 9 || code === 10 || (code >= 32 && code !== 127);
      })
      .join('');
  }

  private renderToBuffer(build: (doc: PDFKit.PDFDocument) => void): Promise<Buffer> {
    return new Promise((resolve, reject) => {
      const doc = new PDFDocument({ margin: 48, size: 'A4' });
      const chunks: Buffer[] = [];
      doc.on('data', (chunk: Buffer) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);
      build(doc);
      doc.end();
    });
  }

  async renderMarksheet(input: MarksheetInput): Promise<Buffer> {
    return this.renderToBuffer((doc) => {
      doc.fontSize(20).text('CAMPUS PORTAL — ACADEMIC MARKSHEET', { align: 'center' });
      doc.moveDown(0.5);
      doc.fontSize(10).fillColor('#444444').text(`Generated: ${input.generatedAt.toISOString()}`, {
        align: 'center',
      });
      doc.fillColor('#000000').moveDown(1.2);

      doc.fontSize(12).text(`Student: ${this.escapeText(input.studentName)}`);
      doc.text(`Student ID: ${this.escapeText(input.rollNumber)}`);
      doc.text(`Department: ${this.escapeText(input.departmentName)}  |  Section: ${this.escapeText(input.sectionName)}`);
      doc.moveDown(1);

      doc.fontSize(11).text('Course Results', { underline: true });
      doc.moveDown(0.5);

      for (const c of input.courses) {
        doc
          .fontSize(10)
          .text(
            `${this.escapeText(c.code)} — ${this.escapeText(c.name)} (Sem ${c.semester}, ${c.credits} cr) : ${c.totalPercent.toFixed(1)}% | Grade ${c.letter} (${c.gradePoint})`,
          );
      }

      doc.moveDown(1.2);
      doc.fontSize(12).text(`Cumulative GPA (CGPA): ${input.cgpa.toFixed(2)}`);
      doc.text(`Earned Credits: ${input.earnedCredits}`);
    });
  }

  async renderReceipt(input: ReceiptInput): Promise<Buffer> {
    return this.renderToBuffer((doc) => {
      doc.fontSize(20).text('CAMPUS PORTAL — PAYMENT RECEIPT', { align: 'center' });
      doc.moveDown(1.2);

      const amountInr = (input.amountPaise / 100).toFixed(2);
      doc.fontSize(12).text(`Receipt Number: ${this.escapeText(input.receiptNumber)}`);
      doc.text(`Date Paid: ${input.paidAt.toISOString()}`);
      doc.moveDown(0.6);
      doc.text(`Student Name: ${this.escapeText(input.studentName)}`);
      doc.text(`Student ID: ${this.escapeText(input.rollNumber)}`);
      doc.moveDown(0.6);
      doc.text(`Fee Description: ${this.escapeText(input.feeName)} (${this.escapeText(input.category)})`);
      doc.text(`Amount Paid: INR ${amountInr}`);
      doc.moveDown(0.6);
      if (input.offline) {
        doc.fontSize(10).fillColor('#444444').text(`Paid at office: ${this.escapeText(input.offline.method)}`);
        if (input.offline.reference) doc.text(`Reference: ${this.escapeText(input.offline.reference)}`);
      } else {
        doc.fontSize(10).fillColor('#444444').text(`Razorpay Order ID: ${this.escapeText(input.razorpayOrderId)}`);
        doc.text(`Razorpay Payment ID: ${this.escapeText(input.razorpayPaymentId)}`);
      }
      doc.fillColor('#000000');
    });
  }

  async renderReport(input: ReportPdfInput): Promise<Buffer> {
    return this.renderToBuffer((doc) => {
      doc.fontSize(18).text(this.escapeText(input.title));
      doc.fontSize(11).fillColor('#444444').text(this.escapeText(input.subtitle));
      doc.fontSize(9).text(`Generated: ${input.generatedAt.toISOString()}`);
      doc.fillColor('#000000').moveDown(1);

      doc.fontSize(10).text(input.headers.map((h) => this.escapeText(h)).join('  |  '));
      doc.moveDown(0.3);
      doc.moveTo(48, doc.y).lineTo(547, doc.y).stroke();
      doc.moveDown(0.4);

      for (const row of input.rows) {
        doc.fontSize(9).text(row.map((cell) => this.escapeText(String(cell))).join('  |  '));
      }
    });
  }

  async renderSimpleDocument(title: string, body: string): Promise<Buffer> {
    return this.renderToBuffer((doc) => {
      doc.fontSize(18).text(this.escapeText(title));
      doc.moveDown(1);
      doc.fontSize(11).text(this.escapeText(body));
    });
  }
}
