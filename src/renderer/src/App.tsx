import { ErrorBoundary } from '@renderer/components/shared/ErrorBoundary';
import { Header } from '@renderer/components/layout/Header';
import { useGlobalShortcuts } from '@renderer/hooks/useGlobalShortcuts';
import { Sidebar } from '@renderer/components/layout/Sidebar';
import { Toast } from '@renderer/components/shared/Toast';
import { QuickEntryModal } from '@renderer/components/transactions/QuickEntryModal';
import { AssetsPage } from '@renderer/pages/AssetsPage';
import { BackupPage } from '@renderer/pages/BackupPage';
import { BillsPage } from '@renderer/pages/BillsPage';
import { CashPage } from '@renderer/pages/CashPage';
import { DashboardPage } from '@renderer/pages/DashboardPage';
import { SettingsPage } from '@renderer/pages/SettingsPage';
import { PlaceholderPage } from '@renderer/pages/PlaceholderPage';
import { ReportsPage } from '@renderer/pages/ReportsPage';
import { TransactionsPage } from '@renderer/pages/TransactionsPage';
import { NAV_ITEMS, useNav } from '@renderer/stores/nav';

export function App() {
  useGlobalShortcuts();
  const page = useNav((s) => s.page);
  const label = NAV_ITEMS.find((i) => i.id === page)!.label;
  return (
    <div className="flex h-screen min-h-[640px] min-w-[1024px] overflow-hidden">
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <Header />
        <ErrorBoundary key={page}>{page === 'dashboard' ? <DashboardPage /> : page === 'settings' ? <SettingsPage /> : page === 'transactions' ? <TransactionsPage /> : page === 'bills' ? <BillsPage /> : page === 'cash' ? <CashPage /> : page === 'assets' ? <AssetsPage /> : page === 'reports' ? <ReportsPage /> : page === 'backup' ? <BackupPage /> : <PlaceholderPage label={label} />}</ErrorBoundary>
      </div>
      <QuickEntryModal />
      <Toast />
    </div>
  );
}
