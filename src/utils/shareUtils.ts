import { addAuditLog } from '../db/database';
import type { AppUser, Language, Receipt } from '../types';
import {
  formatBangladeshPhoneForWhatsApp,
  formatMonth,
  formatPhoneForSMS,
  formatTaka,
} from './format';
import { createReceiptPdfFile, downloadReceiptPdf } from './pdfGenerator';

export function buildReceiptShareMessage(
  receipt: Receipt,
  lang: Language
): string {
  const monthLabel = formatMonth(receipt.billingMonth, lang);
  const typeLabel =
    lang === 'bn'
      ? receipt.type === 'service_charge'
        ? 'সার্ভিস চার্জ বিল'
        : 'মাসিক বাড়ি ভাড়া বিল'
      : receipt.type === 'service_charge'
      ? 'Service Charge Bill'
      : 'Monthly Rent Bill';

  if (lang === 'bn') {
    const itemsText = receipt.items
      .map((i) => `• ${i.label}: ${formatTaka(i.amount)}`)
      .join('\n');
    return [
      `আনেছা মান্নান প্যালেস — ${typeLabel}`,
      `রসিদ নং: ${receipt.receiptNumber}`,
      `ফ্ল্যাট: ${receipt.flatNumber} | মাস: ${monthLabel}`,
      `বাসিন্দা: ${receipt.residentName}`,
      ``,
      `বিবরণ:`,
      itemsText,
      ``,
      `মোট বিল: ${formatTaka(receipt.totalAmount)}`,
      `পরিশোধিত: ${formatTaka(receipt.paidAmount)}`,
      `বকেয়া: ${formatTaka(receipt.balanceDue)}`,
      `অবস্থা: ${receipt.status}`,
    ].join('\n');
  }

  const itemsText = receipt.items
    .map((i) => `- ${i.label}: ${formatTaka(i.amount)}`)
    .join('\n');

  return [
    `ANESA MANNAN PALACE — ${typeLabel}`,
    `Receipt No: ${receipt.receiptNumber}`,
    `Flat: ${receipt.flatNumber} | Month: ${monthLabel}`,
    `Resident: ${receipt.residentName}`,
    ``,
    `Charges:`,
    itemsText,
    ``,
    `Total Payable: ${formatTaka(receipt.totalAmount)}`,
    `Paid: ${formatTaka(receipt.paidAmount)}`,
    `Balance Due: ${formatTaka(receipt.balanceDue)}`,
    `Status: ${receipt.status}`,
  ].join('\n');
}

export function buildWhatsAppUrl(receipt: Receipt, lang: Language): string {
  const phone = formatBangladeshPhoneForWhatsApp(receipt.residentMobile);
  const text = encodeURIComponent(buildReceiptShareMessage(receipt, lang));
  if (phone) {
    return `https://wa.me/${phone}?text=${text}`;
  }
  return `https://wa.me/?text=${text}`;
}

export function buildSmsUrl(receipt: Receipt, lang: Language): string {
  const phone = formatPhoneForSMS(receipt.residentMobile);
  const body = encodeURIComponent(buildReceiptShareMessage(receipt, lang));
  return phone ? `sms:${phone}?body=${body}` : `sms:?body=${body}`;
}

function openExternalLinkSafely(url: string): void {
  const link = document.createElement('a');
  link.href = url;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export async function shareReceiptPdfViaWhatsApp(params: {
  receipt: Receipt;
  lang: Language;
  actor: AppUser;
}): Promise<{
  mode: 'web_share_file' | 'download_and_wa_link' | 'cancelled';
  filename: string;
}> {
  const { receipt, lang, actor } = params;
  const pdfFile = createReceiptPdfFile(receipt);
  const text = buildReceiptShareMessage(receipt, lang);

  // Mobile / Android Chrome / iOS Safari: attach real PDF file via native Share Sheet -> WhatsApp
  if (
    typeof navigator !== 'undefined' &&
    typeof navigator.share === 'function' &&
    typeof navigator.canShare === 'function' &&
    navigator.canShare({ files: [pdfFile] })
  ) {
    try {
      await navigator.share({
        files: [pdfFile],
        title: `${receipt.receiptNumber}.pdf`,
        text,
      });
      await addAuditLog({
        entityType: 'receipt',
        entityId: receipt.receiptNumber,
        summary: `Shared PDF copy (${pdfFile.name}) via device Share Sheet (WhatsApp)`,
        reason: 'User-initiated WhatsApp PDF share',
        performedBy: actor.username,
        role: actor.role,
      });
      return { mode: 'web_share_file', filename: pdfFile.name };
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        return { mode: 'cancelled', filename: pdfFile.name };
      }
      // Fall through to download + wa.me link if file share fails
    }
  }

  // Desktop / fallback: download PDF copy AND open WhatsApp chat link cleanly
  downloadReceiptPdf(receipt);
  openExternalLinkSafely(buildWhatsAppUrl(receipt, lang));

  await addAuditLog({
    entityType: 'receipt',
    entityId: receipt.receiptNumber,
    summary: `Downloaded PDF (${pdfFile.name}) and opened WhatsApp chat composer`,
    reason: 'User-initiated WhatsApp PDF share',
    performedBy: actor.username,
    role: actor.role,
  });

  return { mode: 'download_and_wa_link', filename: pdfFile.name };
}
