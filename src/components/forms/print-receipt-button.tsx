"use client";

// ---- Edit these lines to match your centre ---------------------------
const CENTRE_NAME = "Zirna Rahbi Study Centre";
const CENTRE_DETAILS = ""; // optional, e.g. "Your address - Phone 98xxxxxxxx"
const PAPER_WIDTH_MM = 72; // 80 mm paper = 72, 58 mm paper = 48
// -----------------------------------------------------------------------

export type ReceiptData = {
  receiptNo: string;
  studentName: string;
  classLabel: string;
  amountDue: number;
  amountPaid: number;
  dueDate: string;
  paidDate: string | null;
  paymentMethod: string | null;
  receivedBy: string | null;
};

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatDate(iso: string | null) {
  return iso ? new Date(iso).toLocaleDateString("en-GB") : "-";
}

function row(label: string, value: string, bold = false) {
  return `<div class="row${bold ? " bold" : ""}"><span>${escapeHtml(label)}</span><span>${escapeHtml(value)}</span></div>`;
}

function buildReceiptHtml(d: ReceiptData) {
  const balance = Math.max(0, d.amountDue - d.amountPaid);
  const statusText = balance === 0 ? "PAID IN FULL" : "PARTIAL PAYMENT";

  return `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<title>Receipt ${escapeHtml(d.receiptNo)}</title>
<style>
  @page { margin: 0; }
  * { box-sizing: border-box; }
  body { margin: 0; padding: 4mm 0; width: ${PAPER_WIDTH_MM}mm; font-family: Arial, sans-serif; font-size: 12px; color: #000; }
  h1 { margin: 0; font-size: 15px; text-align: center; }
  .center { text-align: center; }
  .small { font-size: 10px; }
  .bold { font-weight: bold; }
  hr { border: 0; border-top: 1px dashed #000; margin: 6px 0; }
  .row { display: flex; justify-content: space-between; gap: 8px; margin: 2px 0; }
  .row span:last-child { text-align: right; }
</style>
</head>
<body>
  <h1>${escapeHtml(CENTRE_NAME)}</h1>
  ${CENTRE_DETAILS ? `<div class="center small">${escapeHtml(CENTRE_DETAILS)}</div>` : ""}
  <div class="center bold" style="margin-top:6px">FEE RECEIPT</div>
  <hr />
  ${row("Receipt no", d.receiptNo)}
  ${row("Date", formatDate(d.paidDate))}
  <hr />
  ${row("Student", d.studentName)}
  ${row("Class", d.classLabel)}
  <hr />
  ${row("Fee due", `₹${d.amountDue}`)}
  ${row("Due date", formatDate(d.dueDate))}
  ${row("Amount paid", `₹${d.amountPaid}`, true)}
  ${row("Balance", `₹${balance}`)}
  ${d.paymentMethod ? row("Method", d.paymentMethod) : ""}
  <hr />
  <div class="center bold">${statusText}</div>
  ${d.receivedBy ? `<div class="center small" style="margin-top:4px">Received by: ${escapeHtml(d.receivedBy)}</div>` : ""}
  <div class="center small" style="margin-top:6px">Thank you</div>
</body>
</html>`;
}

function printReceipt(data: ReceiptData) {
  const iframe = document.createElement("iframe");
  iframe.setAttribute("aria-hidden", "true");
  iframe.style.position = "fixed";
  iframe.style.right = "0";
  iframe.style.bottom = "0";
  iframe.style.width = "0";
  iframe.style.height = "0";
  iframe.style.border = "0";
  document.body.appendChild(iframe);

  const win = iframe.contentWindow;
  if (!win) {
    iframe.remove();
    return;
  }

  win.document.open();
  win.document.write(buildReceiptHtml(data));
  win.document.close();

  window.setTimeout(() => {
    win.focus();
    win.print();
    window.setTimeout(() => iframe.remove(), 60000);
  }, 300);
}

export function PrintReceiptButton({ data }: { data: ReceiptData }) {
  return (
    <button
      type="button"
      onClick={() => printReceipt(data)}
      className="text-xs font-medium text-slate-600 underline hover:text-slate-900"
    >
      Receipt
    </button>
  );
}