import React, { useMemo, useState } from 'react';
import { Download, Eye, MessageSquare, Search, Wallet } from 'lucide-react';
import { useT } from '../i18n/translations';
import type {
  AppUser,
  BillType,
  Language,
  PaymentRecord,
  PaymentStatus,
  Receipt,
} from '../types';
import { formatMonth, formatTaka } from '../utils/format';
import { downloadReceiptPdf } from '../utils/pdfGenerator';
import { shareReceiptPdfViaWhatsApp } from '../utils/shareUtils';
import { ReceiptDetailModal } from './ReceiptDetailModal';

interface ReceiptsViewProps {
  lang: Language;
  receipts: Receipt[];
  payments: PaymentRecord[];
  currentUser: AppUser;
}

export const ReceiptsView: React.FC<ReceiptsViewProps> = ({
  lang,
  receipts,
  payments,
  currentUser,
}) => {
  const t = useT(lang);
  const [search, setSearch] = useState('');
  const [monthFilter, setMonthFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState<'All' | BillType>('All');
  const [statusFilter, setStatusFilter] = useState<'All' | PaymentStatus>('All');
  const [activeModal, setActiveModal] = useState<{
    receiptId: number;
    mode: 'view' | 'payment' | 'correct';
  } | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return receipts.filter((r) => {
      if (monthFilter && r.billingMonth !== monthFilter) return false;
      if (typeFilter !== 'All' && r.type !== typeFilter) return false;
      if (statusFilter !== 'All' && r.status !== statusFilter) return false;
      if (!q) return true;
      return (
        r.receiptNumber.toLowerCase().includes(q) ||
        r.flatNumber.toLowerCase().includes(q) ||
        r.residentName.toLowerCase().includes(q) ||
        r.billingMonth.toLowerCase().includes(q)
      );
    });
  }, [receipts, search, monthFilter, typeFilter, statusFilter]);

  const activeReceipt = useMemo(
    () =>
      activeModal
        ? receipts.find((r) => r.id === activeModal.receiptId) || null
        : null,
    [receipts, activeModal]
  );

  const statusTextClass = (s: PaymentStatus) => {
    if (s === 'Paid') return 'text-emerald-700 font-semibold';
    if (s === 'Partial') return 'text-amber-700 font-semibold';
    return 'text-red-700 font-semibold';
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-[#0B1B3B]">
          {t.nav.receipts}
        </h1>
        <p className="mt-0.5 text-xs sm:text-sm text-slate-500">
          {lang === 'bn'
            ? 'সংরক্ষিত সকল ভাড়া ও সার্ভিস চার্জ রসিদ — কখনো স্বয়ংক্রিয়ভাবে মুছে ফেলা হয় না'
            : 'Permanent local archive of all issued Service Charge and Rent receipts'}
        </p>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
        <div className="md:col-span-5 relative">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t.receipts.searchPlaceholder}
            className="w-full rounded-xl border border-slate-300 bg-white pl-10 pr-4 py-2.5 text-sm text-[#0B1B3B] min-h-[44px]"
          />
        </div>

        <div className="md:col-span-3 flex items-center gap-2">
          <input
            type="month"
            value={monthFilter}
            onChange={(e) => setMonthFilter(e.target.value)}
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm font-mono text-[#0B1B3B] min-h-[44px]"
          />
          {monthFilter && (
            <button
              type="button"
              onClick={() => setMonthFilter('')}
              className="text-xs font-semibold text-slate-500 hover:text-[#0B1B3B] px-2"
            >
              {t.common.all}
            </button>
          )}
        </div>

        <div className="md:col-span-2">
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as 'All' | BillType)}
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-[#0B1B3B] min-h-[44px]"
          >
            <option value="All">{t.common.all} Types</option>
            <option value="service_charge">{t.common.serviceCharge}</option>
            <option value="rent">{t.common.rent}</option>
          </select>
        </div>

        <div className="md:col-span-2">
          <select
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as 'All' | PaymentStatus)
            }
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-[#0B1B3B] min-h-[44px]"
          >
            <option value="All">{t.common.all} Status</option>
            <option value="Paid">{t.common.paid}</option>
            <option value="Partial">{t.common.partial}</option>
            <option value="Unpaid">{t.common.unpaid}</option>
          </select>
        </div>
      </div>

      {/* Desktop Archive Table */}
      <div className="hidden md:block rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4">{t.receipts.receiptNo}</th>
                <th className="py-3 px-4">{t.common.flat}</th>
                <th className="py-3 px-4">{t.common.month}</th>
                <th className="py-3 px-4">{t.receipts.resident}</th>
                <th className="py-3 px-4 text-right">{t.receipts.total}</th>
                <th className="py-3 px-4 text-right">{t.receipts.balance}</th>
                <th className="py-3 px-4">{t.common.status}</th>
                <th className="py-3 px-4 text-right">{t.common.actions}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-slate-500">
                    {t.common.noData}
                  </td>
                </tr>
              ) : (
                filtered.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4">
                      <div className="font-mono text-xs font-bold text-[#0B1B3B]">
                        {r.receiptNumber}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {r.type === 'service_charge'
                          ? t.common.serviceCharge
                          : t.common.rent}
                      </div>
                    </td>
                    <td className="py-3 px-4 font-mono font-bold text-[#0B1B3B]">
                      {r.flatNumber}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap">
                      {formatMonth(r.billingMonth, lang)}
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-medium text-[#0B1B3B] truncate max-w-[180px]">
                        {r.residentName}
                      </div>
                      <div className="text-xs font-mono text-slate-500">
                        {r.residentMobile || '—'}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-[#0B1B3B]">
                      {formatTaka(r.totalAmount)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-red-700">
                      {formatTaka(r.balanceDue)}
                    </td>
                    <td className={`py-3 px-4 text-xs ${statusTextClass(r.status)}`}>
                      {r.status}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            r.id &&
                            setActiveModal({ receiptId: r.id, mode: 'view' })
                          }
                          className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-[#0B1B3B] hover:bg-slate-100 inline-flex items-center gap-1"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          <span>{lang === 'bn' ? 'দেখুন' : 'Open'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => downloadReceiptPdf(r)}
                          title={t.receipts.downloadPdf}
                          className="rounded-lg border border-slate-200 p-1.5 text-[#0B1B3B] hover:bg-slate-100"
                        >
                          <Download className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            shareReceiptPdfViaWhatsApp({
                              receipt: r,
                              lang,
                              actor: currentUser,
                            })
                          }
                          title={`${t.receipts.whatsapp} (PDF)`}
                          className="rounded-lg border border-emerald-200 bg-emerald-50 p-1.5 text-emerald-800 hover:bg-emerald-100"
                        >
                          <MessageSquare className="h-3.5 w-3.5" />
                        </button>
                        {r.balanceDue > 0 && (
                          <button
                            type="button"
                            onClick={() =>
                              r.id &&
                              setActiveModal({ receiptId: r.id, mode: 'payment' })
                            }
                            className="rounded-lg bg-emerald-700 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 inline-flex items-center gap-1"
                          >
                            <Wallet className="h-3.5 w-3.5" />
                            <span>{lang === 'bn' ? 'জমা' : 'Pay'}</span>
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Mobile Cards */}
      <div className="md:hidden space-y-3">
        {filtered.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-500">
            {t.common.noData}
          </div>
        ) : (
          filtered.map((r) => (
            <div
              key={r.id}
              className="rounded-xl border border-slate-200 bg-white p-4 space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="font-mono text-xs font-bold text-[#0B1B3B]">
                    {r.receiptNumber}
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5">
                    {t.common.flat} {r.flatNumber} ·{' '}
                    {r.type === 'service_charge'
                      ? t.common.serviceCharge
                      : t.common.rent}{' '}
                    · {formatMonth(r.billingMonth, lang)}
                  </div>
                </div>
                <span className={`text-xs ${statusTextClass(r.status)}`}>
                  {r.status}
                </span>
              </div>

              <div className="flex items-center justify-between border-t border-slate-100 pt-2.5 text-xs">
                <div>
                  <div className="font-semibold text-[#0B1B3B]">
                    {r.residentName}
                  </div>
                  <div className="text-slate-500 font-mono">
                    {t.receipts.total}: {formatTaka(r.totalAmount)} ·{' '}
                    {t.receipts.balance}: {formatTaka(r.balanceDue)}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() =>
                    r.id && setActiveModal({ receiptId: r.id, mode: 'view' })
                  }
                  className="flex-1 rounded-lg border border-slate-300 py-2 text-xs font-semibold text-[#0B1B3B] min-h-[40px]"
                >
                  {t.receipts.viewPdf}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    shareReceiptPdfViaWhatsApp({
                      receipt: r,
                      lang,
                      actor: currentUser,
                    })
                  }
                  className="rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 min-h-[40px] inline-flex items-center gap-1"
                >
                  <MessageSquare className="h-3.5 w-3.5" />
                  <span>PDF</span>
                </button>
                {r.balanceDue > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      r.id && setActiveModal({ receiptId: r.id, mode: 'payment' })
                    }
                    className="flex-1 rounded-lg bg-emerald-700 py-2 text-xs font-semibold text-white min-h-[40px]"
                  >
                    {t.receipts.recordPayment}
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>

      {activeReceipt && (
        <ReceiptDetailModal
          receipt={activeReceipt}
          payments={payments}
          lang={lang}
          currentUser={currentUser}
          initialMode={activeModal?.mode}
          onClose={() => setActiveModal(null)}
        />
      )}
    </div>
  );
};
