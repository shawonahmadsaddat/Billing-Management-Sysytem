import React, { useState } from 'react';
import {
  CheckCircle2,
  Download,
  MessageSquare,
  Plus,
  Printer,
  Share2,
  ShieldAlert,
  Trash2,
  X,
} from 'lucide-react';
import {
  addAuditLog,
  applyAuthorizedReceiptCorrection,
  recordReceiptPayment,
} from '../db/database';
import { useT } from '../i18n/translations';
import type {
  AppUser,
  Language,
  PaymentMethod,
  PaymentRecord,
  Receipt,
  ReceiptItem,
} from '../types';
import { formatDateTime, formatMonth, formatTaka, getTodayISO } from '../utils/format';
import { downloadReceiptPdf } from '../utils/pdfGenerator';
import {
  buildReceiptShareMessage,
  buildSmsUrl,
  shareReceiptPdfViaWhatsApp,
} from '../utils/shareUtils';

interface ReceiptDetailModalProps {
  receipt: Receipt;
  payments: PaymentRecord[];
  lang: Language;
  currentUser: AppUser;
  initialMode?: 'view' | 'payment' | 'correct';
  onClose: () => void;
}

const PAYMENT_METHODS: PaymentMethod[] = [
  'Cash',
  'bKash',
  'Nagad',
  'Rocket',
  'Bank Transfer',
  'Cheque',
];

