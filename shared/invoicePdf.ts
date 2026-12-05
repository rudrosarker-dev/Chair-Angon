/**
 * Server-side invoice PDF generator (pure TypeScript, zero dependencies).
 *
 * Produces a valid single/multi-page A4 PDF using the standard Helvetica
 * family so it works identically on Cloudflare Pages Functions and on the
 * Express server (Hostinger). A real PDF file download is what makes the
 * invoice save correctly in iPhone Safari and the Messenger/Facebook
 * in-app browser, where blob: HTML downloads are blocked.
 *
 * Helvetica is Latin-only: non-Latin characters (e.g. Bangla names) are
 * stripped safely instead of corrupting the document. If a field becomes
 * empty after stripping, a neutral placeholder is shown.
 */
import type { Order, SiteSettings } from '../src/types/cms';

const PAGE_W = 595.28; // A4 pt
const PAGE_H = 841.89;

type RGB = [number, number, number];
const INK: RGB = [0.067, 0.067, 0.067];
const MUTED: RGB = [0.333, 0.357, 0.4];
const ORANGE: RGB = [0.878, 0.353, 0.169];
const ORANGE_DARK: RGB = [0.784, 0.294, 0.125];
const LINE: RGB = [0.898, 0.91, 0.922];
const GREEN: RGB = [0.07, 0.5, 0.35];
const WHITE: RGB = [1, 1, 1];

/** Keep only printable Latin-1-ish characters Helvetica can render. */
export function toPdfSafeText(raw: unknown, fallback = ''): string {
  const text = String(raw ?? '')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return text || fallback;
}

function esc(text: string): string {
  return text.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
}

function money(amount: number): string {
  const safe = Math.max(0, Math.round(Number.isFinite(amount) ? amount : 0));
  return `BDT ${safe.toLocaleString('en-IN')}`;
}

/** Rough Helvetica width estimate (avg glyph ~0.52em) for truncation. */
function fit(text: string, size: number, maxWidth: number): string {
  const maxChars = Math.max(4, Math.floor(maxWidth / (size * 0.52)));
  if (text.length <= maxChars) return text;
  return `${text.slice(0, maxChars - 1).trimEnd()}...`;
}

class PdfPage {
  ops: string[] = [];

  private color(c: RGB, stroke = false) {
    this.ops.push(`${c[0]} ${c[1]} ${c[2]} ${stroke ? 'RG' : 'rg'}`);
  }

  rect(x: number, y: number, w: number, h: number, fill: RGB, stroke?: RGB) {
    this.color(fill);
    if (stroke) this.color(stroke, true);
    this.ops.push(`${x} ${y} ${w} ${h} re ${stroke ? 'B' : 'f'}`);
  }

  line(x1: number, y1: number, x2: number, y2: number, c: RGB, width = 0.7) {
    this.color(c, true);
    this.ops.push(`${width} w ${x1} ${y1} m ${x2} ${y2} l S`);
  }

  text(
    value: string,
    x: number,
    y: number,
    size: number,
    opts: { bold?: boolean; mono?: boolean; color?: RGB; align?: 'left' | 'right' | 'center' } = {}
  ) {
    const safe = esc(value);
    const font = opts.mono ? 'F3' : opts.bold ? 'F2' : 'F1';
    const width = value.length * size * (opts.mono ? 0.6 : 0.52);
    const tx = opts.align === 'right' ? x - width : opts.align === 'center' ? x - width / 2 : x;
    this.color(opts.color || INK);
    this.ops.push(`BT /${font} ${size} Tf ${tx.toFixed(1)} ${y.toFixed(1)} Td (${safe}) Tj ET`);
  }

  watermark() {
    // Very light diagonal brand watermark, behind everything else visually
    // because it is drawn first on the page.
    const angle = (32 * Math.PI) / 180;
    const cos = Math.cos(angle).toFixed(4);
    const sin = Math.sin(angle).toFixed(4);
    this.ops.push('q');
    this.ops.push('/GS1 gs');
    this.color(ORANGE);
    this.ops.push(
      `BT /F2 54 Tf ${cos} ${sin} ${(-sin).toFixed(4)} ${cos} ${PAGE_W / 2 - 215} ${
        PAGE_H / 2 - 120
      } Tm (CHAIR ANGAN) Tj ET`
    );
    this.ops.push('Q');
  }
}

