import { lazy, Suspense } from 'react';
import { Routes, Route, Navigate, Link } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import { useTheme } from './context/ThemeContext';
import { Toaster } from 'react-hot-toast';
import Login from './components/Auth/Login';
import Register from './components/Auth/Register';
import ForgotPassword from './components/Auth/ForgotPassword';
import ResetPassword from './components/Auth/ResetPassword';
import Navbar from './components/Layout/Navbar';
import MobileDock from './components/Layout/MobileDock';
import ErrorBoundary from './components/Common/ErrorBoundary';
import OfflineBanner from './components/Common/OfflineBanner';
import CommandPalette from './components/Common/CommandPalette';
import { useCardHalo } from './hooks/useCardHalo';

// Route-level code splitting keeps the initial bundle small while lazily
// loading charts, loan tables, and secondary tools on navigation.
const Dashboard = lazy(() => import('./components/Dashboard/Dashboard'));
const ExpenseList = lazy(() => import('./components/Expenses/ExpenseList'));
const Accounts = lazy(() => import('./components/Accounts/Accounts'));
const BudgetManager = lazy(() => import('./components/Budgets/BudgetManager'));
const CategoryManager = lazy(() => import('./components/Categories/CategoryManager'));
const Settings = lazy(() => import('./components/Settings/Settings'));
const PendingList = lazy(() => import('./components/Pending/PendingList'));
const Income = lazy(() => import('./components/Income/Income'));
const RecurringRules = lazy(() => import('./components/Recurring/RecurringRules'));
const MerchantInsights = lazy(() => import('./components/Merchants/MerchantInsights'));
const LoansList = lazy(() => import('./components/Loans/LoansList'));
const LoanForm = lazy(() => import('./components/Loans/LoanForm'));
const LoanDetail = lazy(() => import('./components/Loans/LoanDetail'));
const BillCalendarPage = lazy(() => import('./components/Bills/BillCalendarPage'));
const CategorizationRulesPage = lazy(() => import('./components/Rules/CategorizationRulesPage'));
const GoalsPage = lazy(() => import('./components/Goals/GoalsPage'));
const CopilotPage = lazy(() => import('./components/Copilot/CopilotPage'));
const NetWorthPage = lazy(() => import('./components/NetWorth/NetWorthPage'));

const PageLoader = () => (
  <div
    role="status"
    aria-label="Loading page"
    className="min-h-[60vh] space-y-6 animate-pulse"
  >
    <div className="flex items-center justify-between gap-4">
      <div className="h-9 w-48 rounded-xl bg-gray-200 dark:bg-gray-700 glass:bg-white/10" />
      <div className="h-9 w-28 rounded-xl bg-gray-200 dark:bg-gray-700 glass:bg-white/10" />
    </div>
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <div className="lg:col-span-2 h-56 rounded-2xl bg-gray-200/80 dark:bg-gray-800/80 glass:bg-white/[0.07]" />
      <div className="h-56 rounded-2xl bg-gray-200/80 dark:bg-gray-800/80 glass:bg-white/[0.07]" />
    </div>
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
      <div className="h-24 rounded-2xl bg-gray-200/80 dark:bg-gray-800/80 glass:bg-white/[0.07]" />
      <div className="h-24 rounded-2xl bg-gray-200/80 dark:bg-gray-800/80 glass:bg-white/[0.07]" />
      <div className="h-24 rounded-2xl bg-gray-200/80 dark:bg-gray-800/80 glass:bg-white/[0.07]" />
    </div>
  </div>
);

const NotFound = () => (
  <div className="max-w-md mx-auto mt-16 glass-surface p-8 text-center space-y-4">
    <h1 className="page-title text-gray-800 dark:text-white glass:text-white">Page not found</h1>
    <p className="text-sm text-gray-600 dark:text-gray-300 glass:text-glass-on-surface-variant">
      The page you are looking for does not exist.
    </p>
    <Link
      to="/"
      className="inline-block px-4 py-2 text-sm glass-btn-primary"
    >
      Back to Dashboard
    </Link>
  </div>
);

