import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import ThemeToggle from '../Common/ThemeToggle';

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
    <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-900 glass:bg-transparent px-4 py-10">
      <div className="fixed top-4 right-4 z-20"><ThemeToggle showLabels /></div>
      <div className="max-w-md w-full glass-surface-elevated p-8">
        <div className="text-center mb-6">
          <h2 className="text-3xl font-bold text-gray-800 dark:text-white glass:text-white glass-text-shadow">
            Expense Tracker
          </h2>
          <p className="hidden glass:block text-xs uppercase tracking-widest text-glass-on-surface-variant mt-1.5">
            Personal Finance Cockpit
          </p>
        </div>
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
          <div className="mb-6">
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 glass:text-glass-on-surface mb-2">
              Password
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-4 py-2.5 glass-input"
              required
            />
          </div>
          <button type="submit" className="w-full py-2.5 glass-btn-primary">
            Login
          </button>
        </form>
        <div className="mt-4 text-center">
          <Link
            to="/forgot-password"
            className="text-sm text-blue-600 dark:text-blue-400 glass:text-glass-secondary hover:underline"
          >
            Forgot password?
          </Link>
        </div>
        <p className="mt-4 text-center text-sm text-gray-600 dark:text-gray-400 glass:text-glass-on-surface-variant">
          Don&apos;t have an account?{' '}
          <Link
            to="/register"
            className="text-blue-600 dark:text-blue-400 glass:text-white glass:font-medium hover:underline"
          >
            Register
          </Link>
        </p>
      </div>
    </div>
  );
};

export default Login;