export function generateInvoicePdf(order: Order, settings: SiteSettings): Uint8Array {
  const brand = toPdfSafeText(settings.brandName, 'CHAIR ANGAN').toUpperCase();
  const address = toPdfSafeText(settings.address, 'North Jatrabari, Dhaka, Bangladesh, 1204');
  const phone = toPdfSafeText(settings.phone, '+880 1910-048182');
  const email = toPdfSafeText(settings.email, 'hello@chairangan.com');
  const domain = toPdfSafeText(settings.footerDomain, 'chairangan.com');
  const orderId = toPdfSafeText(order.id, 'ORDER');
  const status = toPdfSafeText(order.status, 'Pending');
  const date = new Date(order.createdAt);
  const dateText = Number.isNaN(date.getTime())
    ? ''
    : date.toLocaleString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        timeZone: 'Asia/Dhaka',
      });

  const customerName = toPdfSafeText(order.customerName, 'Customer');
  const customerAddress = toPdfSafeText(
    [order.address, order.upazila, order.district, order.division !== order.district ? order.division : '']
      .filter(Boolean)
      .join(', '),
    '-'
  );

  const pages: PdfPage[] = [];
  let page = new PdfPage();
  pages.push(page);

  const left = 66;
  const right = PAGE_W - 66;
  let y = PAGE_H - 82;

  // Sheet border + orange top bar
  page.rect(36, 36, PAGE_W - 72, PAGE_H - 72, WHITE, LINE);
  page.rect(36, PAGE_H - 42, PAGE_W - 72, 6, ORANGE);
  page.watermark();

  // Header: logo mark + brand
  page.rect(left, y - 16, 44, 44, INK);
  page.text(brand.charAt(0) || 'C', left + 22, y - 2, 20, { bold: true, color: WHITE, align: 'center' });
  page.text(brand.split('').join(' '), left + 58, y + 10, 15, { bold: true });
  page.text(fit(address, 11, 260), left + 58, y - 8, 11, { color: MUTED });
  page.text(fit(`${phone}  |  ${email}`, 11, 260), left + 58, y - 23, 11, { color: MUTED });
  page.text(domain, left + 58, y - 38, 11, { color: MUTED });

  // Header right: invoice meta
  page.text('CASH ON DELIVERY INVOICE', right, y + 12, 10, { bold: true, color: ORANGE, align: 'right' });
  page.text(`#${orderId}`, right, y - 10, 17, { bold: true, mono: true, align: 'right' });
  if (dateText) page.text(dateText, right, y - 27, 11, { color: MUTED, align: 'right' });
  const badgeW = Math.max(56, status.length * 6.4 + 18);
  page.rect(right - badgeW, y - 52, badgeW, 19, [1, 0.953, 0.933], [0.969, 0.788, 0.71]);
  page.text(status, right - badgeW / 2, y - 46, 10, { bold: true, color: ORANGE_DARK, align: 'center' });

  y -= 72;
  page.line(left, y, right, y, LINE);

  // Billed to / payment
  y -= 28;
  const col2 = PAGE_W / 2 + 10;
  page.text('BILLED TO', left, y, 10, { bold: true, color: MUTED });
  page.text('PAYMENT & DELIVERY', col2, y, 10, { bold: true, color: MUTED });
  page.text(fit(customerName, 12, 210), left, y - 20, 12, { bold: true });
  page.text(toPdfSafeText(order.phone, '-'), left, y - 37, 12, { color: MUTED });
  page.text(fit(customerAddress, 11, 215), left, y - 54, 11, { color: MUTED });
  page.text('Cash on Delivery (Inspect & Pay)', col2, y - 20, 12, { bold: true });
  page.text(order.deliveryFeeBdt > 0 ? `Delivery fee ${money(order.deliveryFeeBdt)}` : 'Free Home Delivery', col2, y - 37, 12, { color: MUTED });
  page.text('Pay only after inspecting your product', col2, y - 54, 11, { color: MUTED });

  y -= 82;
  page.line(left, y, right, y, LINE);

  // Items table
  y -= 30;
  page.text('#', left + 8, y, 10, { bold: true, color: MUTED });
  page.text('ITEM', left + 40, y, 10, { bold: true, color: MUTED });
  page.text('QTY', right - 160, y, 10, { bold: true, color: MUTED, align: 'right' });
  page.text('UNIT PRICE', right - 80, y, 10, { bold: true, color: MUTED, align: 'right' });
  page.text('AMOUNT', right, y, 10, { bold: true, color: MUTED, align: 'right' });
  page.line(left, y - 9, right, y - 9, INK, 1.6);
  y -= 36;

  const items = Array.isArray(order.items) ? order.items : [];
  items.forEach((item, idx) => {
    if (y < 190) {
      page = new PdfPage();
      pages.push(page);
      page.rect(36, 36, PAGE_W - 72, PAGE_H - 72, WHITE, LINE);
      page.rect(36, PAGE_H - 42, PAGE_W - 72, 6, ORANGE);
      page.watermark();
      y = PAGE_H - 100;
      page.text(`Invoice #${orderId} (continued)`, left, y + 24, 11, { bold: true, color: MUTED });
    }
    page.text(String(idx + 1), left + 8, y, 12);
    page.text(fit(toPdfSafeText(item.name, 'Item'), 12.5, 215), left + 40, y, 12.5, { bold: true });
    const meta = [toPdfSafeText(item.sku), toPdfSafeText(item.variantName)].filter(Boolean).join('  |  ');
    if (meta) page.text(fit(meta, 11, 215), left + 40, y - 16, 11, { color: MUTED });
    page.text(String(item.quantity), right - 160, y, 12, { align: 'right' });
    page.text(money(item.unitPriceBdt), right - 80, y, 12, { align: 'right' });
    page.text(money(item.lineTotalBdt), right, y, 12, { bold: true, align: 'right' });
    page.line(left, y - 32, right, y - 32, [0.933, 0.941, 0.953]);
    y -= 52;
  });

  // Totals
  y -= 10;
  const totX = right - 270;
  const rows: Array<[string, string, RGB, boolean]> = [
    ['Subtotal', money(order.subtotalBdt), INK, false],
  ];
  if (order.discountBdt > 0) {
    rows.push([
      `Promo Discount${order.couponCode ? ` (${toPdfSafeText(order.couponCode)})` : ''}`,
      `-${money(order.discountBdt)}`,
      GREEN,
      false,
    ]);
  }
  rows.push([
    'Delivery Fee',
    order.deliveryFeeBdt > 0 ? money(order.deliveryFeeBdt) : 'FREE',
    order.deliveryFeeBdt > 0 ? INK : GREEN,
    order.deliveryFeeBdt <= 0,
  ]);
  for (const [label, value, color, bold] of rows) {
    page.text(label, totX, y, 12, { color: MUTED });
    page.text(value, right, y, 12, { bold, color, align: 'right' });
    y -= 22;
  }
  page.line(totX, y + 8, right, y + 8, INK, 1.6);
  page.text('Total Payable (COD)', totX, y - 16, 15, { bold: true });
  page.text(money(order.totalBdt), right, y - 16, 15, { bold: true, align: 'right' });

  // Footer on last page
  const fy = 114;
  page.line(left, fy + 34, right, fy + 34, LINE);
  page.text(`Thank you for shopping with ${brand}.`, left, fy + 12, 11.5, { bold: true });
  page.text(`Questions? Call ${phone} or message us on WhatsApp.`, left, fy - 5, 11, { color: MUTED });
  page.text(domain, right, fy + 12, 11, { color: MUTED, align: 'right' });
  page.text(`Invoice #${orderId}`, right, fy - 5, 11, { color: MUTED, align: 'right' });

  return assemblePdf(pages);
}

