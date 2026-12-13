import React, { useMemo, useState } from 'react';
import { CheckCircle2, FilePlus2, ReceiptText } from 'lucide-react';
import {
  addAuditLog,
  db,
  generateAllRentBillsForMonth,
  generateRentBillForFlat,
} from '../db/database';
import { useT } from '../i18n/translations';
import type { AppUser, Flat, Language, Receipt } from '../types';
import { formatMonth, formatTaka } from '../utils/format';

interface RentViewProps {
  lang: Language;
  selectedMonth: string;
  onMonthChange: (m: string) => void;
  flats: Flat[];
  receipts: Receipt[];
  currentUser: AppUser;
  onNavigateReceipts: () => void;
}

export const RentView: React.FC<RentViewProps> = ({
  lang,
  selectedMonth,
  onMonthChange,
  flats,
  receipts,
  currentUser,
  onNavigateReceipts,
}) => {
  const t = useT(lang);
  const [rentDrafts, setRentDrafts] = useState<Record<number, string>>({});
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const tenantFlats = useMemo(
    () => flats.filter((f) => f.occupancyStatus === 'Tenant'),
    [flats]
  );

  const otherFlats = useMemo(
    () => flats.filter((f) => f.occupancyStatus !== 'Tenant'),
    [flats]
  );

  const monthRentReceipts = useMemo(
    () =>
      receipts.filter(
        (r) => r.type === 'rent' && r.billingMonth === selectedMonth
      ),
    [receipts, selectedMonth]
  );

  const receiptByFlat = useMemo(() => {
    const map = new Map<string, Receipt>();
    for (const r of monthRentReceipts) {
      map.set(r.flatNumber, r);
    }
    return map;
  }, [monthRentReceipts]);

  const handleSaveRentAmount = async (flat: Flat) => {
    if (!flat.id) return;
    const raw = rentDrafts[flat.id];
    if (raw === undefined) return;
    const val = Math.max(0, Number(raw) || 0);
    await db.transaction('rw', db.flats, db.auditLogs, async () => {
      await db.flats.update(flat.id!, {
        monthlyRent: val,
        updatedAt: new Date().toISOString(),
      });
      await addAuditLog({
        entityType: 'flat',
        entityId: flat.flatNumber,
        summary: `Updated monthly rent for Flat ${flat.flatNumber}: ৳${flat.monthlyRent} -> ৳${val}`,
        reason: 'Monthly rent adjustment',
        performedBy: currentUser.username,
        role: currentUser.role,
      });
    });
    setRentDrafts((prev) => {
      const copy = { ...prev };
      delete copy[flat.id!];
      return copy;
    });
  };

  const handleGenerateSingle = async (flat: Flat) => {
    setStatusMessage(null);
    setBusy(true);
    try {
      const res = await generateRentBillForFlat({
        flat,
        billingMonth: selectedMonth,
        actor: currentUser,
      });
      if (res.created) {
        setStatusMessage(
          lang === 'bn'
            ? `ফ্ল্যাট ${flat.flatNumber}-এর ভাড়ার রসিদ (${res.receiptNumber}) তৈরি হয়েছে।`
            : `Generated rent receipt ${res.receiptNumber} for Flat ${flat.flatNumber}.`
        );
      } else {
        setStatusMessage(
          lang === 'bn'
            ? `এই মাসের জন্য ফ্ল্যাট ${flat.flatNumber}-এর রসিদ (${res.receiptNumber}) ইতিমধ্যে তৈরি আছে।`
            : `Receipt ${res.receiptNumber} already exists for Flat ${flat.flatNumber} in ${formatMonth(selectedMonth, 'en')}.`
        );
      }
    } catch {
      setStatusMessage(t.rent.zeroRentWarning);
    } finally {
      setBusy(false);
    }
  };

  const handleGenerateAll = async () => {
    setStatusMessage(null);
    setBusy(true);
    try {
      const res = await generateAllRentBillsForMonth({
        billingMonth: selectedMonth,
        actor: currentUser,
      });
      setStatusMessage(
        lang === 'bn'
          ? `${res.created} টি ভাড়ার রসিদ তৈরি হয়েছে (${res.skipped} টি আগে থেকেই ছিল, ${res.zeroRentSkipped} টি ভাড়া শূন্য থাকায় বাদ)।`
          : `Generated ${res.created} rent receipts (${res.skipped} already existed, ${res.zeroRentSkipped} skipped with ৳0 rent).`
      );
    } finally {
      setBusy(false);
    }
  };

  const totalExpectedRent = tenantFlats.reduce(
    (s, f) => s + Number(f.monthlyRent || 0),
    0
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-[#0B1B3B]">
            {t.nav.rent}
          </h1>
          <p className="mt-0.5 text-xs sm:text-sm text-slate-500">
            {lang === 'bn'
              ? 'সার্ভিস চার্জ থেকে সম্পূর্ণ আলাদা মাসিক বাড়ি ভাড়া বিলিং'
              : 'Dedicated monthly rent billing kept strictly separate from service charge'}
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <label
            htmlFor="rent-month"
            className="text-xs font-semibold text-slate-600 whitespace-nowrap"
          >
            {t.common.month}
          </label>
          <input
            id="rent-month"
            type="month"
            value={selectedMonth}
            onChange={(e) => {
              onMonthChange(e.target.value);
              setStatusMessage(null);
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-mono text-[#0B1B3B] min-h-[42px]"
          />
        </div>
      </div>

      {/* Top Action Bar */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="space-y-1">
          <div className="text-xs font-semibold text-slate-500">
            {t.rent.tenantFlatsTitle}
          </div>
          <div className="text-lg font-bold text-[#0B1B3B] tabular-nums">
            {tenantFlats.length} {t.service.flatsUnit} ·{' '}
            <span className="font-mono text-[#9E7214]">
              {formatTaka(totalExpectedRent)}
            </span>{' '}
            <span className="text-xs font-normal text-slate-500">
              ({monthRentReceipts.length}/{tenantFlats.length}{' '}
              {lang === 'bn' ? 'রসিদ ইস্যু' : 'issued'})
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={handleGenerateAll}
          disabled={busy || tenantFlats.length === 0}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#0B1B3B] px-5 py-3 text-xs sm:text-sm font-semibold text-white hover:bg-[#102652] disabled:opacity-50 min-h-[46px] whitespace-nowrap shrink-0"
        >
          <FilePlus2 className="h-4 w-4 text-[#DFB74E]" />
          <span>{t.rent.generateAll}</span>
        </button>
      </div>

      {statusMessage && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-900 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{statusMessage}</span>
          </div>
          <button
            type="button"
            onClick={onNavigateReceipts}
            className="font-bold underline whitespace-nowrap"
          >
            {t.nav.receipts}
          </button>
        </div>
      )}

      {/* Tenant Flats List */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4">{t.common.flat}</th>
                <th className="py-3 px-4">{t.common.tenant}</th>
                <th className="py-3 px-4">{t.flats.monthlyRent} (৳)</th>
                <th className="py-3 px-4">{t.common.status}</th>
                <th className="py-3 px-4 text-right">{t.common.actions}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {tenantFlats.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-500">
                    {t.common.noData}
                  </td>
                </tr>
              ) : (
                tenantFlats.map((flat) => {
                  const existing = receiptByFlat.get(flat.flatNumber);
                  const draftVal =
                    flat.id !== undefined ? rentDrafts[flat.id] : undefined;
                  const displayVal =
                    draftVal !== undefined
                      ? draftVal
                      : String(flat.monthlyRent || 0);

                  return (
                    <tr key={flat.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-mono font-bold text-[#0B1B3B] whitespace-nowrap">
                        {flat.flatNumber}
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-medium text-[#0B1B3B]">
                          {flat.tenantName || flat.ownerName}
                        </div>
                        <div className="text-xs font-mono text-slate-500">
                          {flat.tenantMobile || flat.ownerMobile || '—'}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2">
                          <input
                            type="number"
                            min={0}
                            step="100"
                            value={displayVal}
                            onChange={(e) =>
                              flat.id &&
                              setRentDrafts((prev) => ({
                                ...prev,
                                [flat.id!]: e.target.value,
                              }))
                            }
                            className="w-28 rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm font-mono text-[#0B1B3B]"
                          />
                          {draftVal !== undefined && (
                            <button
                              type="button"
                              onClick={() => handleSaveRentAmount(flat)}
                              className="rounded-lg bg-[#C99A2E] px-2.5 py-1.5 text-xs font-bold text-[#0B1B3B]"
                            >
                              {t.common.save}
                            </button>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-xs">
                        {existing ? (
                          <span className="font-mono font-semibold text-emerald-700">
                            {existing.receiptNumber} · {existing.status}
                          </span>
                        ) : (
                          <span className="text-slate-500">{t.rent.pending}</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right">
                        {existing ? (
                          <button
                            type="button"
                            onClick={onNavigateReceipts}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-[#0B1B3B] hover:bg-slate-100"
                          >
                            <ReceiptText className="h-3.5 w-3.5" />
                            <span>{t.rent.alreadyGenerated}</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={busy || !flat.monthlyRent}
                            onClick={() => handleGenerateSingle(flat)}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B1B3B] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#102652] disabled:opacity-40"
                          >
                            <FilePlus2 className="h-3.5 w-3.5 text-[#DFB74E]" />
                            <span>{t.rent.generateOne}</span>
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Non-tenant summary */}
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="text-sm font-bold text-[#0B1B3B]">
          {t.rent.nonTenantTitle} ({otherFlats.length})
        </h2>
        <p className="mt-1.5 text-xs text-slate-600 leading-relaxed font-mono">
          {otherFlats.map((f) => `${f.flatNumber} (${f.occupancyStatus})`).join(' · ')}
        </p>
      </div>
    </div>
  );
};
