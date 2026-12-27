import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import JSZip from 'jszip';

const A4_HEIGHT = 792; // Original reference PDF uses US Letter, 612 × 792 points.
const INK = rgb(0.05, 0.08, 0.12);

export function incrementBillNo(start, index) {
  const match = /^(.*?)(\d+)$/.exec(start.trim());
  if (!match) throw new Error('Starting bill number must end in digits, e.g. 2627TLS3790.');
  const number = BigInt(match[2]) + BigInt(index);
  return match[1] + number.toString().padStart(match[2].length, '0');
}

export function formatDate(date) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '')) throw new Error('Enter a valid date for every invoice.');
  const [y, m, d] = date.split('-');
  const dt = new Date(`${date}T12:00:00`);
  if (Number.isNaN(dt.getTime()) || dt.getFullYear() !== +y || dt.getMonth() !== +m - 1 || dt.getDate() !== +d) {
    throw new Error('One or more dates are invalid.');
  }
  return `${d}-${m}-${y}`;
}

function belowThousand(n) {
  const ones = ['','ONE','TWO','THREE','FOUR','FIVE','SIX','SEVEN','EIGHT','NINE','TEN','ELEVEN','TWELVE','THIRTEEN','FOURTEEN','FIFTEEN','SIXTEEN','SEVENTEEN','EIGHTEEN','NINETEEN'];
  const tens = ['','','TWENTY','THIRTY','FORTY','FIFTY','SIXTY','SEVENTY','EIGHTY','NINETY'];
  const parts = [];
  if (n >= 100) { parts.push(ones[Math.floor(n / 100)], 'HUNDRED'); n %= 100; }
  if (n >= 20) { parts.push(tens[Math.floor(n / 10)]); n %= 10; }
  if (n) parts.push(ones[n]);
  return parts.filter(Boolean).join(' ');
}

export function amountInWords(amount) {
  const cents = Math.round(Number(amount) * 100);
  if (!Number.isSafeInteger(cents) || cents < 0 || cents > 99999999999) {
    throw new Error('Amount must be between 0 and 999,999,999.99.');
  }
  let rupees = Math.floor(cents / 100);
  const paise = cents % 100;
  if (rupees === 0) return paise ? `ZERO RUPEES AND ${belowThousand(paise)} PAISE ONLY.` : 'ZERO ONLY.';
  const chunks = [
    [10000000, 'CRORE'], [100000, 'LAKH'], [1000, 'THOUSAND'], [100, 'HUNDRED']
  ];
  const parts = [];
  for (const [value, suffix] of chunks) {
    if (rupees >= value) { const chunk = Math.floor(rupees / value); parts.push(belowThousand(chunk), suffix); rupees %= value; }
  }
  if (rupees) parts.push(belowThousand(rupees));
  if (paise) parts.push('AND', belowThousand(paise), 'PAISE');
  return parts.filter(Boolean).join(' ') + ' ONLY.';
}

function text(page, font, str, x, topBaseline, size = 8, maxWidth = 200, align = 'left') {
  const s = String(str);
  let actualSize = size;
  while (actualSize > 4.1 && font.widthOfTextAtSize(s, actualSize) > maxWidth) actualSize -= 0.2;
  if (font.widthOfTextAtSize(s, actualSize) > maxWidth) throw new Error(`Text is too long for invoice template: ${s}`);
  const width = font.widthOfTextAtSize(s, actualSize);
  let dx = x;
  if (align === 'right') dx -= width;
  page.drawText(s, { x: dx, y: A4_HEIGHT - topBaseline, size: actualSize, font, color: INK });
}

function consignmentLabel(row) {
  const a = row.consignment1.trim();
  const b = row.consignment2.trim();
  return a && b ? `${a} / ${b}` : (a || b || 'MULTIPLE');
}

function validateBatch(config, rows) {
  if (!rows.length || rows.length > 200) throw new Error('Choose between 1 and 200 invoices.');
  if (!config.start.trim()) throw new Error('Enter the starting bill number.');
  const first = incrementBillNo(config.start, 0);
  formatDate(config.billDate);
  const amount = Number(config.amount);
  if (String(config.amount).trim() === '' || !Number.isFinite(amount) || amount < 0 || amount > 999999999.99) {
    throw new Error('Enter an amount between 0 and 999,999,999.99.');
  }
  for (const r of rows) {
    formatDate(r.date);
    if (/[\r\n]/.test(r.consignment1 + r.consignment2)) throw new Error('Consignment numbers must fit on a single line.');
    if (!/^[\x20-\x7e]*$/.test(r.consignment1 + r.consignment2)) throw new Error('Use English letters, numbers, and symbols in consignment numbers.');
  }
  if (first.length > 19) throw new Error('Bill number is too long for the existing PDF layout.');
  return amount;
}

