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
    <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-900 glass:bg-transparent px-4 py-10">
      <div className="fixed top-4 right-4 z-20"><ThemeToggle showLabels /></div>
      <div className="max-w-md w-full glass-surface-elevated p-8">
        <h2 className="text-2xl font-bold text-center text-gray-800 dark:text-white glass:text-white glass-text-shadow mb-6">
          Reset Password
        </h2>
        {sent ? (
          <p className="text-center text-green-600 dark:text-green-400 glass:text-emerald-300">
            Check your email for the reset link.
          </p>
        ) : (
          <form onSubmit={handleSubmit}>
            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 glass:text-glass-on-surface mb-2">
                Email
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-4 py-2.5 glass-input"
                required
              />
            </div>
            <button type="submit" className="w-full py-2.5 glass-btn-primary">
              Send Reset Link
            </button>
          </form>
        )}
        <p className="mt-4 text-center text-sm text-gray-600 dark:text-gray-400 glass:text-glass-on-surface-variant">
          <Link
            to="/login"
            className="text-blue-600 dark:text-blue-400 glass:text-glass-secondary hover:underline"
          >
            Back to Login
          </Link>
        </p>
      </div>
    </div>
  );
};

export default ForgotPassword;