export const ReceiptDetailModal: React.FC<ReceiptDetailModalProps> = ({
  receipt,
  payments,
  lang,
  currentUser,
  initialMode = 'view',
  onClose,
}) => {
  const t = useT(lang);
  const [mode, setMode] = useState<'view' | 'payment' | 'correct'>(initialMode);

  // Payment form state
  const [payAmount, setPayAmount] = useState(String(receipt.balanceDue || ''));
  const [payDate, setPayDate] = useState(getTodayISO());
  const [payMethod, setPayMethod] = useState<PaymentMethod>('Cash');
  const [payNote, setPayNote] = useState('');
  const [payError, setPayError] = useState('');

  // Admin correction state
  const [editItems, setEditItems] = useState<ReceiptItem[]>(receipt.items);
  const [editPaid, setEditPaid] = useState(String(receipt.paidAmount));
  const [editMethod, setEditMethod] = useState<PaymentMethod | ''>(
    receipt.paymentMethod || 'Cash'
  );
  const [editDate, setEditDate] = useState(receipt.paymentDate || getTodayISO());
  const [corrReason, setCorrReason] = useState('');
  const [corrError, setCorrError] = useState('');
  const [shareNote, setShareNote] = useState('');
  const [saving, setSaving] = useState(false);

  const receiptPayments = payments.filter((p) => p.receiptId === receipt.id);

  const handlePaymentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!receipt.id) return;
    setPayError('');
    const num = Number(payAmount);
    if (!Number.isFinite(num) || num <= 0) {
      setPayError(
        lang === 'bn' ? 'সঠিক পরিমাণ লিখুন।' : 'Enter a valid positive amount.'
      );
      return;
    }
    setSaving(true);
    try {
      await recordReceiptPayment({
        receiptId: receipt.id,
        amount: num,
        paymentDate: payDate,
        paymentMethod: payMethod,
        note: payNote,
        actor: currentUser,
      });
      setMode('view');
    } catch {
      setPayError('Failed to save payment.');
    } finally {
      setSaving(false);
    }
  };

  const handleCorrectionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!receipt.id) return;
    setCorrError('');
    if (!corrReason.trim()) {
      setCorrError(
        lang === 'bn'
          ? 'সংশোধনের কারণ উল্লেখ করা বাধ্যতামূলক।'
          : 'Correction reason is mandatory for the audit log.'
      );
      return;
    }
    setSaving(true);
    try {
      await applyAuthorizedReceiptCorrection({
        receiptId: receipt.id,
        newItems: editItems,
        newPaidAmount: Number(editPaid) || 0,
        newPaymentMethod: editMethod,
        newPaymentDate: editDate,
        reason: corrReason,
        actor: currentUser,
      });
      setMode('view');
    } catch (err) {
      setCorrError(err instanceof Error ? err.message : 'Correction failed.');
    } finally {
      setSaving(false);
    }
  };

  const handleWhatsAppPdfShare = async () => {
    const res = await shareReceiptPdfViaWhatsApp({
      receipt,
      lang,
      actor: currentUser,
    });
    if (res.mode === 'web_share_file') {
      setShareNote(
        lang === 'bn'
          ? `PDF কপি (${res.filename}) শেয়ার শীটে যুক্ত হয়েছে — WhatsApp নির্বাচন করে পাঠান।`
          : `PDF copy (${res.filename}) attached to your share sheet — select WhatsApp to send.`
      );
    } else if (res.mode === 'download_and_wa_link') {
      setShareNote(
        lang === 'bn'
          ? `PDF কপি (${res.filename}) ডাউনলোড হয়েছে এবং WhatsApp খোলা হয়েছে — চ্যাটে PDF ফাইলটি সংযুক্ত করে পাঠান।`
          : `PDF copy (${res.filename}) downloaded & WhatsApp opened — attach the downloaded PDF in WhatsApp chat to send.`
      );
    }
  };

  const logShareAttempt = async (channel: string) => {
    await addAuditLog({
      entityType: 'receipt',
      entityId: receipt.receiptNumber,
      summary: `Opened ${channel} share composer for ${receipt.receiptNumber}`,
      reason: 'User-initiated share action (manual send)',
      performedBy: currentUser.username,
      role: currentUser.role,
    });
    setShareNote(
      lang === 'bn'
        ? `${channel} খোলা হয়েছে — অনুগ্রহ করে অ্যাপ থেকে ম্যানুয়ালি পাঠান।`
        : `Opened ${channel} — please review and press send inside your app.`
    );
  };

  const handleWebShare = async () => {
    const text = buildReceiptShareMessage(receipt, lang);
    if (navigator.share) {
      try {
        await navigator.share({
          title: `${t.buildingName} · ${receipt.receiptNumber}`,
          text,
        });
        await logShareAttempt('Web Share');
      } catch {
        // User cancelled native share sheet
      }
    } else if (navigator.clipboard) {
      await navigator.clipboard.writeText(text);
      setShareNote(
        lang === 'bn'
          ? 'রসিদের বার্তা ক্লিপবোর্ডে কপি করা হয়েছে।'
          : 'Receipt summary copied to clipboard.'
      );
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-3 sm:p-4 overflow-y-auto">
      <div className="w-full max-w-2xl rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden my-auto">
        {/* Top Modal Header */}
        <div className="no-print bg-[#0B1B3B] px-5 py-4 flex items-center justify-between text-white">
          <div>
            <div className="text-xs text-[#DFB74E] font-mono">
              {receipt.receiptNumber}
            </div>
            <h2 className="text-base font-bold">
              {t.common.flat} {receipt.flatNumber} ·{' '}
              {receipt.type === 'service_charge'
                ? t.common.serviceCharge
                : t.common.rent}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-white/80 hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Mode Switcher Bar */}
        <div className="no-print border-b border-slate-200 bg-slate-50 px-5 py-2.5 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setMode('view')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
              mode === 'view'
                ? 'bg-[#0B1B3B] text-white'
                : 'text-slate-600 hover:bg-slate-200/70'
            }`}
          >
            {t.receipts.viewPdf}
          </button>
          {receipt.balanceDue > 0 && (
            <button
              type="button"
              onClick={() => setMode('payment')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                mode === 'payment'
                  ? 'bg-emerald-700 text-white'
                  : 'text-emerald-800 bg-emerald-50 hover:bg-emerald-100'
              }`}
            >
              {t.receipts.recordPayment}
            </button>
          )}
          {currentUser.role === 'admin' && (
            <button
              type="button"
              onClick={() => setMode('correct')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                mode === 'correct'
                  ? 'bg-[#9E7214] text-white'
                  : 'text-[#9E7214] bg-[#FAF3DF] hover:bg-[#FAF3DF]/70'
              }`}
            >
              {t.receipts.correctBill}
            </button>
          )}
        </div>

        <div className="p-5 sm:p-6 max-h-[78vh] overflow-y-auto space-y-5">
          {mode === 'view' && (
            <>
              {/* Printable Receipt Preview */}
              <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 border-b border-slate-200 pb-4">
                  <div>
                    <h3
                      className="text-xl font-bold text-[#0B1B3B]"
                      style={{ fontFamily: 'var(--font-display)' }}
                    >
                      {t.buildingName}
                    </h3>
                    <p className="text-xs font-semibold text-[#9E7214]">
                      {receipt.type === 'service_charge'
                        ? t.common.serviceCharge
                        : t.common.rent}{' '}
                      · {formatMonth(receipt.billingMonth, lang)}
                    </p>
                  </div>
                  <div className="sm:text-right">
                    <div className="font-mono text-xs font-bold text-[#0B1B3B]">
                      {receipt.receiptNumber}
                    </div>
                    <div className="text-xs text-slate-500">
                      {formatDateTime(receipt.createdAt)}
                    </div>
                    <div
                      className={`mt-0.5 text-xs font-bold ${
                        receipt.status === 'Paid'
                          ? 'text-emerald-700'
                          : receipt.status === 'Partial'
                          ? 'text-amber-700'
                          : 'text-red-700'
                      }`}
                    >
                      {receipt.status}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                  <div>
                    <div className="text-slate-400">{t.common.flat}</div>
                    <div className="font-mono font-bold text-[#0B1B3B] text-sm">
                      {receipt.flatNumber} ({receipt.occupancyStatus})
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-400">{t.receipts.resident}</div>
                    <div className="font-semibold text-[#0B1B3B]">
                      {receipt.residentName}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-400">Mobile</div>
                    <div className="font-mono text-[#0B1B3B]">
                      {receipt.residentMobile || '—'}
                    </div>
                  </div>
                </div>

                <div className="border-t border-slate-200 pt-3">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-500">
                        <th className="py-2 text-left font-semibold">
                          {lang === 'bn' ? 'বিবরণ' : 'Charge Item'}
                        </th>
                        <th className="py-2 text-right font-semibold">
                          {t.common.amount}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {receipt.items.map((item, idx) => (
                        <tr key={idx}>
                          <td className="py-2 text-[#0B1B3B]">{item.label}</td>
                          <td className="py-2 text-right font-mono tabular-nums font-semibold text-[#0B1B3B]">
                            {formatTaka(item.amount)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="border-t border-slate-200 pt-3 flex flex-col sm:flex-row sm:items-end justify-between gap-3 text-xs">
                  <div className="text-slate-500 space-y-0.5">
                    <div>
                      {t.receipts.paymentMethod}:{' '}
                      <span className="font-semibold text-[#0B1B3B]">
                        {receipt.paymentMethod || '—'}
                      </span>
                    </div>
                    <div>
                      {t.receipts.paymentDate}:{' '}
                      <span className="font-mono text-[#0B1B3B]">
                        {receipt.paymentDate || '—'}
                      </span>
                    </div>
                    {receipt.correctionCount > 0 && (
                      <div className="text-[#9E7214] font-semibold">
                        Amended {receipt.correctionCount}x (Audit logged)
                      </div>
                    )}
                  </div>

                  <div className="space-y-1 sm:text-right">
                    <div className="text-slate-600">
                      {t.receipts.total}:{' '}
                      <span className="font-mono font-bold text-[#0B1B3B]">
                        {formatTaka(receipt.totalAmount)}
                      </span>
                    </div>
                    <div className="text-emerald-700">
                      {t.receipts.paid}:{' '}
                      <span className="font-mono font-bold">
                        {formatTaka(receipt.paidAmount)}
                      </span>
                    </div>
                    <div className="text-sm font-bold text-[#0B1B3B]">
                      {t.receipts.balance}:{' '}
                      <span className="font-mono">
                        {formatTaka(receipt.balanceDue)}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Payment History */}
              {receiptPayments.length > 0 && (
                <div className="no-print rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <div className="text-xs font-bold text-[#0B1B3B] mb-2">
                    {lang === 'bn' ? 'পেমেন্ট ইতিহাস' : 'Payment Transactions'}
                  </div>
                  <div className="divide-y divide-slate-200 text-xs">
                    {receiptPayments.map((p) => (
                      <div
                        key={p.id}
                        className="py-2 flex items-center justify-between"
                      >
                        <span>
                          {p.paymentDate} · {p.paymentMethod}
                          {p.note ? ` (${p.note})` : ''}
                        </span>
                        <span className="font-mono font-bold text-emerald-700">
                          +{formatTaka(p.amount)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* PDF + Print + WhatsApp / SMS / Share Actions */}
              <div className="no-print space-y-3">
                <div className="flex flex-wrap gap-2.5">
                  <button
                    type="button"
                    onClick={() => downloadReceiptPdf(receipt)}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#0B1B3B] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#102652] min-h-[42px]"
                  >
                    <Download className="h-4 w-4 text-[#DFB74E]" />
                    <span>{t.receipts.downloadPdf}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-[#0B1B3B] hover:bg-slate-50 min-h-[42px]"
                  >
                    <Printer className="h-4 w-4" />
                    <span>{t.receipts.printReceipt}</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleWhatsAppPdfShare}
                    className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-800 min-h-[42px]"
                  >
                    <MessageSquare className="h-4 w-4" />
                    <span>
                      {t.receipts.whatsapp} (PDF)
                    </span>
                  </button>

                  <a
                    href={buildSmsUrl(receipt, lang)}
                    onClick={() => logShareAttempt('SMS App')}
                    className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-[#0B1B3B] hover:bg-slate-50 min-h-[42px]"
                  >
                    <MessageSquare className="h-4 w-4" />
                    <span>{t.receipts.sms}</span>
                  </a>

                  <button
                    type="button"
                    onClick={handleWebShare}
                    className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-[#0B1B3B] hover:bg-slate-50 min-h-[42px]"
                  >
                    <Share2 className="h-4 w-4" />
                    <span>{t.receipts.nativeShare}</span>
                  </button>
                </div>

                {shareNote && (
                  <div className="flex items-center gap-2 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    <span>{shareNote}</span>
                  </div>
                )}

                <p className="text-[11px] text-slate-500">
                  {t.receipts.shareDisclaimer}
                </p>
              </div>
            </>
          )}

          {mode === 'payment' && (
            <form onSubmit={handlePaymentSubmit} className="space-y-4">
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 flex items-center justify-between text-sm">
                <span className="text-slate-600">{t.receipts.balance}:</span>
                <span className="font-mono font-bold text-red-700 text-lg">
                  {formatTaka(receipt.balanceDue)}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    {t.receipts.paymentAmount}
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={receipt.balanceDue}
                    step="0.01"
                    value={payAmount}
                    onChange={(e) => setPayAmount(e.target.value)}
                    required
                    className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm font-mono text-[#0B1B3B]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    {t.receipts.paymentDate}
                  </label>
                  <input
                    type="date"
                    value={payDate}
                    onChange={(e) => setPayDate(e.target.value)}
                    required
                    className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm font-mono text-[#0B1B3B]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  {t.receipts.paymentMethod}
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {PAYMENT_METHODS.map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setPayMethod(m)}
                      className={`py-2 px-2 rounded-lg border text-xs font-semibold ${
                        payMethod === m
                          ? 'bg-[#0B1B3B] border-[#0B1B3B] text-white'
                          : 'bg-white border-slate-300 text-slate-700'
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  {t.common.notes}
                </label>
                <input
                  type="text"
                  value={payNote}
                  onChange={(e) => setPayNote(e.target.value)}
                  placeholder="Transaction ID / reference..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm text-[#0B1B3B]"
                />
              </div>

              {payError && (
                <div className="text-xs font-medium text-red-700">{payError}</div>
              )}

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setMode('view')}
                  className="rounded-lg border border-slate-300 px-4 py-2.5 text-xs font-semibold text-slate-700"
                >
                  {t.common.cancel}
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-emerald-700 px-5 py-2.5 text-xs font-semibold text-white hover:bg-emerald-800"
                >
                  {t.receipts.confirmPayment}
                </button>
              </div>
            </form>
          )}

          {mode === 'correct' && currentUser.role === 'admin' && (
            <form onSubmit={handleCorrectionSubmit} className="space-y-4">
              <div className="rounded-xl border border-[#C99A2E]/60 bg-[#FAF3DF] p-3.5 flex items-start gap-2.5 text-xs text-[#0B1B3B]">
                <ShieldAlert className="h-4 w-4 text-[#9E7214] shrink-0 mt-0.5" />
                <span>
                  {lang === 'bn'
                    ? 'অ্যাডমিন অনুমোদিত সংশোধন — প্রতিটি পরিবর্তন স্থায়ী অডিট ইতিহাসে সংরক্ষিত হবে।'
                    : 'Authorized Admin Correction — every adjustment is permanently recorded in the Audit Log with your username and reason.'}
                </span>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-600">
                    Line Items
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setEditItems((prev) => [...prev, { label: '', amount: 0 }])
                    }
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#0B1B3B] hover:underline"
                  >
                    <Plus className="h-3.5 w-3.5" /> Add Line
                  </button>
                </div>

                {editItems.map((item, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <input
                      type="text"
                      value={item.label}
                      onChange={(e) =>
                        setEditItems((prev) =>
                          prev.map((it, i) =>
                            i === idx ? { ...it, label: e.target.value } : it
                          )
                        )
                      }
                      className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-xs"
                    />
                    <input
                      type="number"
                      min={0}
                      step="0.01"
                      value={item.amount}
                      onChange={(e) =>
                        setEditItems((prev) =>
                          prev.map((it, i) =>
                            i === idx
                              ? { ...it, amount: Number(e.target.value) || 0 }
                              : it
                          )
                        )
                      }
                      className="w-28 rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setEditItems((prev) => prev.filter((_, i) => i !== idx))
                      }
                      className="p-2 text-slate-400 hover:text-red-700"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Paid Amount (৳)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={editPaid}
                    onChange={(e) => setEditPaid(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Payment Method
                  </label>
                  <select
                    value={editMethod}
                    onChange={(e) =>
                      setEditMethod(e.target.value as PaymentMethod | '')
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                  >
                    <option value="">None</option>
                    {PAYMENT_METHODS.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Payment Date
                  </label>
                  <input
                    type="date"
                    value={editDate}
                    onChange={(e) => setEditDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  {t.common.reason} *
                </label>
                <input
                  type="text"
                  value={corrReason}
                  onChange={(e) => setCorrReason(e.target.value)}
                  placeholder={
                    lang === 'bn'
                      ? 'সংশোধনের সুনির্দিষ্ট কারণ লিখুন...'
                      : 'Explain why this bill is being amended...'
                  }
                  required
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              {corrError && (
                <div className="text-xs font-medium text-red-700">{corrError}</div>
              )}

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setMode('view')}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700"
                >
                  {t.common.cancel}
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-[#9E7214] px-5 py-2 text-xs font-semibold text-white hover:bg-[#825c0e]"
                >
                  {t.common.save}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
