import React, { useMemo, useState } from 'react';
import { Edit3, Search, X } from 'lucide-react';
import { addAuditLog, db } from '../db/database';
import { useT } from '../i18n/translations';
import type { AppUser, Flat, Language, OccupancyStatus } from '../types';
import { formatTaka } from '../utils/format';

interface FlatsViewProps {
  lang: Language;
  flats: Flat[];
  currentUser: AppUser;
}

export const FlatsView: React.FC<FlatsViewProps> = ({
  lang,
  flats,
  currentUser,
}) => {
  const t = useT(lang);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | OccupancyStatus>('All');
  const [editingFlat, setEditingFlat] = useState<Flat | null>(null);
  const [formState, setFormState] = useState<{
    occupancyStatus: OccupancyStatus;
    ownerName: string;
    ownerMobile: string;
    tenantName: string;
    tenantMobile: string;
    monthlyRent: string;
  }>({
    occupancyStatus: 'Owner',
    ownerName: '',
    ownerMobile: '',
    tenantName: '',
    tenantMobile: '',
    monthlyRent: '0',
  });
  const [saving, setSaving] = useState(false);

  const filteredFlats = useMemo(() => {
    const q = search.trim().toLowerCase();
    return flats.filter((f) => {
      if (statusFilter !== 'All' && f.occupancyStatus !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        f.flatNumber.toLowerCase().includes(q) ||
        f.ownerName.toLowerCase().includes(q) ||
        f.ownerMobile.toLowerCase().includes(q) ||
        f.tenantName.toLowerCase().includes(q) ||
        f.tenantMobile.toLowerCase().includes(q)
      );
    });
  }, [flats, search, statusFilter]);

  const openEdit = (flat: Flat) => {
    setEditingFlat(flat);
    setFormState({
      occupancyStatus: flat.occupancyStatus,
      ownerName: flat.ownerName,
      ownerMobile: flat.ownerMobile,
      tenantName: flat.tenantName,
      tenantMobile: flat.tenantMobile,
      monthlyRent: String(flat.monthlyRent || 0),
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingFlat?.id) return;
    setSaving(true);
    try {
      const rentNum = Math.max(0, Number(formState.monthlyRent) || 0);
      const now = new Date().toISOString();
      await db.transaction('rw', db.flats, db.auditLogs, async () => {
        await db.flats.update(editingFlat.id!, {
          occupancyStatus: formState.occupancyStatus,
          ownerName: formState.ownerName.trim(),
          ownerMobile: formState.ownerMobile.trim(),
          tenantName:
            formState.occupancyStatus === 'Tenant'
              ? formState.tenantName.trim()
              : '',
          tenantMobile:
            formState.occupancyStatus === 'Tenant'
              ? formState.tenantMobile.trim()
              : '',
          monthlyRent: formState.occupancyStatus === 'Tenant' ? rentNum : 0,
          updatedAt: now,
        });

        await addAuditLog({
          entityType: 'flat',
          entityId: editingFlat.flatNumber,
          summary: `Updated Flat ${editingFlat.flatNumber} (${formState.occupancyStatus}, Rent: ৳${
            formState.occupancyStatus === 'Tenant' ? rentNum : 0
          })`,
          reason: 'Flat profile updated',
          performedBy: currentUser.username,
          role: currentUser.role,
        });
      });
      setEditingFlat(null);
    } finally {
      setSaving(false);
    }
  };

  const statusLabel = (s: OccupancyStatus) => {
    if (s === 'Owner') return t.common.owner;
    if (s === 'Tenant') return t.common.tenant;
    return t.common.vacant;
  };

  const statusTextColor = (s: OccupancyStatus) => {
    if (s === 'Owner') return 'text-[#0B1B3B] font-semibold';
    if (s === 'Tenant') return 'text-emerald-700 font-semibold';
    return 'text-amber-700 font-semibold';
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-[#0B1B3B]">
            {t.nav.flats}
          </h1>
          <p className="mt-0.5 text-xs sm:text-sm text-slate-500">
            {lang === 'bn'
              ? '৩৬টি ফ্ল্যাটের মালিক, ভাড়াটিয়া ও মাসিক ভাড়ার তথ্য'
              : 'Manage all 36 apartment units, owners, tenants, and monthly rent'}
          </p>
        </div>
      </div>

      {/* Search & Filter Toolbar */}
      <div className="flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t.flats.searchPlaceholder}
            className="w-full rounded-xl border border-slate-300 bg-white pl-10 pr-4 py-2.5 text-sm text-[#0B1B3B] focus:border-[#0B1B3B] focus:outline-none min-h-[44px]"
          />
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl overflow-x-auto">
          {(['All', 'Owner', 'Tenant', 'Vacant'] as const).map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => setStatusFilter(status)}
              className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 min-h-[36px] ${
                statusFilter === status
                  ? 'bg-[#0B1B3B] text-white'
                  : 'text-slate-600 hover:text-[#0B1B3B]'
              }`}
            >
              {status === 'All' ? t.common.all : statusLabel(status)}
            </button>
          ))}
        </div>
      </div>

      {/* Desktop Table */}
      <div className="hidden md:block rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4">{t.common.flat}</th>
                <th className="py-3 px-4">{t.flats.occupancy}</th>
                <th className="py-3 px-4">{t.flats.ownerInfo}</th>
                <th className="py-3 px-4">{t.flats.tenantInfo}</th>
                <th className="py-3 px-4 text-right">{t.flats.monthlyRent}</th>
                <th className="py-3 px-4 text-right">{t.common.actions}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filteredFlats.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-500">
                    {t.common.noData}
                  </td>
                </tr>
              ) : (
                filteredFlats.map((flat) => (
                  <tr key={flat.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-mono font-bold text-[#0B1B3B] whitespace-nowrap">
                      {flat.flatNumber}{' '}
                      <span className="text-xs font-sans font-normal text-slate-400">
                        · F{flat.floor}
                      </span>
                    </td>
                    <td className={`py-3 px-4 text-xs ${statusTextColor(flat.occupancyStatus)}`}>
                      {statusLabel(flat.occupancyStatus)}
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-medium text-[#0B1B3B]">
                        {flat.ownerName || '—'}
                      </div>
                      <div className="text-xs font-mono text-slate-500">
                        {flat.ownerMobile || '—'}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      {flat.occupancyStatus === 'Tenant' ? (
                        <>
                          <div className="font-medium text-[#0B1B3B]">
                            {flat.tenantName || '—'}
                          </div>
                          <div className="text-xs font-mono text-slate-500">
                            {flat.tenantMobile || '—'}
                          </div>
                        </>
                      ) : (
                        <span className="text-xs text-slate-400">—</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-[#0B1B3B]">
                      {flat.occupancyStatus === 'Tenant'
                        ? formatTaka(flat.monthlyRent)
                        : '—'}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => openEdit(flat)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-[#0B1B3B] hover:bg-slate-100"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                        <span>{t.common.edit}</span>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Mobile Tap List Cards */}
      <div className="md:hidden space-y-3">
        {filteredFlats.map((flat) => (
          <div
            key={flat.id}
            className="rounded-xl border border-slate-200 bg-white p-4 flex flex-col gap-3"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-baseline gap-2">
                <span className="text-base font-mono font-bold text-[#0B1B3B]">
                  {t.common.flat} {flat.flatNumber}
                </span>
                <span className={`text-xs ${statusTextColor(flat.occupancyStatus)}`}>
                  · {statusLabel(flat.occupancyStatus)}
                </span>
              </div>
              <button
                type="button"
                onClick={() => openEdit(flat)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-[#0B1B3B] min-h-[40px]"
              >
                <Edit3 className="h-3.5 w-3.5" />
                <span>{t.common.edit}</span>
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 border-t border-slate-100 pt-3 text-xs">
              <div>
                <div className="text-slate-400">{t.common.owner}</div>
                <div className="font-semibold text-[#0B1B3B] mt-0.5">
                  {flat.ownerName || '—'}
                </div>
                <div className="font-mono text-slate-500">
                  {flat.ownerMobile || '—'}
                </div>
              </div>
              <div>
                {flat.occupancyStatus === 'Tenant' ? (
                  <>
                    <div className="text-slate-400">{t.common.tenant}</div>
                    <div className="font-semibold text-[#0B1B3B] mt-0.5">
                      {flat.tenantName || '—'}
                    </div>
                    <div className="font-mono font-semibold text-[#9E7214] mt-0.5">
                      {formatTaka(flat.monthlyRent)}
                    </div>
                  </>
                ) : (
                  <>
                    <div className="text-slate-400">{t.flats.monthlyRent}</div>
                    <div className="text-slate-400 mt-0.5">—</div>
                  </>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Edit Flat Modal */}
      {editingFlat && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl border border-slate-200">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <h2 className="text-lg font-bold text-[#0B1B3B]">
                {t.flats.editFlat} — {editingFlat.flatNumber}
              </h2>
              <button
                type="button"
                onClick={() => setEditingFlat(null)}
                className="rounded-lg p-2 text-slate-400 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                  {t.flats.occupancy}
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(['Owner', 'Tenant', 'Vacant'] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() =>
                        setFormState((prev) => ({ ...prev, occupancyStatus: st }))
                      }
                      className={`py-2.5 rounded-lg border text-xs font-semibold transition-colors min-h-[42px] ${
                        formState.occupancyStatus === st
                          ? 'bg-[#0B1B3B] border-[#0B1B3B] text-white'
                          : 'bg-white border-slate-300 text-slate-700'
                      }`}
                    >
                      {statusLabel(st)}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    {t.flats.ownerName}
                  </label>
                  <input
                    type="text"
                    value={formState.ownerName}
                    onChange={(e) =>
                      setFormState((p) => ({ ...p, ownerName: e.target.value }))
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-[#0B1B3B]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    {t.flats.ownerMobile}
                  </label>
                  <input
                    type="tel"
                    value={formState.ownerMobile}
                    onChange={(e) =>
                      setFormState((p) => ({ ...p, ownerMobile: e.target.value }))
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono text-[#0B1B3B]"
                  />
                </div>
              </div>

              {formState.occupancyStatus === 'Tenant' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 border-t border-slate-100 pt-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      {t.flats.tenantName}
                    </label>
                    <input
                      type="text"
                      value={formState.tenantName}
                      onChange={(e) =>
                        setFormState((p) => ({ ...p, tenantName: e.target.value }))
                      }
                      required
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-[#0B1B3B]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      {t.flats.tenantMobile}
                    </label>
                    <input
                      type="tel"
                      value={formState.tenantMobile}
                      onChange={(e) =>
                        setFormState((p) => ({
                          ...p,
                          tenantMobile: e.target.value,
                        }))
                      }
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono text-[#0B1B3B]"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      {t.flats.monthlyRent} (৳)
                    </label>
                    <input
                      type="number"
                      min={0}
                      step="1"
                      value={formState.monthlyRent}
                      onChange={(e) =>
                        setFormState((p) => ({
                          ...p,
                          monthlyRent: e.target.value,
                        }))
                      }
                      required
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono text-[#0B1B3B]"
                    />
                  </div>
                </div>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setEditingFlat(null)}
                  className="rounded-lg border border-slate-300 px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 min-h-[42px]"
                >
                  {t.common.cancel}
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-[#0B1B3B] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#102652] min-h-[42px]"
                >
                  {t.common.save}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
