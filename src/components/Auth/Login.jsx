import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import ThemeToggle from '../Common/ThemeToggle';
import BrandMark from '../Common/BrandMark';

const Login = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    const success = await login(email, password);
    if (success) navigate('/');
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-900 glass:bg-transparent px-4 py-12">
      <div className="fixed top-4 right-4 z-20">
        <ThemeToggle showLabels />
      </div>
      <div className="max-w-md w-full glass-surface-elevated spring-pop p-6 sm:p-8">
        <div className="flex flex-col items-center text-center mb-8">
          <BrandMark className="h-9 w-9 mb-3" />
          <h1 className="page-title text-slate-900 dark:text-white glass:text-white">
            Expense Tracker
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 glass:text-slate-300 mt-1">
            Sign in to your personal finance ledger
          </p>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="login-email"
              className="block text-sm font-medium text-slate-700 dark:text-slate-300 glass:text-slate-200 mb-2"
            >
              Email
            </label>
            <input
              id="login-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3 py-2 text-sm glass-input"
              required
            />
          </div>
          <div>
            <div className="flex items-center justify-between mb-2">
              <label
                htmlFor="login-password"
                className="block text-sm font-medium text-slate-700 dark:text-slate-300 glass:text-slate-200"
              >
                Password
              </label>
              <Link
                to="/forgot-password"
                className="text-xs font-medium text-teal-700 dark:text-sky-400 glass:text-sky-300 hover:underline"
              >
                Forgot password?
              </Link>
            </div>
            <input
              id="login-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-3 py-2 text-sm glass-input"
              required
            />
          </div>
          <div className="pt-2">
            <button type="submit" className="w-full py-2.5 text-sm glass-btn-primary">
              Sign in
            </button>
          </div>
        </form>
        <p className="mt-6 text-center text-sm text-slate-600 dark:text-slate-400 glass:text-slate-300">
          Don&apos;t have an account?{' '}
          <Link
            to="/register"
            className="font-medium text-teal-700 dark:text-sky-400 glass:text-white hover:underline"
          >
            Create account
          </Link>
        </p>
      </div>
    </div>
  );
};

export default Login;
