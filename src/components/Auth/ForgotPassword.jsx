import { useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../../api/client';
import toast from 'react-hot-toast';
import ThemeToggle from '../Common/ThemeToggle';

const ForgotPassword = () => {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await api.post('/auth/forgot-password', { email });
      setSent(true);
      toast.success('Reset link sent to your email');
    } catch (error) {
      toast.error(error.response?.data?.error || 'Failed to send reset email');
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-900 glass:bg-transparent px-4 py-12">
      <div className="fixed top-4 right-4 z-20"><ThemeToggle showLabels /></div>
      <div className="max-w-md w-full glass-surface-elevated p-6 sm:p-8">
        <h1 className="page-title text-center text-slate-900 dark:text-white glass:text-white mb-6">
          Reset Password
        </h1>
        {sent ? (
          <p className="text-center text-sm text-emerald-700 dark:text-emerald-300 glass:text-emerald-300">
            Check your email for the reset link.
          </p>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 glass:text-slate-200 mb-2">
                Email
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3 py-2 text-sm glass-input"
                required
              />
            </div>
            <button type="submit" className="w-full py-2.5 text-sm glass-btn-primary">
              Send Reset Link
            </button>
          </form>
        )}
        <p className="mt-6 text-center text-sm text-slate-600 dark:text-slate-400 glass:text-slate-300">
          <Link
            to="/login"
            className="font-medium text-teal-700 dark:text-sky-400 glass:text-sky-300 hover:underline"
          >
            Back to Login
          </Link>
        </p>
      </div>
    </div>
  );
};

export default ForgotPassword;
