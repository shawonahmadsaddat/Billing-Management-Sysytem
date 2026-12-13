import { jsPDF } from 'jspdf';
import type { Receipt, ServiceExpense } from '../types';
import { formatMonth, formatTakaAscii } from './format';

export function generateReceiptPdfDoc(
  receipt: Receipt,
  buildingName = 'ANESA MANNAN PALACE',
  buildingSubtitle = 'Residential Apartment Complex · 36 Units'
): jsPDF {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();

  // Navy header band
  doc.setFillColor(11, 27, 59); // #0B1B3B
  doc.rect(0, 0, pageW, 38, 'F');

  // Gold accent rule
  doc.setFillColor(201, 154, 46); // #C99A2E
  doc.rect(0, 38, pageW, 2, 'F');

  // Brand Title
  doc.setTextColor(255, 255, 255);
  doc.setFont('times', 'bold');
  doc.setFontSize(20);
  doc.text(buildingName.toUpperCase(), 16, 17);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(223, 183, 78);
  doc.text(buildingSubtitle, 16, 24);

  const billTitle =
    receipt.type === 'service_charge'
      ? 'OFFICIAL SERVICE CHARGE RECEIPT'
      : 'OFFICIAL MONTHLY RENT RECEIPT';
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(255, 255, 255);
  doc.text(billTitle, 16, 32);

  // Right header receipt number box
  doc.setFont('courier', 'bold');
  doc.setFontSize(10);
  doc.text(receipt.receiptNumber, pageW - 16, 18, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(215, 224, 240);
  doc.text(
    `Issued: ${new Date(receipt.createdAt).toLocaleDateString('en-GB')}`,
    pageW - 16,
    25,
    { align: 'right' }
  );
  doc.text(`Status: ${receipt.status.toUpperCase()}`, pageW - 16, 31, {
    align: 'right',
  });

  // Resident & Billing Metadata Grid
  let y = 52;
  doc.setDrawColor(218, 225, 235);
  doc.setFillColor(248, 250, 252);
  doc.roundedRect(16, y - 6, pageW - 32, 34, 2, 2, 'FD');

  doc.setTextColor(90, 102, 122);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text('FLAT NO.', 22, y + 1);
  doc.text('BILLING MONTH', 70, y + 1);
  doc.text('OCCUPANCY', 128, y + 1);

  doc.setTextColor(11, 27, 59);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text(receipt.flatNumber, 22, y + 7);
  doc.text(formatMonth(receipt.billingMonth, 'en'), 70, y + 7);
  doc.text(receipt.occupancyStatus, 128, y + 7);

  doc.setTextColor(90, 102, 122);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text('RESIDENT NAME', 22, y + 16);
  doc.text('MOBILE NUMBER', 128, y + 16);

  doc.setTextColor(11, 27, 59);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10.5);
  doc.text(receipt.residentName.slice(0, 48), 22, y + 22);
  doc.text(receipt.residentMobile || 'Not provided', 128, y + 22);

  // Itemized Charges Table
  y += 40;
  doc.setFillColor(11, 27, 59);
  doc.rect(16, y, pageW - 32, 9, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text('#', 20, y + 6);
  doc.text('DESCRIPTION / CHARGE CATEGORY', 30, y + 6);
  doc.text('AMOUNT (BDT)', pageW - 20, y + 6, { align: 'right' });

  y += 9;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);

  receipt.items.forEach((item, idx) => {
    if (idx % 2 === 0) {
      doc.setFillColor(252, 253, 255);
    } else {
      doc.setFillColor(245, 247, 250);
    }
    doc.rect(16, y, pageW - 32, 8.5, 'F');
    doc.setDrawColor(232, 236, 242);
    doc.line(16, y + 8.5, pageW - 16, y + 8.5);

    doc.setTextColor(75, 85, 99);
    doc.text(String(idx + 1), 20, y + 5.8);
    doc.setTextColor(15, 23, 42);
    doc.text(item.label.slice(0, 62), 30, y + 5.8);
    doc.setFont('courier', 'normal');
    doc.text(formatTakaAscii(item.amount), pageW - 20, y + 5.8, {
      align: 'right',
    });
    doc.setFont('helvetica', 'normal');
    y += 8.5;
  });

  // Totals Box
  y += 8;
  const boxX = pageW - 96;
  doc.setDrawColor(203, 213, 225);
  doc.setFillColor(248, 250, 252);
  doc.roundedRect(boxX, y, 80, 34, 2, 2, 'FD');

  doc.setFontSize(9.5);
  doc.setTextColor(71, 85, 105);
  doc.text('Total Payable:', boxX + 5, y + 8);
  doc.setFont('courier', 'bold');
  doc.setTextColor(11, 27, 59);
  doc.text(formatTakaAscii(receipt.totalAmount), boxX + 75, y + 8, {
    align: 'right',
  });

  doc.setFont('helvetica', 'normal');
  doc.setTextColor(22, 163, 74);
  doc.text('Amount Paid:', boxX + 5, y + 16);
  doc.setFont('courier', 'bold');
  doc.text(formatTakaAscii(receipt.paidAmount), boxX + 75, y + 16, {
    align: 'right',
  });

  doc.setDrawColor(203, 213, 225);
  doc.line(boxX + 4, y + 20, boxX + 76, y + 20);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(receipt.balanceDue > 0 ? 185 : 22, receipt.balanceDue > 0 ? 28 : 163, receipt.balanceDue > 0 ? 28 : 74);
  doc.text('Balance Due:', boxX + 5, y + 28);
  doc.setFont('courier', 'bold');
  doc.text(formatTakaAscii(receipt.balanceDue), boxX + 75, y + 28, {
    align: 'right',
  });

  // Left Payment Metadata
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(11, 27, 59);
  doc.text('PAYMENT DETAILS', 16, y + 6);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  doc.text(`Status: ${receipt.status}`, 16, y + 13);
  doc.text(
    `Payment Date: ${receipt.paymentDate || 'Not yet paid'}`,
    16,
    y + 19
  );
  doc.text(
    `Method: ${receipt.paymentMethod || 'N/A'}`,
    16,
    y + 25
  );
  if (receipt.notes) {
    doc.text(`Note: ${receipt.notes.slice(0, 52)}`, 16, y + 31);
  }

  // Footer & Signatures
  const footerY = 258;
  doc.setDrawColor(201, 154, 46);
  doc.line(16, footerY - 10, 74, footerY - 10);
  doc.line(pageW - 74, footerY - 10, pageW - 16, footerY - 10);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  doc.text('Resident Signature', 45, footerY - 5, { align: 'center' });
  doc.text('Authorized Receiver / Manager', pageW - 45, footerY - 5, {
    align: 'center',
  });

  doc.setFontSize(8);
  doc.setTextColor(148, 163, 184);
  doc.text(
    `Generated offline by Anesa Mannan Palace Billing System · Receipt ${receipt.receiptNumber}${receipt.correctionCount > 0 ? ` · Amended (${receipt.correctionCount})` : ''}`,
    pageW / 2,
    280,
    { align: 'center' }
  );

  return doc;
}

