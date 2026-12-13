import React, { useMemo, useState } from 'react';
import { CheckCircle2, FilePlus2, FolderPlus, Plus, Trash2, X } from 'lucide-react';
import {
  addAuditLog,
  db,
  generateServiceChargeBillsForMonth,
} from '../db/database';
import { useT } from '../i18n/translations';
import type {
  AppUser,
  ExpenseCategory,
  Flat,
  Language,
  Receipt,
  ServiceExpense,
} from '../types';
import { formatMonth, formatTaka } from '../utils/format';

interface ServiceChargeViewProps {
  lang: Language;
  selectedMonth: string;
  onMonthChange: (m: string) => void;
  flats: Flat[];
  billingFlatCount: number;
  expenseCategories: ExpenseCategory[];
  expenses: ServiceExpense[];
  receipts: Receipt[];
  currentUser: AppUser;
  onNavigateReceipts: () => void;
}

export const ServiceChargeView: React.FC<ServiceChargeViewProps> = ({
  lang,
  selectedMonth,
  onMonthChange,
  flats,
  billingFlatCount,
  expenseCategories,
  expenses,
  receipts,
  currentUser,
  onNavigateReceipts,
}) => {
  const t = useT(lang);
  const [category, setCategory] = useState('');
  const [amount, setAmount] = useState('');
  const [notes, setNotes] = useState('');

  // Dedicated "Add Expense Category Name" state
  const [showAddCategory, setShowAddCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [categoryFeedback, setCategoryFeedback] = useState<string | null>(null);

  const [statusMessage, setStatusMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [generating, setGenerating] = useState(false);

  const monthExpenses = useMemo(
    () => expenses.filter((e) => e.billingMonth === selectedMonth),
    [expenses, selectedMonth]
  );

  const existingMonthReceipts = useMemo(
    () =>
      receipts.filter(
        (r) => r.type === 'service_charge' && r.billingMonth === selectedMonth
      ),
    [receipts, selectedMonth]
  );

  const divisor = billingFlatCount > 0 ? billingFlatCount : flats.length || 36;
  const totalExpenses = monthExpenses.reduce(
    (sum, item) => sum + Number(item.amount || 0),
    0
  );
  const perFlatShare =
    divisor > 0 ? Number((totalExpenses / divisor).toFixed(2)) : 0;

  const handleSaveNewCategoryName = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = newCategoryName.trim();
    if (!cleanName) return;

    const alreadyExists = expenseCategories.some(
      (c) => c.name.toLowerCase() === cleanName.toLowerCase()
    );
    if (alreadyExists) {
      setCategory(cleanName);
      setCategoryFeedback(
        lang === 'bn'
          ? 'এই খাতটি ইতিমধ্যে তালিকায় আছে — নির্বাচন করা হয়েছে।'
          : 'Category already exists — selected for you.'
      );
      setNewCategoryName('');
      setShowAddCategory(false);
      return;
    }

    const now = new Date().toISOString();
    await db.transaction('rw', db.expenseCategories, db.auditLogs, async () => {
      await db.expenseCategories.add({
        name: cleanName,
        createdAt: now,
      });
      await addAuditLog({
        entityType: 'expense',
        entityId: cleanName,
        summary: `Added reusable expense category "${cleanName}"`,
        reason: 'Custom expense category created',
        performedBy: currentUser.username,
        role: currentUser.role,
      });
    });

    setCategory(cleanName);
    setNewCategoryName('');
    setShowAddCategory(false);
    setCategoryFeedback(
      lang === 'bn'
        ? `"${cleanName}" খাতটি সংরক্ষিত ও নির্বাচিত হয়েছে।`
        : `Saved & selected "${cleanName}".`
    );
  };

  const handleDeleteSavedCategory = async (cat: ExpenseCategory) => {
    if (!cat.id) return;
    await db.transaction('rw', db.expenseCategories, db.auditLogs, async () => {
      await db.expenseCategories.delete(cat.id!);
      await addAuditLog({
        entityType: 'expense',
        entityId: cat.name,
        summary: `Removed saved expense category "${cat.name}"`,
        reason: 'Category removed from quick list',
        performedBy: currentUser.username,
        role: currentUser.role,
      });
    });
  };

  const handleAddExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCat = category.trim();
    const numAmt = Number(amount);
    if (!cleanCat || !Number.isFinite(numAmt) || numAmt <= 0) return;

    const now = new Date().toISOString();
    await db.transaction(
      'rw',
      db.serviceExpenses,
      db.expenseCategories,
      db.auditLogs,
      async () => {
        // Auto-save custom category if not already in saved list
        const exists = await db.expenseCategories
          .where('name')
          .equalsIgnoreCase(cleanCat)
          .first();
        if (!exists) {
          await db.expenseCategories.add({ name: cleanCat, createdAt: now });
        }

        const id = await db.serviceExpenses.add({
          billingMonth: selectedMonth,
          category: cleanCat,
          amount: Number(numAmt.toFixed(2)),
          notes: notes.trim(),
          createdBy: currentUser.username,
          createdAt: now,
          updatedAt: now,
        });

        await addAuditLog({
          entityType: 'expense',
          entityId: String(id),
          summary: `Added service expense "${cleanCat}" (৳${numAmt}) for ${selectedMonth}`,
          reason: notes.trim() || 'Monthly building expense entry',
          performedBy: currentUser.username,
          role: currentUser.role,
        });
      }
    );

    setCategory('');
    setAmount('');
    setNotes('');
    setCategoryFeedback(null);
    setStatusMessage(null);
  };

  const handleDeleteExpense = async (exp: ServiceExpense) => {
    if (!exp.id) return;
    await db.transaction('rw', db.serviceExpenses, db.auditLogs, async () => {
      await db.serviceExpenses.delete(exp.id!);
      await addAuditLog({
        entityType: 'expense',
        entityId: String(exp.id),
        summary: `Removed expense "${exp.category}" (৳${exp.amount}) from ${exp.billingMonth}`,
        reason: 'Expense entry removed before/after billing review',
        performedBy: currentUser.username,
        role: currentUser.role,
      });
    });
  };

  const handleGenerateReceipts = async () => {
    setStatusMessage(null);
    setGenerating(true);
    try {
      const res = await generateServiceChargeBillsForMonth({
        billingMonth: selectedMonth,
        actor: currentUser,
      });
      setStatusMessage({
        type: 'success',
        text:
          lang === 'bn'
            ? `${res.created} টি নতুন সার্ভিস চার্জ রসিদ তৈরি হয়েছে (${res.skipped} টি আগে থেকেই ছিল)। প্রতি ফ্ল্যাট: ${formatTaka(res.perFlatAmount)}`
            : `Generated ${res.created} new service charge receipts (${res.skipped} skipped because receipts already exist for ${formatMonth(selectedMonth, 'en')}). Share per flat: ${formatTaka(res.perFlatAmount)}.`,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      setStatusMessage({
        type: 'error',
        text:
          msg === 'NO_EXPENSES' || msg === 'ZERO_EXPENSE'
            ? t.service.noExpensesWarning
            : 'Unable to generate service charge bills.',
      });
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-[#0B1B3B]">
            {t.nav.service_charge}
          </h1>
          <p className="mt-0.5 text-xs sm:text-sm text-slate-500">
            {lang === 'bn'
              ? 'মাসিক খরচ যোগ করুন — স্বয়ংক্রিয়ভাবে ৩৬টি ফ্ল্যাটে সমানভাবে ভাগ হবে'
              : 'Log monthly building expenses — divided equally across all 36 flats'}
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <label
            htmlFor="sc-month"
            className="text-xs font-semibold text-slate-600 whitespace-nowrap"
          >
            {t.common.month}
          </label>
          <input
            id="sc-month"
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

      {/* Calculation Summary Strip */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-semibold text-slate-500">
            {t.service.totalMonthlyExpense}
          </div>
          <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-[#0B1B3B]">
            {formatTaka(totalExpenses)}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-semibold text-slate-500">
            {t.service.dividedBy}
          </div>
          <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-[#0B1B3B]">
            {divisor}{' '}
            <span className="text-sm font-sans font-medium text-slate-500">
              {t.service.flatsUnit}
            </span>
          </div>
        </div>
        <div className="rounded-xl border border-[#C99A2E]/60 bg-[#FAF3DF] p-5">
          <div className="text-xs font-semibold text-[#9E7214]">
            {t.service.perFlatShare}
          </div>
          <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-[#0B1B3B]">
            {formatTaka(perFlatShare)}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Add Expense Form */}
        <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold text-[#0B1B3B]">
              {t.service.addExpense}
            </h2>
            <button
              type="button"
              onClick={() => {
                setShowAddCategory((v) => !v);
                setCategoryFeedback(null);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#C99A2E] bg-[#FAF3DF] px-3 py-1.5 text-xs font-bold text-[#0B1B3B] hover:bg-[#FAF3DF]/70 transition-colors min-h-[36px]"
            >
              <FolderPlus className="h-3.5 w-3.5 text-[#9E7214]" />
              <span>
                {lang === 'bn'
                  ? 'খরচের খাত যোগ করুন'
                  : 'Add Expense Category Name'}
              </span>
            </button>
          </div>

          {/* Dedicated Add Expense Category Name Panel */}
          {showAddCategory && (
            <form
              onSubmit={handleSaveNewCategoryName}
              className="rounded-xl border border-[#C99A2E]/60 bg-[#FAF3DF]/60 p-3.5 space-y-2.5"
            >
              <label className="block text-xs font-bold text-[#0B1B3B]">
                {lang === 'bn'
                  ? 'নতুন খরচের খাতের নাম লিখুন'
                  : 'New Expense Category Name'}
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={newCategoryName}
                  onChange={(e) => setNewCategoryName(e.target.value)}
                  placeholder={
                    lang === 'bn'
                      ? 'যেমন: পানির ট্যাংক পরিষ্কার'
                      : 'e.g. Water Tank Cleaning'
                  }
                  required
                  autoFocus
                  className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-[#0B1B3B] focus:border-[#0B1B3B] focus:outline-none min-h-[38px]"
                />
                <button
                  type="submit"
                  className="rounded-lg bg-[#0B1B3B] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#102652] min-h-[38px] whitespace-nowrap"
                >
                  {lang === 'bn' ? 'সংরক্ষণ' : 'Save Category'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowAddCategory(false)}
                  className="rounded-lg p-2 text-slate-500 hover:bg-slate-200/70"
                  aria-label="Cancel add category"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </form>
          )}

          {categoryFeedback && (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-900">
              {categoryFeedback}
            </div>
          )}

          <form onSubmit={handleAddExpense} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                {lang === 'bn' ? 'খরচের খাত (সিলেক্ট বা টাইপ করুন)' : 'Category Name'}
              </label>
              <input
                type="text"
                list="saved-expense-categories"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder={t.service.categoryPlaceholder}
                required
                className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm text-[#0B1B3B] focus:border-[#0B1B3B] focus:outline-none min-h-[42px]"
              />
              <datalist id="saved-expense-categories">
                {expenseCategories.map((cat) => (
                  <option key={cat.id ?? cat.name} value={cat.name} />
                ))}
              </datalist>
            </div>

            {/* Saved Quick-Select Categories */}
            <div className="space-y-1.5">
              <div className="text-[11px] font-semibold text-slate-500">
                {lang === 'bn' ? 'সংরক্ষিত খরচের খাতসমূহ:' : 'Saved Categories:'}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {expenseCategories.map((cat) => {
                  const isSelected =
                    category.trim().toLowerCase() === cat.name.toLowerCase();
                  return (
                    <div
                      key={cat.id ?? cat.name}
                      className={`inline-flex items-center rounded-md border text-[11px] font-medium transition-colors ${
                        isSelected
                          ? 'border-[#0B1B3B] bg-[#0B1B3B] text-white'
                          : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-[#0B1B3B]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setCategory(cat.name)}
                        className="px-2.5 py-1 text-left"
                      >
                        + {cat.name}
                      </button>
                      {cat.id && (
                        <button
                          type="button"
                          onClick={() => handleDeleteSavedCategory(cat)}
                          aria-label={`Remove ${cat.name}`}
                          className={`pr-1.5 pl-0.5 py-1 opacity-60 hover:opacity-100 ${
                            isSelected ? 'text-white' : 'text-slate-500 hover:text-red-700'
                          }`}
                        >
                          <X className="h-3 w-3" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                {t.common.amount}
              </label>
              <input
                type="number"
                min={1}
                step="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="e.g. 12000"
                required
                className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm font-mono text-[#0B1B3B] focus:border-[#0B1B3B] focus:outline-none min-h-[42px]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                {t.common.notes}
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder={lang === 'bn' ? 'ঐচ্ছিক বিবরণ...' : 'Optional memo...'}
                className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm text-[#0B1B3B]"
              />
            </div>

            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#0B1B3B] py-3 text-sm font-semibold text-white hover:bg-[#102652] min-h-[46px]"
            >
              <Plus className="h-4 w-4 text-[#DFB74E]" />
              <span>{t.service.addExpense}</span>
            </button>
          </form>
        </div>

        {/* Expense Ledger & Generate Receipts */}
        <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-6 flex flex-col justify-between gap-6">
          <div>
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold text-[#0B1B3B]">
                {formatMonth(selectedMonth, lang)} —{' '}
                {lang === 'bn' ? 'খরচের তালিকা' : 'Expense Ledger'}
              </h2>
              <span className="text-xs font-mono text-slate-500">
                {existingMonthReceipts.length}/{divisor}{' '}
                {lang === 'bn' ? 'রসিদ ইস্যু হয়েছে' : 'receipts issued'}
              </span>
            </div>

            <div className="mt-4 divide-y divide-slate-100">
              {monthExpenses.length === 0 ? (
                <p className="py-8 text-center text-sm text-slate-500">
                  {t.common.noData}
                </p>
              ) : (
                monthExpenses.map((exp) => (
                  <div
                    key={exp.id}
                    className="py-3 flex items-center justify-between gap-4"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[#0B1B3B] truncate">
                        {exp.category}
                      </div>
                      <div className="text-xs text-slate-500">
                        {formatTaka(Number((exp.amount / divisor).toFixed(2)))} /{' '}
                        {lang === 'bn' ? 'ফ্ল্যাট' : 'flat'}
                        {exp.notes ? ` · ${exp.notes}` : ''}
                      </div>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="font-mono tabular-nums font-bold text-sm text-[#0B1B3B]">
                        {formatTaka(exp.amount)}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleDeleteExpense(exp)}
                        aria-label={`Delete ${exp.category}`}
                        className="rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-700"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="border-t border-slate-100 pt-5 space-y-3">
            {statusMessage && (
              <div
                className={`rounded-lg border px-4 py-3 text-xs font-medium flex items-start justify-between gap-3 ${
                  statusMessage.type === 'success'
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                    : 'border-red-200 bg-red-50 text-red-800'
                }`}
              >
                <div className="flex items-start gap-2">
                  <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{statusMessage.text}</span>
                </div>
                {statusMessage.type === 'success' && (
                  <button
                    type="button"
                    onClick={onNavigateReceipts}
                    className="font-bold underline whitespace-nowrap"
                  >
                    {t.nav.receipts}
                  </button>
                )}
              </div>
            )}

            <button
              type="button"
              onClick={handleGenerateReceipts}
              disabled={generating || monthExpenses.length === 0}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#C99A2E] py-3.5 px-5 text-sm font-bold text-[#0B1B3B] hover:bg-[#DFB74E] transition-colors disabled:opacity-50 min-h-[48px]"
            >
              <FilePlus2 className="h-4 w-4" />
              <span>{t.service.generateAll}</span>
            </button>
            <p className="text-[11px] text-slate-500 text-center">
              {t.service.generateHint}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
