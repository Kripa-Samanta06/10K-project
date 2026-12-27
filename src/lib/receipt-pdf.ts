import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';

export interface ReceiptSnapshot {
  receipt_number: string;
  issued_at: string;
  centre_name: string;
  centre_address: string;
  centre_phone: string;
  gstin?: string | null;
  student_name: string;
  admission_no: string;
  payment_method: string;
  provider_payment_id?: string | null;
  reference_note?: string | null;
  amount_paise: number;
  items: Array<{ label: string; amount_paise: number }>;
}

function pdfSafeText(text: string): string {
  // Standard Helvetica supports Latin-1 / WinAnsi; replace unsupported glyphs safely (e.g., ₹ -> INR)
  return text.replace(/₹/g, 'INR ').replace(/[^\x20-\x7E\xA0-\xFF]/g, '');
}

function rupeesText(paise: number): string {
  const rs = (paise / 100).toFixed(2);
  return `INR ${rs}`;
}

export async function generateReceiptPdfBytes(snapshot: ReceiptSnapshot): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  const page = pdf.addPage([595.28, 841.89]); // A4 portrait
  const fontRegular = await pdf.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdf.embedFont(StandardFonts.HelveticaBold);

  const bottle = rgb(0.067, 0.294, 0.212); // #114B36
  const ink = rgb(0.094, 0.094, 0.086); // #181816
  const muted = rgb(0.31, 0.3, 0.28);
  const rule = rgb(0.84, 0.83, 0.8);

  let y = 790;
  page.drawRectangle({ x: 0, y: 760, width: 595.28, height: 82, color: bottle });
  page.drawText(pdfSafeText(snapshot.centre_name), {
    x: 42,
    y: 800,
    size: 18,
    font: fontBold,
    color: rgb(1, 1, 1)
  });
  page.drawText('FEE PAYMENT RECEIPT', {
    x: 42,
    y: 778,
    size: 10,
    font: fontRegular,
    color: rgb(0.92, 0.96, 0.94)
  });

  y = 725;
  page.drawText(`Receipt No: ${pdfSafeText(snapshot.receipt_number)}`, {
    x: 42,
    y,
    size: 12,
    font: fontBold,
    color: ink
  });
  page.drawText(`Issued: ${pdfSafeText(snapshot.issued_at.slice(0, 10))}`, {
    x: 400,
    y,
    size: 11,
    font: fontRegular,
    color: muted
  });

  y -= 20;
  page.drawText(pdfSafeText(snapshot.centre_address), { x: 42, y, size: 9.5, font: fontRegular, color: muted });
  y -= 14;
  page.drawText(`Phone: ${pdfSafeText(snapshot.centre_phone)}${snapshot.gstin ? ` | GSTIN: ${pdfSafeText(snapshot.gstin)}` : ''}`, {
    x: 42,
    y,
    size: 9.5,
    font: fontRegular,
    color: muted
  });

  y -= 20;
  page.drawLine({ start: { x: 42, y }, end: { x: 553, y }, thickness: 1, color: ink });

  y -= 26;
  page.drawText(`Student: ${pdfSafeText(snapshot.student_name)}`, { x: 42, y, size: 11, font: fontBold, color: ink });
  y -= 16;
  page.drawText(`Admission No: ${pdfSafeText(snapshot.admission_no)}`, { x: 42, y, size: 10, font: fontRegular, color: ink });
  y -= 16;
  page.drawText(`Method: ${pdfSafeText(snapshot.payment_method)}`, { x: 42, y, size: 10, font: fontRegular, color: ink });
  if (snapshot.provider_payment_id) {
    y -= 16;
    page.drawText(`Transaction ID: ${pdfSafeText(snapshot.provider_payment_id)}`, { x: 42, y, size: 10, font: fontRegular, color: ink });
  }
  if (snapshot.reference_note) {
    y -= 16;
    page.drawText(`Reference: ${pdfSafeText(snapshot.reference_note)}`, { x: 42, y, size: 10, font: fontRegular, color: ink });
  }

  y -= 28;
  page.drawLine({ start: { x: 42, y }, end: { x: 553, y }, thickness: 1.5, color: ink });
  y -= 18;
  page.drawText('DESCRIPTION', { x: 42, y, size: 9, font: fontBold, color: muted });
  page.drawText('AMOUNT', { x: 460, y, size: 9, font: fontBold, color: muted });
  y -= 8;
  page.drawLine({ start: { x: 42, y }, end: { x: 553, y }, thickness: 0.75, color: rule });

  for (const item of snapshot.items) {
    y -= 22;
    page.drawText(pdfSafeText(item.label), { x: 42, y, size: 10.5, font: fontRegular, color: ink });
    page.drawText(rupeesText(item.amount_paise), { x: 460, y, size: 10.5, font: fontRegular, color: ink });
    y -= 8;
    page.drawLine({ start: { x: 42, y }, end: { x: 553, y }, thickness: 0.5, color: rule });
  }

  y -= 28;
  page.drawText('TOTAL RECEIVED', { x: 320, y, size: 12, font: fontBold, color: bottle });
  page.drawText(rupeesText(snapshot.amount_paise), { x: 460, y, size: 12, font: fontBold, color: bottle });

  page.drawText(
    'This is a computer-generated receipt issued after verified payment settlement.',
    { x: 42, y: 60, size: 8.5, font: fontRegular, color: muted }
  );

  return pdf.save();
}
