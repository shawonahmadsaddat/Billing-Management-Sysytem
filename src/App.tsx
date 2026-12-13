import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  BarChart3,
  Building2,
  FileSpreadsheet,
  Home,
  KeyRound,
  Languages,
  LayoutDashboard,
  LogOut,
  Menu,
  ReceiptText,
  Settings,
  X,
} from 'lucide-react';
import {
  db,
  ensureDatabaseSeeded,
  exportFullBackupJson,
  getRoleLabel,
} from './db/database';
import { useT } from './i18n/translations';
import { DashboardView } from './components/DashboardView';
import { FlatsView } from './components/FlatsView';
import { LoginScreen } from './components/LoginScreen';
import { OfflineIndicator, PWAInstallButton } from './components/PWAControls';
import { ReceiptsView } from './components/ReceiptsView';
import { RentView } from './components/RentView';
import { ReportsView } from './components/ReportsView';
import { ServiceChargeView } from './components/ServiceChargeView';
import { SettingsBackupView } from './components/SettingsBackupView';
import type { ActiveTab, AppUser, Language } from './types';
import { downloadFile, getCurrentMonth } from './utils/format';

export default function App() {
  const [ready, setReady] = useState(false);
  const [dbError, setDbError] = useState<string | null>(null);
  const [lang, setLang] = useState<Language>(() => {
    const saved = localStorage.getItem('amp_lang');
    return saved === 'bn' ? 'bn' : 'en';
  });
  const [currentUser, setCurrentUser] = useState<AppUser | null>(null);
  const [activeTab, setActiveTab] = useState<ActiveTab>('dashboard');
  const [selectedMonth, setSelectedMonth] = useState<string>(getCurrentMonth);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    ensureDatabaseSeeded()
      .then(() => setReady(true))
      .catch((err) => {
        setDbError(
          err instanceof Error ? err.message : 'Failed to initialize IndexedDB'
        );
      });
  }, []);

  const toggleLang = () => {
    setLang((prev) => {
      const next = prev === 'en' ? 'bn' : 'en';
      localStorage.setItem('amp_lang', next);
      return next;
    });
  };

  const t = useT(lang);

  const users = useLiveQuery(() => db.users.toArray(), [], []);
  const flats = useLiveQuery(() => db.flats.orderBy('flatNumber').toArray(), [], []);
  const expenseCategories = useLiveQuery(
    () => db.expenseCategories.orderBy('name').toArray(),
    [],
    []
  );
  const expenses = useLiveQuery(
    () => db.serviceExpenses.orderBy('createdAt').reverse().toArray(),
    [],
    []
  );
  const receipts = useLiveQuery(
    () => db.receipts.orderBy('createdAt').reverse().toArray(),
    [],
    []
  );
  const payments = useLiveQuery(
    () => db.payments.orderBy('id').reverse().toArray(),
    [],
    []
  );
  const auditLogs = useLiveQuery(
    () => db.auditLogs.orderBy('createdAt').reverse().toArray(),
    [],
    []
  );
  const settings = useLiveQuery(() => db.settings.toArray(), [], []);

  const lastBackupAt =
    settings.find((s) => s.key === 'lastBackupAt')?.value || '';
  const billingFlatCount = Number(
    settings.find((s) => s.key === 'billingFlatCount')?.value || '36'
  );

  const handleExportBackup = async () => {
    const payload = await exportFullBackupJson();
    const stamp = new Date().toISOString().slice(0, 10);
    downloadFile(
      JSON.stringify(payload, null, 2),
      `Anesa-Mannan-Palace-Backup-${stamp}.json`,
      'application/json'
    );
  };

  if (dbError) {
    return (
      <div className="min-h-screen bg-[#0B1B3B] flex items-center justify-center p-6 text-white">
        <div className="max-w-md rounded-2xl bg-white p-6 text-[#0B1B3B] shadow-xl space-y-3">
          <h1 className="text-lg font-bold">{t.buildingName}</h1>
          <p className="text-sm text-red-700">{dbError}</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="rounded-lg bg-[#0B1B3B] px-4 py-2 text-xs font-semibold text-white"
          >
            Reload
          </button>
        </div>
      </div>
    );
  }

  if (!ready) {
    return (
      <div className="min-h-screen bg-[#0B1B3B] flex items-center justify-center text-white text-sm font-medium">
        {t.buildingName}...
      </div>
    );
  }

  if (!currentUser) {
    return (
      <>
        <LoginScreen
          users={users}
          lang={lang}
          onToggleLang={toggleLang}
          onLogin={(u) => {
            setCurrentUser(u);
            setActiveTab('dashboard');
          }}
        />
        <OfflineIndicator lang={lang} />
      </>
    );
  }

  const navItems: {
    id: ActiveTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    { id: 'dashboard', label: t.nav.dashboard, icon: LayoutDashboard },
    { id: 'flats', label: t.nav.flats, icon: Home },
    { id: 'service_charge', label: t.nav.service_charge, icon: FileSpreadsheet },
    { id: 'rent', label: t.nav.rent, icon: KeyRound },
    { id: 'receipts', label: t.nav.receipts, icon: ReceiptText },
    { id: 'reports', label: t.nav.reports, icon: BarChart3 },
    { id: 'settings', label: t.nav.settings, icon: Settings },
  ];

  const primaryMobileTabs = navItems.slice(0, 4);

  return (
    <div className="min-h-screen bg-[#F6F8FB] text-[#0B1B3B] flex flex-col md:flex-row">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden md:flex md:w-64 md:flex-col md:fixed md:inset-y-0 bg-[#0B1B3B] text-white border-r border-[#102652]">
        <div className="px-5 py-5 border-b border-white/10 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#C99A2E]/60 bg-[#102652] shrink-0">
            <Building2 className="h-5 w-5 text-[#DFB74E]" />
          </div>
          <div className="min-w-0">
            <div className="text-sm font-bold text-white truncate">
              {t.buildingName}
            </div>
            <div className="text-[11px] text-[#DFB74E] truncate">
              {t.systemSubtitle}
            </div>
          </div>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors text-left ${
                  active
                    ? 'bg-[#C99A2E] text-[#0B1B3B] font-semibold'
                    : 'text-slate-200 hover:bg-white/10 hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-white/10 space-y-3">
          <div className="text-xs">
            <div className="font-semibold text-white truncate">
              {currentUser.displayName}
            </div>
            <div className="text-[#DFB74E]">
              {getRoleLabel(currentUser.role, lang)}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setCurrentUser(null)}
            className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-white/20 bg-white/5 py-2 text-xs font-semibold text-white hover:bg-white/15"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>{t.logout}</span>
          </button>
        </div>
      </aside>

      {/* Main Content Shell */}
      <div className="flex-1 md:pl-64 flex flex-col min-w-0">
        {/* Clean 3-Zone Top Header */}
        <header className="no-print sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200 px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="md:hidden font-bold text-sm text-[#0B1B3B] truncate">
              {t.buildingName}
            </span>
            <span className="hidden md:inline text-sm font-semibold text-slate-500 whitespace-nowrap">
              {navItems.find((n) => n.id === activeTab)?.label}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton lang={lang} variant="header" />
            <button
              type="button"
              onClick={toggleLang}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#0B1B3B] hover:bg-slate-50 whitespace-nowrap shrink-0 min-h-[38px]"
            >
              <Languages className="h-3.5 w-3.5 text-[#9E7214]" />
              <span>{lang === 'en' ? 'বাংলা' : 'EN'}</span>
            </button>
            <button
              type="button"
              onClick={() => setCurrentUser(null)}
              title={t.logout}
              className="md:hidden inline-flex items-center justify-center rounded-lg border border-slate-300 p-2 text-[#0B1B3B] min-h-[38px] min-w-[38px]"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 pb-24 md:pb-8 max-w-7xl w-full mx-auto">
          {activeTab === 'dashboard' && (
            <DashboardView
              lang={lang}
              selectedMonth={selectedMonth}
              onMonthChange={setSelectedMonth}
              flats={flats}
              receipts={receipts}
              expenses={expenses}
              auditLogs={auditLogs}
              lastBackupAt={lastBackupAt}
              onNavigate={setActiveTab}
              onExportBackup={handleExportBackup}
            />
          )}

          {activeTab === 'flats' && (
            <FlatsView
              lang={lang}
              flats={flats}
              currentUser={currentUser}
            />
          )}

          {activeTab === 'service_charge' && (
            <ServiceChargeView
              lang={lang}
              selectedMonth={selectedMonth}
              onMonthChange={setSelectedMonth}
              flats={flats}
              billingFlatCount={billingFlatCount}
              expenseCategories={expenseCategories}
              expenses={expenses}
              receipts={receipts}
              currentUser={currentUser}
              onNavigateReceipts={() => setActiveTab('receipts')}
            />
          )}

          {activeTab === 'rent' && (
            <RentView
              lang={lang}
              selectedMonth={selectedMonth}
              onMonthChange={setSelectedMonth}
              flats={flats}
              receipts={receipts}
              currentUser={currentUser}
              onNavigateReceipts={() => setActiveTab('receipts')}
            />
          )}

          {activeTab === 'receipts' && (
            <ReceiptsView
              lang={lang}
              receipts={receipts}
              payments={payments}
              currentUser={currentUser}
            />
          )}

          {activeTab === 'reports' && (
            <ReportsView
              lang={lang}
              selectedMonth={selectedMonth}
              onMonthChange={setSelectedMonth}
              receipts={receipts}
              expenses={expenses}
              auditLogs={auditLogs}
            />
          )}

          {activeTab === 'settings' && (
            <SettingsBackupView
              lang={lang}
              currentUser={currentUser}
              users={users}
              flats={flats}
              receipts={receipts}
              expenses={expenses}
              lastBackupAt={lastBackupAt}
              onExportBackup={handleExportBackup}
              onUserUpdated={setCurrentUser}
            />
          )}
        </main>
      </div>

      {/* Mobile Fixed Bottom Tab Bar */}
      <nav className="no-print md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 pb-safe">
        <div className="grid grid-cols-5 h-16 items-center">
          {primaryMobileTabs.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  setMobileMenuOpen(false);
                }}
                className={`flex flex-col items-center justify-center gap-0.5 h-full px-1 ${
                  active ? 'text-[#0B1B3B] font-bold' : 'text-slate-500'
                }`}
              >
                <Icon
                  className={`h-5 w-5 ${active ? 'text-[#C99A2E]' : ''}`}
                />
                <span className="text-[10px] truncate max-w-full">
                  {item.label}
                </span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            className={`flex flex-col items-center justify-center gap-0.5 h-full px-1 ${
              ['receipts', 'reports', 'settings'].includes(activeTab)
                ? 'text-[#0B1B3B] font-bold'
                : 'text-slate-500'
            }`}
          >
            <Menu className="h-5 w-5" />
            <span className="text-[10px]">
              {lang === 'bn' ? 'আরও' : 'More'}
            </span>
          </button>
        </div>
      </nav>

      {/* Mobile "More" Drawer */}
      {mobileMenuOpen && (
        <div className="no-print md:hidden fixed inset-0 z-50 bg-black/50 flex items-end">
          <div className="w-full rounded-t-3xl bg-white p-5 pb-8 space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <div className="text-sm font-bold text-[#0B1B3B]">
                {currentUser.displayName} · {getRoleLabel(currentUser.role, lang)}
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-2 text-slate-500"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {navItems.slice(4).map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(item.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full flex items-center gap-3 rounded-xl px-4 py-3.5 text-sm font-semibold min-h-[48px] ${
                    active
                      ? 'bg-[#0B1B3B] text-white'
                      : 'bg-slate-50 text-[#0B1B3B]'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      <OfflineIndicator lang={lang} />
    </div>
  );
}