function assemblePdf(pages: PdfPage[]): Uint8Array {
  const objects: string[] = [];
  // 1 catalog, 2 pages, 3-5 fonts, 6 extgstate, then page/content pairs
  const pageIds = pages.map((_, i) => 7 + i * 2);
  objects[1] = '<< /Type /Catalog /Pages 2 0 R >>';
  objects[2] = `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pages.length} >>`;
  objects[3] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>';
  objects[4] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>';
  objects[5] = '<< /Type /Font /Subtype /Type1 /BaseFont /Courier-Bold /Encoding /WinAnsiEncoding >>';
  objects[6] = '<< /Type /ExtGState /ca 0.07 /CA 0.07 >>';
  pages.forEach((page, i) => {
    const content = page.ops.join('\n');
    objects[pageIds[i]] =
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_W} ${PAGE_H}] ` +
      `/Resources << /Font << /F1 3 0 R /F2 4 0 R /F3 5 0 R >> /ExtGState << /GS1 6 0 R >> >> ` +
      `/Contents ${pageIds[i] + 1} 0 R >>`;
    objects[pageIds[i] + 1] = `<< /Length ${content.length} >>\nstream\n${content}\nendstream`;
  });

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (let i = 1; i < objects.length; i++) {
    offsets[i] = pdf.length;
    pdf += `${i} 0 obj\n${objects[i]}\nendobj\n`;
  }
  const xrefAt = pdf.length;
  pdf += `xref\n0 ${objects.length}\n0000000000 65535 f \n`;
  for (let i = 1; i < objects.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length} /Root 1 0 R >>\nstartxref\n${xrefAt}\n%%EOF\n`;
  return new TextEncoder().encode(pdf);
}
