import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useAuth } from '../../context/AuthContext';
import ThemeToggle from '../Common/ThemeToggle';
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
    <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-900 glass:bg-transparent px-4 py-10">
      <div className="fixed top-4 right-4 z-20"><ThemeToggle showLabels /></div>
      <div className="max-w-md w-full glass-surface-elevated spring-pop p-8">
        <h1 className="page-title text-center text-gray-800 dark:text-white glass:text-white glass-text-shadow mb-6">
          Create Account
        </h1>
        <form onSubmit={handleSubmit}>
          <div className="mb-4">
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 glass:text-glass-on-surface mb-2">
              Name
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-4 py-2.5 glass-input"
              required
            />
          </div>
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
            <label
              htmlFor="register-password"
              className="block text-sm font-medium text-gray-700 dark:text-gray-300 glass:text-glass-on-surface mb-2"
            >
              Password
            </label>
            <input
              id="register-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              minLength={8}
              className="w-full px-4 py-2.5 glass-input"
              required
            />
            <p className="mt-1 text-xs text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant">
              At least 8 characters.
            </p>
          </div>
          <button
            type="submit"
            className="w-full bg-green-600 hover:bg-green-700 text-white font-semibold py-2.5 rounded-lg transition glass:bg-white glass:text-[#2f3131] glass:hover:bg-[#e2e2e2] glass:rounded-[0.875rem]"
          >
            Register
          </button>
        </form>
        <p className="mt-4 text-center text-sm text-gray-600 dark:text-gray-400 glass:text-glass-on-surface-variant">
          Already have an account?{' '}
          <Link
            to="/login"
            className="text-blue-600 dark:text-blue-400 glass:text-white glass:font-medium hover:underline"
          >
            Login
          </Link>
        </p>
      </div>
    </div>
  );
};

export default Register;