export async function generateBatch(
  config,
  rows,
  signatureFile = null,
  onProgress = () => {},
  options = {}
) {
  const amount = validateBatch(config, rows);
    const invoiceType = options.invoiceType || "standard";

const templateName =
  invoiceType === "shipment"
    ? "shipment-template.pdf"
    : "invoice-template.pdf";

const response = await fetch(`/${templateName}`);
  if (!response.ok) throw new Error('Could not load the bundled invoice template.');
  const template = await response.arrayBuffer();
  let signatureBytes = null;
  let signatureFormat = null;
  if (signatureFile) {
    if (!['image/png', 'image/jpeg'].includes(signatureFile.type)) throw new Error('Upload a PNG or JPG signature image.');
    if (signatureFile.size > 5 * 1024 * 1024) throw new Error('Signature image must be smaller than 5 MB.');
    signatureFormat = signatureFile.type;
    signatureBytes = await signatureFile.arrayBuffer();
  }
  const zip = new JSZip();
  const money = amount.toFixed(2);
  const words = amountInWords(amount);
  const billDate = formatDate(config.billDate);
  for (let i = 0; i < rows.length; i++) {
    const billNo = incrementBillNo(config.start, i);
    const pdf = await PDFDocument.load(template);
    const page = pdf.getPages()[0];
    if (!page) throw new Error('PDF template has no pages.');
    const font = await pdf.embedFont(StandardFonts.HelveticaBold);
    const row = rows[i];
    if (invoiceType === "shipment") {
  const shipmentNo = row.shipmentNumber.trim();

  if (!shipmentNo) {
    throw new Error(
      `Enter shipment number for bill ${billNo}`
    );
  }
   text(
  page,
  font,
  shipmentNo,
  191.5,
  335.5,
  8,
  145
);
}
    if (signatureBytes) {
      let image;
      try {
        image = signatureFormat === 'image/png' ? await pdf.embedPng(signatureBytes) : await pdf.embedJpg(signatureBytes);
      } catch {
        throw new Error('Could not read the signature image. Use a valid PNG or JPG.');
      }

      // Original signature widget area is x=404.5..475.2, top=585.2..615.9.
      // Centre the uploaded signature image within the same area without obscuring the signatory label.
      const box = { x: 402, top: 582, width: 84, height: 37 };
      const factor = Math.min(box.width / image.width, box.height / image.height);
      const width = image.width * factor;
      const height = image.height * factor;
      page.drawImage(image, {
        x: box.x + (box.width - width) / 2,
        y: A4_HEIGHT - box.top - (box.height + height) / 2,
        width, height,
      });
    }
      const regularFont = await pdf.embedFont(
    StandardFonts.Helvetica
  );

    text(page, font, billNo, 398.8, 249.6, 8.4, 86);
    text(page, font, billDate, 398.8, 262.0, 8.4, 77);
    text(page, regularFont, consignmentLabel(row), 212.3, 397.1, 8.3, 69);

text(page, regularFont, formatDate(row.date), 212.3, 409.5, 8.4, 69);
    text(page, regularFont, money, 572.5, 372.3, 8.4, 47, 'right');

text(page, regularFont, money, 416.3, 397.4, 8.4, 47, 'right');
    text(page, font, money, 572.5, 447.2, 8.4, 47, 'right');
    text(page, font, money, 572.5, 497.2, 8.4, 47, 'right');
    text(page, font, words, 212.3, 512.5, 8.0, 283);
    pdf.setTitle(`Tax Invoice ${billNo}`);
    const bytes = await pdf.save();
    zip.file(`${billNo}.pdf`, bytes);
    onProgress(Math.round(((i + 1) / rows.length) * 90));
  }
  const blob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE', compressionOptions: { level: 6 } }, info => onProgress(90 + Math.round(info.percent / 10)));
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = objectUrl;
  anchor.download = `TLS_Invoices_${incrementBillNo(config.start, 0)}_to_${incrementBillNo(config.start, rows.length - 1)}.zip`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(objectUrl), 60_000);
  onProgress(100);
}