export function downloadReceiptPdf(receipt: Receipt): void {
  const doc = generateReceiptPdfDoc(receipt);
  doc.save(`${receipt.receiptNumber}.pdf`);
}

export function createReceiptPdfFile(receipt: Receipt): File {
  const doc = generateReceiptPdfDoc(receipt);
  const blob = doc.output('blob');
  return new File([blob], `${receipt.receiptNumber}.pdf`, {
    type: 'application/pdf',
  });
}

export function exportMonthlyReportPdf(params: {
  billingMonth: string;
  receipts: Receipt[];
  expenses: ServiceExpense[];
}): void {
  const { billingMonth, receipts, expenses } = params;
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();

  doc.setFillColor(11, 27, 59);
  doc.rect(0, 0, pageW, 32, 'F');
  doc.setFillColor(201, 154, 46);
  doc.rect(0, 32, pageW, 1.5, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('times', 'bold');
  doc.setFontSize(17);
  doc.text('ANESA MANNAN PALACE', 16, 14);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(223, 183, 78);
  doc.text(`Monthly Financial Report — ${formatMonth(billingMonth, 'en')}`, 16, 23);

  const scReceipts = receipts.filter((r) => r.type === 'service_charge');
  const rentReceipts = receipts.filter((r) => r.type === 'rent');

  const totalExpense = expenses.reduce((s, e) => s + e.amount, 0);
  const scBilled = scReceipts.reduce((s, r) => s + r.totalAmount, 0);
  const scCollected = scReceipts.reduce((s, r) => s + r.paidAmount, 0);
  const rentBilled = rentReceipts.reduce((s, r) => s + r.totalAmount, 0);
  const rentCollected = rentReceipts.reduce((s, r) => s + r.paidAmount, 0);
  const totalCollected = scCollected + rentCollected;
  const totalOutstanding = receipts.reduce((s, r) => s + r.balanceDue, 0);

  let y = 44;
  doc.setTextColor(11, 27, 59);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('1. Financial Summary', 16, y);
  y += 6;

  const summaryRows = [
    ['Total Monthly Service Expenses', formatTakaAscii(totalExpense)],
    ['Service Charge Billed', formatTakaAscii(scBilled)],
    ['Service Charge Collected', formatTakaAscii(scCollected)],
    ['Monthly Rent Billed', formatTakaAscii(rentBilled)],
    ['Monthly Rent Collected', formatTakaAscii(rentCollected)],
    ['Total Combined Collected Income', formatTakaAscii(totalCollected)],
    ['Total Outstanding Dues', formatTakaAscii(totalOutstanding)],
  ];

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  summaryRows.forEach(([label, val], idx) => {
    if (idx % 2 === 0) doc.setFillColor(248, 250, 252);
    else doc.setFillColor(255, 255, 255);
    doc.rect(16, y, pageW - 32, 7.5, 'F');
    doc.setTextColor(30, 41, 59);
    doc.text(label, 20, y + 5.2);
    doc.setFont('courier', 'bold');
    doc.text(val, pageW - 20, y + 5.2, { align: 'right' });
    doc.setFont('helvetica', 'normal');
    y += 7.5;
  });

  y += 10;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(11, 27, 59);
  doc.text('2. Outstanding Dues Breakdown', 16, y);
  y += 6;

  const unpaid = receipts.filter((r) => r.balanceDue > 0);
  if (unpaid.length === 0) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.text('No outstanding dues for this month.', 16, y + 4);
  } else {
    doc.setFillColor(11, 27, 59);
    doc.rect(16, y, pageW - 32, 8, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(8.5);
    doc.text('FLAT', 20, y + 5.5);
    doc.text('TYPE', 40, y + 5.5);
    doc.text('RECEIPT NO.', 75, y + 5.5);
    doc.text('STATUS', 132, y + 5.5);
    doc.text('BALANCE DUE', pageW - 20, y + 5.5, { align: 'right' });
    y += 8;

    doc.setFont('helvetica', 'normal');
    for (const r of unpaid) {
      if (y > 272) {
        doc.addPage();
        y = 20;
      }
      doc.setTextColor(15, 23, 42);
      doc.text(r.flatNumber, 20, y + 5.2);
      doc.text(r.type === 'service_charge' ? 'Service Charge' : 'Rent', 40, y + 5.2);
      doc.setFont('courier', 'normal');
      doc.text(r.receiptNumber, 75, y + 5.2);
      doc.setFont('helvetica', 'normal');
      doc.text(r.status, 132, y + 5.2);
      doc.setFont('courier', 'bold');
      doc.text(formatTakaAscii(r.balanceDue), pageW - 20, y + 5.2, {
        align: 'right',
      });
      doc.setFont('helvetica', 'normal');
      doc.setDrawColor(235, 238, 245);
      doc.line(16, y + 7, pageW - 16, y + 7);
      y += 7;
    }
  }

  doc.save(`AMP-Report-${billingMonth}.pdf`);
}
