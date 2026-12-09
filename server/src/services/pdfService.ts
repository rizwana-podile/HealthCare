import PDFDocument from 'pdfkit';
import { Response } from 'express';

export function streamPdfDocument(
  res: Response,
  filename: string,
  title: string,
  renderBody: (doc: PDFKit.PDFDocument) => void,
) {
  const doc = new PDFDocument({ margin: 48, size: 'A4' });
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  doc.pipe(res);

  // Header
  doc.rect(0, 0, doc.page.width, 76).fill('#0e8fe9');
  doc
    .fillColor('#ffffff')
    .fontSize(18)
    .text('CarePulse Medical Center', 48, 22)
    .fontSize(10)
    .text(title, 48, 46);

  doc.fillColor('#1e293b').moveDown(3);
  doc.y = 96;

  renderBody(doc);

  doc
    .fontSize(8)
    .fillColor('#64748b')
    .text(
      `Generated on ${new Date().toISOString()} — Confidential Healthcare Document (Synthetic Demo Data)`,
      48,
      doc.page.height - 45,
      { align: 'center', width: doc.page.width - 96 },
    );

  doc.end();
}