function App() {
  const { token, loading } = useAuth();
  const { isGlass, darkMode } = useTheme();
  useCardHalo();

  if (loading) {
    return (
      <div className="relative min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-900 glass:bg-transparent">
        {isGlass && <div className="atmospheric-canvas" aria-hidden="true" />}
        <div className="relative z-10 text-2xl text-gray-700 dark:text-gray-200 glass:text-white">
          Loading...
        </div>
      </div>
    );
  }

  const toastOptions = isGlass
    ? {
        duration: 3600,
        style: {
          background: 'rgba(15, 23, 42, 0.92)',
          color: '#e2e8f0',
          border: '1px solid rgba(255, 255, 255, 0.16)',
          backdropFilter: 'blur(16px)',
          borderRadius: '8px',
          fontSize: '0.875rem',
          boxShadow: '0 8px 24px -4px rgba(2, 6, 23, 0.42)',
        },
      }
    : darkMode
      ? {
          duration: 3600,
          style: {
            background: '#1e293b',
            color: '#f1f5f9',
            border: '1px solid #334155',
            borderRadius: '8px',
            fontSize: '0.875rem',
            boxShadow: '0 8px 24px -6px rgba(0, 0, 0, 0.45)',
          },
        }
      : {
          duration: 3600,
          style: {
            background: '#ffffff',
            color: '#0f172a',
            border: '1px solid #e2e8f0',
            borderRadius: '8px',
            fontSize: '0.875rem',
            boxShadow: '0 8px 24px -6px rgba(15, 23, 42, 0.12)',
          },
        };

  return (
    <ErrorBoundary>
      <div className="relative min-h-screen bg-slate-50 dark:bg-slate-900 glass:bg-transparent transition-colors duration-200">
        {isGlass && <div className="atmospheric-canvas" aria-hidden="true" />}
        <div className="relative z-10 min-h-screen flex flex-col">
          {token && (
            <a href="#main-content" className="skip-to-content">
              Skip to main content
            </a>
          )}
          <Toaster
            position="top-right"
            containerStyle={{ top: 72, bottom: 88 }}
            toastOptions={toastOptions}
          />
          <OfflineBanner />
          {token && <Navbar />}
          <main
            id="main-content"
            tabIndex={-1}
            className={token ? 'container mx-auto px-4 sm:px-6 pt-6 pb-24 lg:pb-12 flex-1 focus:outline-none' : 'flex-1 focus:outline-none'}
          >
            <Suspense fallback={<PageLoader />}>
              <Routes>
                <Route path="/login" element={!token ? <Login /> : <Navigate to="/" />} />
                <Route path="/register" element={!token ? <Register /> : <Navigate to="/" />} />
                <Route path="/forgot-password" element={!token ? <ForgotPassword /> : <Navigate to="/" />} />
                {/* Renders regardless of session token: a logged-in user clicking the
                    emailed link must still be able to reset their password. */}
                <Route path="/reset-password" element={<ResetPassword />} />
                <Route path="/" element={token ? <Dashboard /> : <Navigate to="/login" />} />
                <Route path="/expenses" element={token ? <ExpenseList /> : <Navigate to="/login" />} />
                <Route path="/accounts" element={token ? <Accounts /> : <Navigate to="/login" />} />
                <Route path="/budgets" element={token ? <BudgetManager /> : <Navigate to="/login" />} />
                <Route path="/categories" element={token ? <CategoryManager /> : <Navigate to="/login" />} />
                <Route path="/settings" element={token ? <Settings /> : <Navigate to="/login" />} />
                <Route path="/pending" element={token ? <PendingList /> : <Navigate to="/login" />} />
                <Route path="/income" element={token ? <Income /> : <Navigate to="/login" />} />
                <Route path="/recurring" element={token ? <RecurringRules /> : <Navigate to="/login" />} />
                <Route path="/merchants" element={token ? <MerchantInsights /> : <Navigate to="/login" />} />
                <Route path="/loans" element={token ? <LoansList /> : <Navigate to="/login" />} />
                <Route path="/loans/new" element={token ? <LoanForm /> : <Navigate to="/login" />} />
                <Route path="/loans/:id" element={token ? <LoanDetail /> : <Navigate to="/login" />} />
                <Route path="/loans/:id/edit" element={token ? <LoanForm /> : <Navigate to="/login" />} />
                <Route path="/bills" element={token ? <BillCalendarPage /> : <Navigate to="/login" />} />
                <Route path="/rules" element={token ? <CategorizationRulesPage /> : <Navigate to="/login" />} />
                <Route path="/goals" element={token ? <GoalsPage /> : <Navigate to="/login" />} />
                <Route path="/copilot" element={token ? <CopilotPage /> : <Navigate to="/login" />} />
                <Route path="/net-worth" element={token ? <NetWorthPage /> : <Navigate to="/login" />} />
                <Route path="*" element={token ? <NotFound /> : <Navigate to="/login" replace />} />
              </Routes>
            </Suspense>
          </main>
          {token && <MobileDock />}
          {token && <CommandPalette />}
        </div>
      </div>
    </ErrorBoundary>
  );
}

export default App;
