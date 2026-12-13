import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  KeyRound,
  Shield,
  Upload,
  UserPlus,
} from 'lucide-react';
import {
  addAuditLog,
  db,
  getRoleLabel,
  hashPin,
  restoreFullBackupJson,
} from '../db/database';
import { useT } from '../i18n/translations';
import type {
  AppUser,
  BackupPayload,
  Flat,
  Language,
  Receipt,
  ServiceExpense,
  UserRole,
} from '../types';
import {
  downloadFile,
  escapeCsvCell,
  formatDateTime,
} from '../utils/format';
import { PWAInstallButton } from './PWAControls';

interface SettingsBackupViewProps {
  lang: Language;
  currentUser: AppUser;
  users: AppUser[];
  flats: Flat[];
  receipts: Receipt[];
  expenses: ServiceExpense[];
  lastBackupAt: string;
  onExportBackup: () => Promise<void>;
  onUserUpdated: (updated: AppUser) => void;
}

export const SettingsBackupView: React.FC<SettingsBackupViewProps> = ({
  lang,
  currentUser,
  users,
  flats,
  receipts,
  expenses,
  lastBackupAt,
  onExportBackup,
  onUserUpdated,
}) => {
  const t = useT(lang);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Change own PIN
  const [newOwnPin, setNewOwnPin] = useState('');
  const [pinMsg, setPinMsg] = useState('');

  // Admin: Add new user
  const [newUsername, setNewUsername] = useState('');
  const [newDisplayName, setNewDisplayName] = useState('');
  const [newRole, setNewRole] = useState<UserRole>('manager');
  const [newUserPin, setNewUserPin] = useState('');
  const [userMsg, setUserMsg] = useState('');

  // Admin: Reset another user's PIN
  const [resetPinUserId, setResetPinUserId] = useState<number | null>(null);
  const [resetPinValue, setResetPinValue] = useState('');

  // Backup restore
  const [backupMsg, setBackupMsg] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const handleChangeOwnPin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser.id || newOwnPin.trim().length < 4) {
      setPinMsg(
        lang === 'bn' ? 'কমপক্ষে ৪ সংখ্যার পিন দিন।' : 'PIN must be at least 4 characters.'
      );
      return;
    }
    const pinHash = await hashPin(newOwnPin.trim());
    const now = new Date().toISOString();
    await db.transaction('rw', db.users, db.auditLogs, async () => {
      await db.users.update(currentUser.id!, { pinHash, updatedAt: now });
      await addAuditLog({
        entityType: 'user',
        entityId: currentUser.username,
        summary: `User ${currentUser.username} updated their PIN`,
        reason: 'Self-service PIN change',
        performedBy: currentUser.username,
        role: currentUser.role,
      });
    });
    onUserUpdated({ ...currentUser, pinHash, updatedAt: now });
    setNewOwnPin('');
    setPinMsg(
      lang === 'bn' ? 'আপনার পিন সফলভাবে পরিবর্তিত হয়েছে।' : 'Your PIN has been updated.'
    );
  };

  const handleAddUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (currentUser.role !== 'admin') return;
    setUserMsg('');
    const uname = newUsername.trim().toLowerCase().replace(/\s+/g, '');
    if (!uname || !newDisplayName.trim() || newUserPin.trim().length < 4) {
      setUserMsg(
        lang === 'bn'
          ? 'সকল তথ্য এবং কমপক্ষে ৪ সংখ্যার পিন দিন।'
          : 'Provide username, display name, and a PIN (min 4 chars).'
      );
      return;
    }
    const exists = users.some((u) => u.username === uname);
    if (exists) {
      setUserMsg(
        lang === 'bn' ? 'এই ইউজারনেম ইতিমধ্যে আছে।' : 'Username already exists.'
      );
      return;
    }
    const now = new Date().toISOString();
    const pinHash = await hashPin(newUserPin.trim());
    await db.transaction('rw', db.users, db.auditLogs, async () => {
      await db.users.add({
        username: uname,
        displayName: newDisplayName.trim(),
        role: newRole,
        pinHash,
        active: true,
        createdAt: now,
        updatedAt: now,
      });
      await addAuditLog({
        entityType: 'user',
        entityId: uname,
        summary: `Created local user @${uname} (${newRole})`,
        reason: 'New local operator added',
        performedBy: currentUser.username,
        role: currentUser.role,
      });
    });
    setNewUsername('');
    setNewDisplayName('');
    setNewUserPin('');
    setUserMsg(lang === 'bn' ? 'নতুন ইউজার যুক্ত হয়েছে।' : 'Local user added.');
  };

  const handleToggleUserActive = async (u: AppUser) => {
    if (currentUser.role !== 'admin' || !u.id || u.id === currentUser.id) return;
    await db.transaction('rw', db.users, db.auditLogs, async () => {
      await db.users.update(u.id!, {
        active: !u.active,
        updatedAt: new Date().toISOString(),
      });
      await addAuditLog({
        entityType: 'user',
        entityId: u.username,
        summary: `${!u.active ? 'Activated' : 'Deactivated'} user @${u.username}`,
        reason: 'Admin user status toggle',
        performedBy: currentUser.username,
        role: currentUser.role,
      });
    });
  };

  const handleAdminResetPin = async (u: AppUser) => {
    if (currentUser.role !== 'admin' || !u.id || resetPinValue.trim().length < 4)
      return;
    const pinHash = await hashPin(resetPinValue.trim());
    await db.transaction('rw', db.users, db.auditLogs, async () => {
      await db.users.update(u.id!, {
        pinHash,
        updatedAt: new Date().toISOString(),
      });
      await addAuditLog({
        entityType: 'user',
        entityId: u.username,
        summary: `Admin reset PIN for @${u.username}`,
        reason: 'Administrative PIN reset',
        performedBy: currentUser.username,
        role: currentUser.role,
      });
    });
    setResetPinUserId(null);
    setResetPinValue('');
    setUserMsg(`PIN reset for @${u.username}`);
  };

  const handleFileRestore = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBackupMsg(null);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as BackupPayload;
      await restoreFullBackupJson(parsed, currentUser);
      setBackupMsg({
        type: 'success',
        text:
          lang === 'bn'
            ? 'JSON ব্যাকআপ সফলভাবে রিস্টোর হয়েছে।'
            : 'Complete database restored successfully from JSON backup.',
      });
    } catch (err) {
      setBackupMsg({
        type: 'error',
        text:
          err instanceof Error && err.message === 'ADMIN_ONLY'
            ? t.common.adminOnly
            : lang === 'bn'
            ? 'ব্যাকআপ ফাইলটি সঠিক নয়।'
            : 'Invalid backup JSON file.',
      });
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const exportFlatsCsv = () => {
    const headers = [
      'FlatNumber',
      'Floor',
      'Unit',
      'OccupancyStatus',
      'OwnerName',
      'OwnerMobile',
      'TenantName',
      'TenantMobile',
      'MonthlyRent_BDT',
    ];
    const rows = flats.map((f) =>
      [
        f.flatNumber,
        f.floor,
        f.unit,
        f.occupancyStatus,
        f.ownerName,
        f.ownerMobile,
        f.tenantName,
        f.tenantMobile,
        f.monthlyRent,
      ]
        .map(escapeCsvCell)
        .join(',')
    );
    downloadFile([headers.join(','), ...rows].join('\n'), 'AMP-Flats-36.csv', 'text/csv;charset=utf-8;');
  };

  const exportReceiptsCsv = () => {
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
      'CreatedBy',
      'CreatedAt',
    ];
    const rows = receipts.map((r) =>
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
        r.createdBy,
        r.createdAt,
      ]
        .map(escapeCsvCell)
        .join(',')
    );
    downloadFile([headers.join(','), ...rows].join('\n'), 'AMP-All-Receipts.csv', 'text/csv;charset=utf-8;');
  };

  const exportExpensesCsv = () => {
    const headers = ['BillingMonth', 'Category', 'Amount_BDT', 'Notes', 'CreatedBy'];
    const rows = expenses.map((ex) =>
      [ex.billingMonth, ex.category, ex.amount, ex.notes, ex.createdBy]
        .map(escapeCsvCell)
        .join(',')
    );
    downloadFile([headers.join(','), ...rows].join('\n'), 'AMP-Service-Expenses.csv', 'text/csv;charset=utf-8;');
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-[#0B1B3B]">
          {t.nav.settings}
        </h1>
        <p className="mt-0.5 text-xs sm:text-sm text-slate-500">
          {lang === 'bn'
            ? 'লোকাল ইউজার পিন, সম্পূর্ণ JSON ব্যাকআপ এবং CSV এক্সপোর্ট'
            : 'Manage local profiles, JSON full backups, CSV exports, and mobile app install'}
        </p>
      </div>

      {/* Regular Backup Reminder Banner */}
      <div className="rounded-xl border border-[#C99A2E]/60 bg-[#FAF3DF] p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-start gap-3">
          <AlertTriangle className="h-5 w-5 text-[#9E7214] shrink-0 mt-0.5" />
          <div>
            <div className="text-sm font-bold text-[#0B1B3B]">
              {t.backupBanner.title}
            </div>
            <p className="mt-1 text-xs text-slate-700 leading-relaxed">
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
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#0B1B3B] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#102652] whitespace-nowrap shrink-0 min-h-[42px]"
        >
          <Download className="h-4 w-4 text-[#DFB74E]" />
          <span>{t.settings.exportJson}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Backup, Restore & CSV */}
        <div className="lg:col-span-6 rounded-xl border border-slate-200 bg-white p-6 space-y-5">
          <h2 className="text-base font-bold text-[#0B1B3B]">
            {t.settings.backupRestore}
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={onExportBackup}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#0B1B3B] px-4 py-3 text-xs font-semibold text-white hover:bg-[#102652] min-h-[46px]"
            >
              <Download className="h-4 w-4 text-[#DFB74E]" />
              <span>{t.settings.exportJson}</span>
            </button>

            {currentUser.role === 'admin' ? (
              <>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".json,application/json"
                  onChange={handleFileRestore}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#C99A2E] bg-[#FAF3DF] px-4 py-3 text-xs font-bold text-[#0B1B3B] hover:bg-[#FAF3DF]/70 min-h-[46px]"
                >
                  <Upload className="h-4 w-4 text-[#9E7214]" />
                  <span>{t.settings.importJson}</span>
                </button>
              </>
            ) : (
              <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-500 flex items-center justify-center">
                {t.common.adminOnly} (Restore)
              </div>
            )}
          </div>

          {backupMsg && (
            <div
              className={`rounded-lg border px-3.5 py-2.5 text-xs font-medium flex items-center gap-2 ${
                backupMsg.type === 'success'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                  : 'border-red-200 bg-red-50 text-red-800'
              }`}
            >
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{backupMsg.text}</span>
            </div>
          )}

          <div className="border-t border-slate-100 pt-4 space-y-2.5">
            <div className="text-xs font-semibold text-slate-500">
              CSV Exports
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={exportFlatsCsv}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-[#0B1B3B] hover:bg-slate-50"
              >
                <FileSpreadsheet className="h-3.5 w-3.5" />
                <span>{t.settings.exportFlatsCsv}</span>
              </button>
              <button
                type="button"
                onClick={exportReceiptsCsv}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-[#0B1B3B] hover:bg-slate-50"
              >
                <FileSpreadsheet className="h-3.5 w-3.5" />
                <span>{t.settings.exportReceiptsCsv}</span>
              </button>
              <button
                type="button"
                onClick={exportExpensesCsv}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-[#0B1B3B] hover:bg-slate-50"
              >
                <FileSpreadsheet className="h-3.5 w-3.5" />
                <span>{t.settings.exportExpensesCsv}</span>
              </button>
            </div>
          </div>

          {/* PWA & Free Hosting Card */}
          <div className="border-t border-slate-100 pt-4 space-y-3">
            <h3 className="text-sm font-bold text-[#0B1B3B]">
              {t.settings.selfHostTitle}
            </h3>
            <PWAInstallButton lang={lang} variant="card" />
            <p className="text-xs text-slate-600 leading-relaxed">
              {lang === 'bn'
                ? 'এই অ্যাপটি সম্পূর্ণ অফলাইনে ব্রাউজারে কাজ করে। বিনামূল্যে অনলাইনে চালাতে চাইলে Cloudflare Pages, GitHub Pages, বা Vercel-এর ফ্রি টিয়ারে স্ট্যাটিক বিল্ড (dist/) আপলোড করতে পারেন — কোনো ডাটাবেস সার্ভার বা মাসিক খরচ নেই।'
                : 'This app runs 100% offline in your browser at zero cost. To share the static bundle online for free, host the built dist/ folder on GitHub Pages, Cloudflare Pages, or Netlify Free Tier — zero server or database fees.'}
            </p>
          </div>
        </div>

        {/* User Management & PIN Settings */}
        <div className="lg:col-span-6 rounded-xl border border-slate-200 bg-white p-6 space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-[#0B1B3B]">
              {t.settings.userManagement}
            </h2>
            <span className="text-xs font-semibold text-[#9E7214] inline-flex items-center gap-1">
              <Shield className="h-3.5 w-3.5" />
              {getRoleLabel(currentUser.role, lang)}
            </span>
          </div>

          {/* Change Own PIN */}
          <form
            onSubmit={handleChangeOwnPin}
            className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-3"
          >
            <div className="text-xs font-bold text-[#0B1B3B] flex items-center gap-1.5">
              <KeyRound className="h-3.5 w-3.5 text-[#9E7214]" />
              <span>
                {lang === 'bn'
                  ? `নিজের পিন পরিবর্তন করুন (@${currentUser.username})`
                  : `Change Your Own PIN (@${currentUser.username})`}
              </span>
            </div>
            <div className="flex gap-2">
              <input
                type="password"
                inputMode="numeric"
                value={newOwnPin}
                onChange={(e) => setNewOwnPin(e.target.value)}
                placeholder={t.settings.pin}
                className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-mono"
              />
              <button
                type="submit"
                className="rounded-lg bg-[#0B1B3B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#102652]"
              >
                {t.common.save}
              </button>
            </div>
            {pinMsg && <p className="text-xs text-emerald-700 font-medium">{pinMsg}</p>}
          </form>

          {/* User Directory (Admin sees controls) */}
          <div className="divide-y divide-slate-100">
            {users.map((u) => (
              <div key={u.id} className="py-3 space-y-2">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-semibold text-[#0B1B3B]">
                      {u.displayName}{' '}
                      <span className="font-mono text-xs text-slate-400">
                        @{u.username}
                      </span>
                    </div>
                    <div className="text-xs text-slate-500">
                      {getRoleLabel(u.role, lang)} ·{' '}
                      <span
                        className={
                          u.active ? 'text-emerald-700 font-medium' : 'text-red-600'
                        }
                      >
                        {u.active ? 'Active' : 'Inactive'}
                      </span>
                    </div>
                  </div>

                  {currentUser.role === 'admin' && (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setResetPinUserId(u.id || null);
                          setResetPinValue('');
                        }}
                        className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-[#0B1B3B] hover:bg-slate-50"
                      >
                        Reset PIN
                      </button>
                      {u.id !== currentUser.id && (
                        <button
                          type="button"
                          onClick={() => handleToggleUserActive(u)}
                          className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                        >
                          {u.active ? 'Disable' : 'Enable'}
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {currentUser.role === 'admin' && resetPinUserId === u.id && (
                  <div className="flex items-center gap-2 pt-1">
                    <input
                      type="password"
                      inputMode="numeric"
                      value={resetPinValue}
                      onChange={(e) => setResetPinValue(e.target.value)}
                      placeholder="New PIN (min 4 chars)"
                      className="flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-mono"
                    />
                    <button
                      type="button"
                      onClick={() => handleAdminResetPin(u)}
                      className="rounded-lg bg-[#0B1B3B] px-3 py-1.5 text-xs font-semibold text-white"
                    >
                      Apply
                    </button>
                    <button
                      type="button"
                      onClick={() => setResetPinUserId(null)}
                      className="text-xs text-slate-500 px-2"
                    >
                      Cancel
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Add New User (Admin Only) */}
          {currentUser.role === 'admin' && (
            <form
              onSubmit={handleAddUser}
              className="border-t border-slate-200 pt-4 space-y-3"
            >
              <div className="text-xs font-bold text-[#0B1B3B] flex items-center gap-1.5">
                <UserPlus className="h-3.5 w-3.5 text-[#9E7214]" />
                <span>{t.settings.addUser}</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="text"
                  value={newUsername}
                  onChange={(e) => setNewUsername(e.target.value)}
                  placeholder={t.settings.username}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
                <input
                  type="text"
                  value={newDisplayName}
                  onChange={(e) => setNewDisplayName(e.target.value)}
                  placeholder={t.settings.displayName}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
                <select
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value as UserRole)}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
                >
                  <option value="manager">Building Manager</option>
                  <option value="admin">Admin</option>
                </select>
                <input
                  type="password"
                  inputMode="numeric"
                  value={newUserPin}
                  onChange={(e) => setNewUserPin(e.target.value)}
                  placeholder={t.settings.pin}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono"
                />
              </div>
              {userMsg && (
                <p className="text-xs font-medium text-emerald-700">{userMsg}</p>
              )}
              <button
                type="submit"
                className="w-full rounded-xl bg-[#C99A2E] py-2.5 text-xs font-bold text-[#0B1B3B] hover:bg-[#DFB74E]"
              >
                {t.settings.addUser}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
