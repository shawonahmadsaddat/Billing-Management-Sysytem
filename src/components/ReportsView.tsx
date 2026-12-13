import React, { useMemo, useState } from 'react';
import { Download, FileSpreadsheet } from 'lucide-react';
import { useT } from '../i18n/translations';
import type {
  AuditLog,
  Language,
  Receipt,
  ServiceExpense,
} from '../types';
import {
  downloadFile,
  escapeCsvCell,
  formatDateTime,
  formatMonth,
  formatTaka,
} from '../utils/format';
import { exportMonthlyReportPdf } from '../utils/pdfGenerator';

interface ReportsViewProps {
  lang: Language;
  selectedMonth: string;
  onMonthChange: (m: string) => void;
  receipts: Receipt[];
  expenses: ServiceExpense[];
  auditLogs: AuditLog[];
}

export const ReportsView: React.FC<ReportsViewProps> = ({
  lang,
  selectedMonth,
  onMonthChange,
  receipts,
  expenses,
  auditLogs,
}) => {
  const t = useT(lang);
  const [subTab, setSubTab] = useState<'financial' | 'audit'>('financial');

  const monthReceipts = useMemo(
    () => receipts.filter((r) => r.billingMonth === selectedMonth),
    [receipts, selectedMonth]
  );

  const monthExpenses = useMemo(
    () => expenses.filter((e) => e.billingMonth === selectedMonth),
    [expenses, selectedMonth]
  );

  const scReceipts = monthReceipts.filter((r) => r.type === 'service_charge');
  const rentReceipts = monthReceipts.filter((r) => r.type === 'rent');

  const totalExpense = monthExpenses.reduce((s, e) => s + e.amount, 0);
  const scBilled = scReceipts.reduce((s, r) => s + r.totalAmount, 0);
  const scCollected = scReceipts.reduce((s, r) => s + r.paidAmount, 0);
  const rentBilled = rentReceipts.reduce((s, r) => s + r.totalAmount, 0);
  const rentCollected = rentReceipts.reduce((s, r) => s + r.paidAmount, 0);
  const totalCollected = scCollected + rentCollected;
  const totalOutstanding = monthReceipts.reduce((s, r) => s + r.balanceDue, 0);

  const outstandingReceipts = monthReceipts.filter((r) => r.balanceDue > 0);

  const handleExportMonthlyCsv = () => {
    const headers = [
      'ReceiptNumber',
      'Type',
      'BillingMonth',
      'FlatNumber',
      'ResidentName',
      'ResidentMobile',
      'TotalAmount_BDT',
      'PaidAmount_BDT',
      'BalanceDue_BDT',
      'Status',
      'PaymentDate',
      'PaymentMethod',
    ];
    const rows = monthReceipts.map((r) =>
      [
        r.receiptNumber,
        r.type,
        r.billingMonth,
        r.flatNumber,
        r.residentName,
        r.residentMobile,
        r.totalAmount,
        r.paidAmount,
        r.balanceDue,
        r.status,
        r.paymentDate,
        r.paymentMethod,
      ]
        .map(escapeCsvCell)
        .join(',')
    );
    const csv = [headers.join(','), ...rows].join('\n');
    downloadFile(csv, `AMP-Monthly-Report-${selectedMonth}.csv`, 'text/csv;charset=utf-8;');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-[#0B1B3B]">
            {t.nav.reports}
          </h1>
          <p className="mt-0.5 text-xs sm:text-sm text-slate-500">
            {formatMonth(selectedMonth, lang)} ·{' '}
            {lang === 'bn'
              ? 'আয়-ব্যয় রিপোর্ট, বকেয়া তালিকা ও অডিট ইতিহাস'
              : 'Income, expenses, collections, outstanding dues & audit history'}
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <input
            type="month"
            value={selectedMonth}
            onChange={(e) => onMonthChange(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-mono text-[#0B1B3B] min-h-[42px]"
          />
        </div>
      </div>

      {/* Sub-navigation Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-xl">
          <button
            type="button"
            onClick={() => setSubTab('financial')}
            className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors ${
              subTab === 'financial'
                ? 'bg-[#0B1B3B] text-white'
                : 'text-slate-600 hover:text-[#0B1B3B]'
            }`}
          >
            {t.reports.monthlySummary}
          </button>
          <button
            type="button"
            onClick={() => setSubTab('audit')}
            className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors ${
              subTab === 'audit'
                ? 'bg-[#0B1B3B] text-white'
                : 'text-slate-600 hover:text-[#0B1B3B]'
            }`}
          >
            {t.reports.auditHistory} ({auditLogs.length})
          </button>
        </div>

        {subTab === 'financial' && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() =>
                exportMonthlyReportPdf({
                  billingMonth: selectedMonth,
                  receipts: monthReceipts,
                  expenses: monthExpenses,
                })
              }
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B1B3B] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#102652] min-h-[40px]"
            >
              <Download className="h-3.5 w-3.5 text-[#DFB74E]" />
              <span>{t.reports.exportPdf}</span>
            </button>
            <button
              type="button"
              onClick={handleExportMonthlyCsv}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-[#0B1B3B] hover:bg-slate-50 min-h-[40px]"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              <span>{t.reports.exportCsv}</span>
            </button>
          </div>
        )}
      </div>

      {subTab === 'financial' ? (
        <div className="space-y-6">
          {/* Summary Table */}
          <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="border-b border-slate-200 bg-slate-50 px-5 py-3.5 text-sm font-bold text-[#0B1B3B]">
              {t.reports.monthlySummary} — {formatMonth(selectedMonth, lang)}
            </div>
            <div className="divide-y divide-slate-100 text-sm">
              <div className="px-5 py-3.5 flex items-center justify-between">
                <span className="text-slate-600">{t.kpi.monthlyExpenses}</span>
                <span className="font-mono tabular-nums font-bold text-[#0B1B3B]">
                  {formatTaka(totalExpense)}
                </span>
              </div>
              <div className="px-5 py-3.5 flex items-center justify-between">
                <span className="text-slate-600">
                  {t.common.serviceCharge} ({lang === 'bn' ? 'বিলকৃত' : 'Billed'})
                </span>
                <span className="font-mono tabular-nums font-semibold text-[#0B1B3B]">
                  {formatTaka(scBilled)}
                </span>
              </div>
              <div className="px-5 py-3.5 flex items-center justify-between">
                <span className="text-slate-600">{t.kpi.serviceCollection}</span>
                <span className="font-mono tabular-nums font-bold text-emerald-700">
                  {formatTaka(scCollected)}
                </span>
              </div>
              <div className="px-5 py-3.5 flex items-center justify-between">
                <span className="text-slate-600">
                  {t.common.rent} ({lang === 'bn' ? 'বিলকৃত' : 'Billed'})
                </span>
                <span className="font-mono tabular-nums font-semibold text-[#0B1B3B]">
                  {formatTaka(rentBilled)}
                </span>
              </div>
              <div className="px-5 py-3.5 flex items-center justify-between">
                <span className="text-slate-600">{t.kpi.rentCollection}</span>
                <span className="font-mono tabular-nums font-bold text-emerald-700">
                  {formatTaka(rentCollected)}
                </span>
              </div>
              <div className="px-5 py-4 flex items-center justify-between bg-[#FAF3DF]/50">
                <span className="font-bold text-[#0B1B3B]">
                  {t.kpi.totalCollected}
                </span>
                <span className="font-mono tabular-nums font-bold text-base text-emerald-800">
                  {formatTaka(totalCollected)}
                </span>
              </div>
              <div className="px-5 py-4 flex items-center justify-between bg-red-50/40">
                <span className="font-bold text-[#0B1B3B]">
                  {t.kpi.outstandingDues}
                </span>
                <span className="font-mono tabular-nums font-bold text-base text-red-700">
                  {formatTaka(totalOutstanding)}
                </span>
              </div>
            </div>
          </div>

          {/* Outstanding Dues Breakdown */}
          <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="border-b border-slate-200 bg-slate-50 px-5 py-3.5 text-sm font-bold text-[#0B1B3B]">
              {t.reports.outstandingByFlat} ({outstandingReceipts.length})
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-semibold text-slate-600">
                    <th className="py-3 px-4">{t.common.flat}</th>
                    <th className="py-3 px-4">{t.receipts.receiptNo}</th>
                    <th className="py-3 px-4">{t.receipts.resident}</th>
                    <th className="py-3 px-4">{t.common.status}</th>
                    <th className="py-3 px-4 text-right">{t.receipts.balance}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {outstandingReceipts.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-slate-500">
                        {lang === 'bn'
                          ? 'এই মাসে কোনো বকেয়া নেই।'
                          : 'Zero outstanding dues for this month.'}
                      </td>
                    </tr>
                  ) : (
                    outstandingReceipts.map((r) => (
                      <tr key={r.id}>
                        <td className="py-3 px-4 font-mono font-bold text-[#0B1B3B]">
                          {r.flatNumber}
                        </td>
                        <td className="py-3 px-4 font-mono text-xs text-slate-700">
                          {r.receiptNumber}
                        </td>
                        <td className="py-3 px-4 text-[#0B1B3B]">
                          {r.residentName}
                        </td>
                        <td className="py-3 px-4 text-xs font-semibold text-red-700">
                          {r.status}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums font-bold text-red-700">
                          {formatTaka(r.balanceDue)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : (
        /* Audit History Table */
        <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="divide-y divide-slate-100">
            {auditLogs.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">
                {t.common.noData}
              </div>
            ) : (
              auditLogs.map((log) => (
                <div
                  key={log.id}
                  className="p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2"
                >
                  <div>
                    <div className="text-sm font-semibold text-[#0B1B3B]">
                      {log.summary}
                    </div>
                    <div className="mt-0.5 text-xs text-slate-500">
                      {log.entityType.toUpperCase()} · {log.entityId} ·{' '}
                      {log.reason}
                    </div>
                  </div>
                  <div className="text-xs text-slate-500 sm:text-right shrink-0">
                    <div className="font-semibold text-[#0B1B3B]">
                      {log.performedBy} ({log.role})
                    </div>
                    <div className="font-mono">{formatDateTime(log.createdAt)}</div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};
