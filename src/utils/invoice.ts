import type { Order, SiteSettings } from '../types/cms';
import { formatBDT } from './commerce';

/**
 * Escapes all HTML special characters to guarantee zero HTML/XSS injection
 * when generating standalone printable or downloadable invoices.
 */
export function escapeInvoiceHtml(raw: string | number | undefined | null): string {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Builds a clean, self-contained HTML invoice document for CHAIR ANGAN orders.
 * Works reliably across desktop printers, mobile browsers, and sandboxed preview iframes.
 */
export function generatePrintableInvoiceHtml(order: Order, settings: SiteSettings): string {
  const safeOrderId = escapeInvoiceHtml(order.id);
  const safeBrand = escapeInvoiceHtml(settings.brandName || 'CHAIR ANGAN');
  const safeAddress = escapeInvoiceHtml(settings.address || 'North Jatrabari, Dhaka, Bangladesh, 1204');
  const safePhone = escapeInvoiceHtml(settings.phone || '+880 1910-048182');
  const safeEmail = escapeInvoiceHtml(settings.email || 'hello@chairangan.com');
  const safeDomain = escapeInvoiceHtml(settings.footerDomain || 'chairangan.com');

  const safeCustomerName = escapeInvoiceHtml(order.customerName);
  const safeCustomerPhone = escapeInvoiceHtml(order.phone);
  const fullCustomerAddress = [
    order.address,
    order.upazila,
    order.district,
    order.division && order.division !== order.district ? order.division : '',
  ]
    .filter(Boolean)
    .join(', ');
  const safeCustomerAddress = escapeInvoiceHtml(fullCustomerAddress);
  const safeNote = order.note ? escapeInvoiceHtml(order.note) : '';
  const safeStatus = escapeInvoiceHtml(order.status);
  const safeDate = escapeInvoiceHtml(
    new Date(order.createdAt).toLocaleString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })
  );

  const itemRowsHtml = order.items
    .map((item, idx) => {
      const safeItemName = escapeInvoiceHtml(item.name);
      const safeSku = escapeInvoiceHtml(item.sku);
      const safeVariant = item.variantName ? escapeInvoiceHtml(item.variantName) : '';
      const safeQty = escapeInvoiceHtml(item.quantity);
      const safeUnit = escapeInvoiceHtml(formatBDT(item.unitPriceBdt));
      const safeLine = escapeInvoiceHtml(formatBDT(item.lineTotalBdt));
      return `
        <tr>
          <td class="col-num">${idx + 1}</td>
          <td class="col-item">
            <div class="item-name">${safeItemName}</div>
            <div class="item-meta">SKU: ${safeSku}${safeVariant ? ` &middot; ${safeVariant}` : ''}</div>
          </td>
          <td class="col-qty">${safeQty}</td>
          <td class="col-money">${safeUnit}</td>
          <td class="col-money col-bold">${safeLine}</td>
        </tr>`;
    })
    .join('');

  const discountRowHtml =
    order.discountBdt > 0
      ? `
      <tr class="discount-row">
        <td>Promo Discount${order.couponCode ? ` (${escapeInvoiceHtml(order.couponCode)})` : ''}</td>
        <td class="col-money">-${escapeInvoiceHtml(formatBDT(order.discountBdt))}</td>
      </tr>`
      : '';

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Invoice ${safeOrderId} — ${safeBrand}</title>
  <style>
    @page {
      size: A4;
      margin: 14mm;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 24px;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "Hind Siliguri", Roboto, sans-serif;
      color: #111111;
      background: #FFFFFF;
      line-height: 1.5;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .sheet {
      max-width: 780px;
      margin: 0 auto;
      border: 1px solid #E5E7EB;
      border-top: 4px solid #E05A2B;
      border-radius: 10px;
      padding: 28px 32px;
      background: #FFFFFF;
    }
    .header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 20px;
      padding-bottom: 20px;
      border-bottom: 1px solid #E5E7EB;
    }
    .brand-wrap {
      display: flex;
      align-items: flex-start;
      gap: 12px;
    }
    .brand-mark {
      width: 40px;
      height: 40px;
      border-radius: 8px;
      background: #111111;
      color: #FFFFFF;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }
    .brand-name {
      margin: 0;
      font-size: 18px;
      font-weight: 700;
      letter-spacing: 0.14em;
    }
    .brand-meta {
      margin: 3px 0 0;
      font-size: 12px;
      color: #555B66;
    }
    .invoice-meta {
      text-align: right;
    }
    .invoice-label {
      font-size: 11px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.14em;
      color: #E05A2B;
      margin: 0;
    }
    .invoice-id {
      font-size: 18px;
      font-weight: 700;
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      margin: 2px 0;
    }
    .invoice-date {
      font-size: 12px;
      color: #555B66;
      margin: 0;
    }
    .badge {
      display: inline-block;
      margin-top: 6px;
      padding: 3px 9px;
      border-radius: 999px;
      font-size: 11px;
      font-weight: 600;
      background: #FFF3EE;
      color: #C84B20;
      border: 1px solid #F7C9B6;
    }
    .grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 20px;
      padding: 20px 0;
      border-bottom: 1px solid #E5E7EB;
    }
    .section-title {
      font-size: 11px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.1em;
      color: #555B66;
      margin: 0 0 6px;
    }
    .info-line {
      margin: 2px 0;
      font-size: 13px;
    }
    .info-bold {
      font-weight: 600;
      color: #111111;
    }
    .info-muted {
      color: #555B66;
    }
    .mono {
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    }
    table.items {
      width: 100%;
      border-collapse: collapse;
      margin-top: 18px;
      font-size: 13px;
    }
    table.items th {
      text-align: left;
      font-size: 11px;
      text-transform: uppercase;
      letter-spacing: 0.08em;
      color: #555B66;
      padding: 10px 8px;
      border-bottom: 2px solid #E5E7EB;
      background: #F8F9FA;
    }
    table.items td {
      padding: 12px 8px;
      border-bottom: 1px solid #E5E7EB;
      vertical-align: top;
    }
    .col-num { width: 32px; color: #555B66; }
    .col-qty { width: 56px; text-align: right; font-variant-numeric: tabular-nums; }
    .col-money { width: 110px; text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
    .col-bold { font-weight: 600; }
    .item-name { font-weight: 600; color: #111111; }
    .item-meta { font-size: 11px; color: #555B66; margin-top: 2px; }
    .totals-wrap {
      display: flex;
      justify-content: flex-end;
      margin-top: 18px;
    }
    table.totals {
      width: 300px;
      border-collapse: collapse;
      font-size: 13px;
    }
    table.totals td {
      padding: 6px 4px;
    }
    .discount-row td { color: #047857; font-weight: 500; }
    .free-text { color: #047857; font-weight: 600; }
    .grand-total td {
      padding-top: 10px;
      border-top: 2px solid #111111;
      font-size: 15px;
      font-weight: 700;
      color: #111111;
    }
    .cod-box {
      margin-top: 22px;
      padding: 12px 16px;
      border-radius: 8px;
      background: #F8F9FA;
      border: 1px solid #E5E7EB;
      font-size: 12px;
      color: #555B66;
    }
    .cod-box strong { color: #111111; }
    .footer {
      margin-top: 24px;
      padding-top: 14px;
      border-top: 1px solid #E5E7EB;
      display: flex;
      justify-content: space-between;
      font-size: 11px;
      color: #555B66;
    }
    @media print {
      body { padding: 0; }
      .sheet { border: none; border-top: 4px solid #E05A2B; border-radius: 0; padding: 12px 0; max-width: 100%; }
    }
    @media (max-width: 560px) {
      body { padding: 12px; }
      .sheet { padding: 18px; }
      .header, .grid { flex-direction: column; grid-template-columns: 1fr; }
      .invoice-meta { text-align: left; }
    }
  </style>
</head>
<body>
  <div class="sheet">
    <header class="header">
      <div class="brand-wrap">
        <div class="brand-mark" aria-hidden="true">
          <svg viewBox="0 0 64 64" width="24" height="24" fill="none">
            <path d="M29 14H24.5C18.5 14 15 18.2 15 24.4C15 30.8 18.8 34.8 25.5 34.8H44.5C46 34.8 47 33.8 47 32.3C47 30.9 46 29.8 44.5 29.8H26.4C22.4 29.8 20.5 27.6 20.5 24.4C20.5 21 22.4 19 26 19H29V14Z" fill="currentColor" />
            <path d="M23.5 36.8L17.5 52H22.8L28.5 36.8H23.5Z" fill="currentColor" />
            <path d="M39.5 36.8L45.5 52H50.8L44.8 36.8H39.5Z" fill="currentColor" />
          </svg>
        </div>
        <div>
          <h1 class="brand-name">${safeBrand}</h1>
          <p class="brand-meta">${safeAddress}</p>
          <p class="brand-meta">${safePhone} &middot; ${safeEmail}</p>
        </div>
      </div>
      <div class="invoice-meta">
        <p class="invoice-label">Cash on Delivery Invoice</p>
        <p class="invoice-id">#${safeOrderId}</p>
        <p class="invoice-date">${safeDate}</p>
        <span class="badge">Status: ${safeStatus}</span>
      </div>
    </header>

    <section class="grid">
      <div>
        <p class="section-title">Bill &amp; Ship To</p>
        <p class="info-line info-bold">${safeCustomerName}</p>
        <p class="info-line mono">${safeCustomerPhone}</p>
        <p class="info-line info-muted">${safeCustomerAddress}</p>
        ${safeNote ? `<p class="info-line info-muted"><strong>Note:</strong> ${safeNote}</p>` : ''}
      </div>
      <div style="text-align: right;">
        <p class="section-title">Payment &amp; Delivery Terms</p>
        <p class="info-line info-bold">Cash on Delivery (Inspect &amp; Pay)</p>
        <p class="info-line free-text">Free Nationwide Home Delivery (৳0)</p>
        <p class="info-line info-muted">পণ্য হাতে পেয়ে যাচাই করে পেমেন্ট করুন</p>
      </div>
    </section>

    <table class="items">
      <thead>
        <tr>
          <th>#</th>
          <th>Product Description</th>
          <th style="text-align: right;">Qty</th>
          <th style="text-align: right;">Unit</th>
          <th style="text-align: right;">Total</th>
        </tr>
      </thead>
      <tbody>
        ${itemRowsHtml}
      </tbody>
    </table>

    <div class="totals-wrap">
      <table class="totals">
        <tbody>
          <tr>
            <td>Subtotal</td>
            <td class="col-money">${escapeInvoiceHtml(formatBDT(order.subtotalBdt))}</td>
          </tr>
          ${discountRowHtml}
          <tr>
            <td>Home Delivery (64 Districts)</td>
            <td class="col-money free-text">৳0 (Free)</td>
          </tr>
          <tr class="grand-total">
            <td>Total COD Payable</td>
            <td class="col-money">${escapeInvoiceHtml(formatBDT(order.totalBdt))}</td>
          </tr>
        </tbody>
      </table>
    </div>

    <div class="cod-box">
      <strong>Thank you for choosing ${safeBrand}!</strong> Please inspect your furniture upon delivery before completing Cash on Delivery payment. Keep this Invoice ID (<strong>${safeOrderId}</strong>) for warranty &amp; after-sales service.
    </div>

    <footer class="footer">
      <span>${safeBrand} &middot; ${safeAddress}</span>
      <span>${safeDomain}</span>
    </footer>
  </div>
</body>
</html>`;
}

/**
 * Prints a standalone HTML invoice via a dedicated hidden iframe (works cleanly
 * inside sandboxed preview iframes and mobile browsers without calling window.open).
 */
export function printOrderInvoice(order: Order, settings: SiteSettings): boolean {
  if (typeof document === 'undefined') return false;
  const html = generatePrintableInvoiceHtml(order, settings);

  const iframe = document.createElement('iframe');
  iframe.setAttribute('title', `Invoice ${order.id}`);
  iframe.setAttribute('aria-hidden', 'true');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  iframe.style.visibility = 'hidden';

  const cleanup = () => {
    window.setTimeout(() => {
      if (iframe.parentNode) {
        iframe.parentNode.removeChild(iframe);
      }
    }, 1000);
  };

  iframe.onload = () => {
    try {
      const win = iframe.contentWindow;
      if (!win) {
        cleanup();
        return;
      }
      win.onafterprint = cleanup;
      win.focus();
      win.print();
      window.setTimeout(cleanup, 60_000);
    } catch {
      // Fallback to top-level print if iframe print is restricted
      try {
        window.print();
      } catch {
        // ignore
      }
      cleanup();
    }
  };

  iframe.srcdoc = html;
  document.body.appendChild(iframe);
  return true;
}

/**
 * Downloads the standalone printable HTML receipt directly so saving/printing
 * never fails silently even in restricted embedded webviews.
 */
export function downloadOrderInvoice(order: Order, settings: SiteSettings): void {
  if (typeof document === 'undefined') return;
  const html = generatePrintableInvoiceHtml(order, settings);
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const safeFileId = order.id.replace(/[^a-zA-Z0-9_-]/g, '');
  a.href = url;
  a.download = `CHAIR-ANGAN-Invoice-${safeFileId}.html`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
