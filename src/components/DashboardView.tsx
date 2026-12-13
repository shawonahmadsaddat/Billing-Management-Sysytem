import React from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Building,
  Download,
  FileText,
  ReceiptText,
  Wallet,
} from 'lucide-react';
import { useT } from '../i18n/translations';
import type {
  ActiveTab,
  AuditLog,
  Flat,
  Language,
  Receipt,
  ServiceExpense,
} from '../types';
import { formatDateTime, formatMonth, formatTaka } from '../utils/format';

interface DashboardViewProps {
  lang: Language;
  selectedMonth: string;
  onMonthChange: (m: string) => void;
  flats: Flat[];
  receipts: Receipt[];
  expenses: ServiceExpense[];
  auditLogs: AuditLog[];
  lastBackupAt: string;
  onNavigate: (tab: ActiveTab) => void;
  onExportBackup: () => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  lang,
  selectedMonth,
  onMonthChange,
  flats,
  receipts,
  expenses,
  auditLogs,
  lastBackupAt,
  onNavigate,
  onExportBackup,
}) => {
  const t = useT(lang);

  const monthReceipts = receipts.filter((r) => r.billingMonth === selectedMonth);
  const monthExpenses = expenses.filter((e) => e.billingMonth === selectedMonth);

  const scReceipts = monthReceipts.filter((r) => r.type === 'service_charge');
  const rentReceipts = monthReceipts.filter((r) => r.type === 'rent');

  const totalBilled = monthReceipts.reduce((s, r) => s + r.totalAmount, 0);
  const totalCollected = monthReceipts.reduce((s, r) => s + r.paidAmount, 0);
  const totalOutstanding = monthReceipts.reduce((s, r) => s + r.balanceDue, 0);
  const totalExpense = monthExpenses.reduce((s, e) => s + e.amount, 0);

  const rentBilled = rentReceipts.reduce((s, r) => s + r.totalAmount, 0);
  const rentCollected = rentReceipts.reduce((s, r) => s + r.paidAmount, 0);
  const scBilled = scReceipts.reduce((s, r) => s + r.totalAmount, 0);
  const scCollected = scReceipts.reduce((s, r) => s + r.paidAmount, 0);

  const tenantCount = flats.filter((f) => f.occupancyStatus === 'Tenant').length;
  const ownerCount = flats.filter((f) => f.occupancyStatus === 'Owner').length;
  const vacantCount = flats.filter((f) => f.occupancyStatus === 'Vacant').length;

  const isBackupStale = (() => {
    if (!lastBackupAt) return true;
    const diffDays =
      (Date.now() - new Date(lastBackupAt).getTime()) / (1000 * 60 * 60 * 24);
    return diffDays >= 7;
  })();

  const recentLogs = auditLogs.slice(0, 6);

  return (
    <div className="space-y-6">
      {/* Header & Month Selector */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-[#0B1B3B]">
            {t.nav.dashboard}
          </h1>
          <p className="mt-0.5 text-xs sm:text-sm text-slate-500">
            {formatMonth(selectedMonth, lang)} · {flats.length}{' '}
            {t.service.flatsUnit} · {ownerCount} {t.common.owner} · {tenantCount}{' '}
            {t.common.tenant} · {vacantCount} {t.common.vacant}
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <label
            htmlFor="dash-month"
            className="text-xs font-semibold text-slate-600 whitespace-nowrap"
          >
            {t.common.month}
          </label>
          <input
            id="dash-month"
            type="month"
            value={selectedMonth}
            onChange={(e) => onMonthChange(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-mono text-[#0B1B3B] focus:border-[#0B1B3B] focus:outline-none min-h-[42px]"
          />
        </div>
      </div>

      {/* Backup Warning */}
      {isBackupStale && (
        <div className="rounded-xl border border-[#C99A2E]/60 bg-[#FAF3DF] p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-start gap-3">
            <AlertTriangle className="h-5 w-5 text-[#9E7214] shrink-0 mt-0.5" />
            <div>
              <h2 className="text-sm font-bold text-[#0B1B3B]">
                {t.backupBanner.title}
              </h2>
              <p className="mt-0.5 text-xs text-slate-700 leading-relaxed">
                {t.backupBanner.desc}{' '}
                <span className="font-semibold">
                  {t.backupBanner.lastBackup}{' '}
                  {lastBackupAt ? formatDateTime(lastBackupAt) : t.backupBanner.never}
                </span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onExportBackup}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#0B1B3B] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#102652] transition-colors whitespace-nowrap shrink-0 min-h-[42px]"
          >
            <Download className="h-4 w-4 text-[#DFB74E]" />
            <span>{t.backupBanner.exportNow}</span>
          </button>
        </div>
      )}

      {/* 4 KPI Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>{t.kpi.totalBilled}</span>
            <FileText className="h-4 w-4 text-[#0B1B3B]" />
          </div>
          <div className="mt-2 text-2xl font-bold font-mono tabular-nums text-[#0B1B3B]">
            {formatTaka(totalBilled)}
          </div>
          <div className="mt-1.5 text-xs text-slate-500 tabular-nums">
            {monthReceipts.length}{' '}
            {lang === 'bn' ? 'টি রসিদ ইস্যু হয়েছে' : 'receipts issued'}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>{t.kpi.totalCollected}</span>
            <Wallet className="h-4 w-4 text-emerald-700" />
          </div>
          <div className="mt-2 text-2xl font-bold font-mono tabular-nums text-emerald-700">
            {formatTaka(totalCollected)}
          </div>
          <div className="mt-1.5 text-xs text-slate-500 tabular-nums">
            {totalBilled > 0
              ? `${Math.round((totalCollected / totalBilled) * 100)}% ${
                  lang === 'bn' ? 'আদায়' : 'collected'
                }`
              : lang === 'bn'
              ? 'কোনো বিল নেই'
              : 'No bills yet'}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>{t.kpi.outstandingDues}</span>
            <ReceiptText className="h-4 w-4 text-red-700" />
          </div>
          <div className="mt-2 text-2xl font-bold font-mono tabular-nums text-red-700">
            {formatTaka(totalOutstanding)}
          </div>
          <div className="mt-1.5 text-xs text-slate-500 tabular-nums">
            {monthReceipts.filter((r) => r.balanceDue > 0).length}{' '}
            {lang === 'bn' ? 'টি বকেয়া রসিদ' : 'unpaid/partial bills'}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>{t.kpi.monthlyExpenses}</span>
            <Building className="h-4 w-4 text-[#9E7214]" />
          </div>
          <div className="mt-2 text-2xl font-bold font-mono tabular-nums text-[#0B1B3B]">
            {formatTaka(totalExpense)}
          </div>
          <div className="mt-1.5 text-xs text-slate-500 tabular-nums">
            {monthExpenses.length}{' '}
            {lang === 'bn' ? 'টি খরচের খাত' : 'expense categories'}
          </div>
        </div>
      </div>

      {/* Separate Collection Trackers + Quick Actions */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-6 space-y-5">
          <h2 className="text-base font-bold text-[#0B1B3B]">
            {lang === 'bn'
              ? 'ভাড়া ও সার্ভিস চার্জ আলাদা হিসাব'
              : 'Separate Rent & Service Charge Tracking'}
          </h2>

          {/* Service Charge Progress */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-sm">
              <span className="font-semibold text-[#0B1B3B]">
                {t.kpi.serviceCollection}
              </span>
              <span className="font-mono tabular-nums text-slate-700">
                {formatTaka(scCollected)} / {formatTaka(scBilled)}
              </span>
            </div>
            <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
              <div
                className="h-full bg-[#0B1B3B] transition-all"
                style={{
                  width: `${
                    scBilled > 0 ? Math.min(100, (scCollected / scBilled) * 100) : 0
                  }%`,
                }}
              />
            </div>
            <div className="text-xs text-slate-500">
              {scReceipts.length} / {flats.length}{' '}
              {lang === 'bn' ? 'টি ফ্ল্যাটে সার্ভিস চার্জ ইস্যু' : 'flats billed'}
            </div>
          </div>

          <div className="border-t border-slate-100 pt-5 space-y-2">
            <div className="flex items-center justify-between text-sm">
              <span className="font-semibold text-[#0B1B3B]">
                {t.kpi.rentCollection}
              </span>
              <span className="font-mono tabular-nums text-slate-700">
                {formatTaka(rentCollected)} / {formatTaka(rentBilled)}
              </span>
            </div>
            <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
              <div
                className="h-full bg-[#C99A2E] transition-all"
                style={{
                  width: `${
                    rentBilled > 0
                      ? Math.min(100, (rentCollected / rentBilled) * 100)
                      : 0
                  }%`,
                }}
              />
            </div>
            <div className="text-xs text-slate-500">
              {rentReceipts.length} / {tenantCount}{' '}
              {lang === 'bn'
                ? 'টি ভাড়াটিয়া ফ্ল্যাটে ভাড়া ইস্যু'
                : 'tenant flats billed'}
            </div>
          </div>

          {/* Quick Actions */}
          <div className="border-t border-slate-100 pt-5 flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() => onNavigate('service_charge')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B1B3B] px-3.5 py-2.5 text-xs font-semibold text-white hover:bg-[#102652] min-h-[42px]"
            >
              <span>{t.nav.service_charge}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('rent')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-semibold text-[#0B1B3B] hover:bg-slate-50 min-h-[42px]"
            >
              <span>{t.nav.rent}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('receipts')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-semibold text-[#0B1B3B] hover:bg-slate-50 min-h-[42px]"
            >
              <span>{t.nav.receipts}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Recent Audit Trail */}
        <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-6">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-[#0B1B3B]">
              {t.reports.auditHistory}
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('reports')}
              className="text-xs font-semibold text-[#9E7214] hover:underline"
            >
              {lang === 'bn' ? 'সব দেখুন' : 'View All'}
            </button>
          </div>

          <div className="mt-4 divide-y divide-slate-100">
            {recentLogs.length === 0 ? (
              <p className="py-6 text-xs text-slate-500">{t.common.noData}</p>
            ) : (
              recentLogs.map((log) => (
                <div key={log.id} className="py-3 first:pt-0 last:pb-0">
                  <p className="text-xs font-medium text-[#0B1B3B] leading-snug">
                    {log.summary}
                  </p>
                  <p className="mt-1 text-[11px] text-slate-500">
                    {log.performedBy} · {formatDateTime(log.createdAt)}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
