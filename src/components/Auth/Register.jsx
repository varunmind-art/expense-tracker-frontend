import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useAuth } from '../../context/AuthContext';
import ThemeToggle from '../Common/ThemeToggle';
import BrandMark from '../Common/BrandMark';
import { validateNewPassword } from '../../utils/resetPassword';

const Register = () => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const { register } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    const passwordError = validateNewPassword(password);
    if (passwordError) {
      toast.error(passwordError);
      return;
    }
    const success = await register(email, password, name);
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
            Create Account
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 glass:text-slate-300 mt-1">
            Set up your personal expense &amp; wealth ledger
          </p>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="register-name"
              className="block text-sm font-medium text-slate-700 dark:text-slate-300 glass:text-slate-200 mb-2"
            >
              Name
            </label>
            <input
              id="register-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3 py-2 text-sm glass-input"
              required
            />
          </div>
          <div>
            <label
              htmlFor="register-email"
              className="block text-sm font-medium text-slate-700 dark:text-slate-300 glass:text-slate-200 mb-2"
            >
              Email
            </label>
            <input
              id="register-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3 py-2 text-sm glass-input"
              required
            />
          </div>
          <div>
            <label
              htmlFor="register-password"
              className="block text-sm font-medium text-slate-700 dark:text-slate-300 glass:text-slate-200 mb-2"
            >
              Password
            </label>
            <input
              id="register-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              minLength={8}
              className="w-full px-3 py-2 text-sm glass-input"
              required
            />
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 glass:text-slate-400">
              At least 8 characters.
            </p>
          </div>
          <div className="pt-2">
            <button type="submit" className="w-full py-2.5 text-sm glass-btn-primary">
              Create account
            </button>
          </div>
        </form>
        <p className="mt-6 text-center text-sm text-slate-600 dark:text-slate-400 glass:text-slate-300">
          Already have an account?{' '}
          <Link
            to="/login"
            className="font-medium text-teal-700 dark:text-sky-400 glass:text-white hover:underline"
          >
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
};

export default Register;
