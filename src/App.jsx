import { lazy, Suspense } from 'react';
import { Routes, Route, Navigate, Link } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import { Toaster } from 'react-hot-toast';
import Login from './components/Auth/Login';
import Register from './components/Auth/Register';
import ForgotPassword from './components/Auth/ForgotPassword';
import ResetPassword from './components/Auth/ResetPassword';
import Navbar from './components/Layout/Navbar';
import ErrorBoundary from './components/Common/ErrorBoundary';
import OfflineBanner from './components/Common/OfflineBanner';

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

const PageLoader = () => (
  <div className="flex items-center justify-center py-16 text-gray-500 dark:text-gray-400">
    Loading...
  </div>
);

const NotFound = () => (
  <div className="max-w-md mx-auto mt-16 bg-white dark:bg-gray-800 p-8 rounded-lg shadow text-center space-y-4">
    <h1 className="text-2xl font-bold text-gray-800 dark:text-white">Page not found</h1>
    <p className="text-sm text-gray-600 dark:text-gray-300">
      The page you are looking for does not exist.
    </p>
    <Link
      to="/"
      className="inline-block px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium transition"
    >
      Back to Dashboard
    </Link>
  </div>
);

function App() {
  const { token, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-2xl">Loading...</div>
      </div>
    );
  }

  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900 transition-colors duration-200">
        <Toaster position="top-right" />
        <OfflineBanner />
        {token && <Navbar />}
        <div className={token ? 'container mx-auto px-4 py-6' : ''}>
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
              <Route path="*" element={token ? <NotFound /> : <Navigate to="/login" replace />} />
            </Routes>
          </Suspense>
        </div>
      </div>
    </ErrorBoundary>
  );
}

export default App;
