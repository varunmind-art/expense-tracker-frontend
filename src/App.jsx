import React, { useEffect, useState } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import { Toaster } from 'react-hot-toast';
import Login from './components/Auth/Login';
import Register from './components/Auth/Register';
import ForgotPassword from './components/Auth/ForgotPassword';
import ResetPassword from './components/Auth/ResetPassword';
import Dashboard from './components/Dashboard/Dashboard';
import ExpenseList from './components/Expenses/ExpenseList';
import BudgetManager from './components/Budgets/BudgetManager';
import CategoryManager from './components/Categories/CategoryManager';
import Settings from './components/Settings/Settings';
import Navbar from './components/Layout/Navbar';
import PINLock from './components/Common/PINLock';
import PendingList from './components/Pending/PendingList';
import Income from './components/Income/Income';
import RecurringRules from './components/Recurring/RecurringRules';
import MerchantInsights from './components/Merchants/MerchantInsights';
import LoansList from './components/Loans/LoansList';
import Accounts from './components/Accounts/Accounts';
import LoanForm from './components/Loans/LoanForm';
import LoanDetail from './components/Loans/LoanDetail';

function App() {
  const { token, loading } = useAuth();
  const [isPINVerified, setIsPINVerified] = useState(false);

  useEffect(() => {
    const pin = localStorage.getItem('web_pin');
    if (pin) {
      setIsPINVerified(false);
    } else {
      setIsPINVerified(true);
    }
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-2xl">Loading...</div>
      </div>
    );
  }

  if (localStorage.getItem('web_pin') && !isPINVerified) {
    return <PINLock onUnlock={() => setIsPINVerified(true)} />;
  }

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900 transition-colors duration-200">
      <Toaster position="top-right" />
      {token && <Navbar />}
      <div className={token ? 'container mx-auto px-4 py-6' : ''}>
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
        </Routes>
      </div>
    </div>
  );
}

export default App;