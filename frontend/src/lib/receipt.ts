import type { Invoice, Store } from '@/shared';
import { PAYMENT_METHODS } from '@/shared';

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const money = (n: number) => `₹${n.toFixed(2)}`;

const methodLabel = (m: string) => PAYMENT_METHODS.find((p) => p.value === m)?.label ?? m;

const qtyText = (qty: number, unit: string) =>
  `${Number.isInteger(qty) ? qty : qty.toFixed(3).replace(/0+$/, '').replace(/\.$/, '')} ${unit}`;

export type ReceiptWidth = 58 | 80;

/** Inner HTML for the receipt body — used for both preview and print. */
export function receiptFragment(
  inv: Invoice,
  store?: Store,
  terminalName?: string,
  width: ReceiptWidth = 80,
): string {
  const lines = inv.lines
    .map(
      (l, i) => `
      <tr>
        <td>${i + 1}</td>
        <td class="item">${esc(l.productName)}</td>
        <td class="qty">${esc(qtyText(l.quantity, l.unit))}</td>
        <td class="rate">${money(l.unitPrice)}</td>
        <td class="amt">${money(l.unitPrice * l.quantity - l.discount)}</td>
      </tr>`,
    )
    .join('');

  const payments = inv.payments
    .map((p) => `${methodLabel(p.method)} ${money(p.amount)}`)
    .join(' + ');

  const date = new Date(inv.createdAt);
  const dateStr = date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
  const timeStr = date.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });

  const addrLines = store?.address
    ? store.address
        .split(',')
        .map((p) => esc(p.trim()))
        .join('<br>')
    : '';

  return `
  <div class="center">
    <div class="logo">QL</div>
    <div class="brand">QBITS LABS</div>
    <b>DRY FRUITS &amp; CHOCOLATES</b>
    <div class="line"></div>
    ${store ? `<b>${esc(store.name)}</b><br><span class="small">${addrLines}</span>` : ''}
    ${store?.phone ? `<div class="small">Phone: ${esc(store.phone)}</div>` : ''}
    ${store?.gstin ? `<div class="small">GSTIN: ${esc(store.gstin)}</div>` : ''}
  </div>

  <div class="line"></div>

  <div class="meta"><span>Bill No: <b>${esc(inv.invoiceNumber)}</b></span><span>${dateStr} ${timeStr}</span></div>
  <div class="meta"><span>Cashier: <b>${esc(inv.cashierName ?? '—')}</b></span><span>POS: ${esc(terminalName ?? 'POS-01')}</span></div>
  <div class="meta"><span>Customer: <b>${esc(inv.customerName ?? 'Walk-in')}</b></span></div>
  ${inv.customerName ? '' : '<div class="meta"><span>Customer: <b>Walk-in</b></span></div>'}
  <div class="meta"><span>Payment: <b>${esc(payments || '—')}</b></span></div>

  <div class="line"></div>

  <table>
    <thead>
      <tr><th class="num">#</th><th class="item-h">Item</th><th>Qty</th><th>Rate</th><th>Amount</th></tr>
    </thead>
    <tbody>${lines}</tbody>
  </table>

  <div class="line"></div>

  <div class="totals">
    <div><span>Subtotal</span><b>${money(inv.subtotal)}</b></div>
    ${inv.discountTotal > 0 ? `<div><span>Discount${inv.discountReason ? ` (${esc(inv.discountReason)})` : ''}</span><b>−${money(inv.discountTotal)}</b></div>` : ''}
    <div><span>GST</span><b>${money(inv.taxTotal)}</b></div>
    <div class="grand"><span>GRAND TOTAL</span><span>${money(inv.grandTotal)}</span></div>
  </div>

  <div class="line"></div>

  <div class="small">
    <b>Return policy:</b> Items may be returned within 7 days with this bill.
    Perishables and loose-weight items are non-returnable once billed.
  </div>

  <div class="line"></div>

  <div class="center">
    <b>THANK YOU FOR SHOPPING!</b><br>
    We hope to see you again.<br>
    <b>www.qbitslabs.in</b><br>
    <br>
    <i>Goodness in every bite.</i><br>
    <span class="tiny">Powered by Qbitslabs POS</span>
  </div>`;
}

export function receiptCss(width: ReceiptWidth = 80): string {
  const w = width === 58 ? 48 : 72; // printable width in mm
  return RECEIPT_CSS.replace(/72mm/g, `${w}mm`).replace(
    /size: 80mm auto/,
    `size: ${width}mm auto`,
  );
}

export const RECEIPT_CSS = `
  * { box-sizing: border-box; }
  body { font-family: 'Courier New', Courier, monospace; color: #000; margin: 0; padding: 6px; }
  .receipt { width: 72mm; max-width: 100%; margin: auto; font-size: 11px; line-height: 1.35; overflow-x: auto; }
  .center { text-align: center; }
  .logo { font-family: Georgia, serif; font-size: 26px; font-weight: bold; letter-spacing: 4px; }
  .brand { font-size: 15px; font-weight: bold; letter-spacing: 2px; }
  .small { font-size: 9px; }
  .line { border-top: 1px dashed #000; margin: 6px 0; }
  .meta { display: flex; justify-content: space-between; gap: 6px; margin: 2px 0; }
  table { width: 100%; border-collapse: collapse; font-size: 10px; }
  th, td { padding: 3px 1px; text-align: right; vertical-align: top; }
  th.num, td.num { width: 8%; text-align: center; }
  th.item-h, td.item { text-align: left; }
  td.qty, td.rate { white-space: nowrap; }
  .totals { width: 100%; margin-top: 4px; }
  .totals div { display: flex; justify-content: space-between; padding: 2px 0; }
  .grand { font-size: 14px; font-weight: bold; border-top: 1px solid; border-bottom: 1px solid; padding: 6px 0 !important; }
  .tiny { font-size: 8px; color: #444; }
  @media print {
    @page { size: auto; margin: 2mm; }
    body { padding: 0; }
    .receipt { width: 100%; max-width: 72mm; overflow-x: visible; }
  }
`;

/** Open a print window with the thermal-style receipt and trigger print. */
export function printReceipt(
  inv: Invoice,
  store?: Store,
  terminalName?: string,
  width: ReceiptWidth = 80,
): void {
  const win = window.open('', '_blank', 'width=420,height=640');
  if (!win) return;
  win.document.write(
    `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Qbitslabs POS Bill ${esc(
      inv.invoiceNumber,
    )}</title><style>${receiptCss(width)}</style></head><body><div class="receipt">${receiptFragment(
      inv,
      store,
      terminalName,
      width,
    )}</div></body></html>`,
  );
  win.document.close();
  win.focus();
  win.print();
}
