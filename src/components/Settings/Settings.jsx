import { useState } from 'react';
import toast from 'react-hot-toast';
import api from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { validateNewPassword } from '../../utils/resetPassword';
import GmailIntegration from './GmailIntegration';
import ConfirmDialog from '../Common/ConfirmDialog';
import ThemeToggle from '../Common/ThemeToggle';
import DashboardLookToggle from '../Common/DashboardLookToggle';
import { AccordionGroup, AccordionItem } from '../Common/Accordion';

const Settings = () => {
  const { user, updateToken, logout } = useAuth();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [changingPassword, setChangingPassword] = useState(false);

  const [confirmLogoutAll, setConfirmLogoutAll] = useState(false);
  const [loggingOutAll, setLoggingOutAll] = useState(false);

  const [exportingJson, setExportingJson] = useState(false);
  const [exportingCsv, setExportingCsv] = useState(false);

  const handleChangePassword = async (e) => {
    e.preventDefault();
    const err = validateNewPassword(newPassword);
    if (err) {
      toast.error(err);
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error('New passwords do not match.');
      return;
    }
    setChangingPassword(true);
    try {
      const res = await api.post('/auth/change-password', {
        currentPassword,
        newPassword,
      });
      if (res.data?.token) {
        updateToken(res.data.token);
      }
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      toast.success(res.data?.message || 'Password updated.');
    } catch (error) {
      toast.error(error.response?.data?.error || 'Failed to change password.');
    } finally {
      setChangingPassword(false);
    }
  };

  const handleLogoutAll = async () => {
    setLoggingOutAll(true);
    try {
      await api.post('/auth/logout-all');
      setConfirmLogoutAll(false);
      toast.success('Signed out of all devices.');
      logout();
    } catch (error) {
      toast.error(error.response?.data?.error || 'Failed to sign out of all devices.');
    } finally {
      setLoggingOutAll(false);
    }
  };

  const downloadFile = async (endpoint, fallbackName, setBusy) => {
    setBusy(true);
    try {
      const res = await api.get(endpoint, { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', fallbackName);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      toast.success(`Downloaded ${fallbackName}`);
    } catch {
      toast.error('Export failed.');
    } finally {
      setBusy(false);
    }
  };

  const inputClass = 'w-full px-3 py-2 text-sm glass-input';

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="page-title text-gray-800 dark:text-white glass:text-white glass-text-shadow">
          Settings
        </h1>
        {user?.email && (
          <p className="text-sm text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant mt-1">
            Signed in as{' '}
            <span className="font-medium text-gray-700 dark:text-gray-200 glass:text-white">{user.email}</span>
          </p>
        )}
      </div>

      {/* Appearance */}
      <div className="glass-surface p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h3 className="text-lg font-semibold text-slate-900 dark:text-white glass:text-white">
              Appearance
            </h3>
            <p className="text-sm text-slate-600 dark:text-slate-400 glass:text-slate-400 mt-1">
              Switch between Light, Dark, and Glass themes.
            </p>
          </div>
          <ThemeToggle showLabels />
        </div>
        <div className="pt-4 border-t border-slate-200 dark:border-slate-700 glass:border-white/10 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-slate-900 dark:text-white glass:text-white">
              Dashboard Look
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 glass:text-slate-400 mt-0.5">
              Choose between the New Ledger look and the Classic Aurora look.
            </p>
          </div>
          <DashboardLookToggle showFullLabels />
        </div>
      </div>

      {/* Gmail Integration */}
      <GmailIntegration />

      {/* Security, Sessions & Data Backup (Collapsible Accordion Group) */}
      <AccordionGroup>
        <AccordionItem
          title="Security & Sessions"
          subtitle="Update your password or sign out of all active web and Android devices."
          defaultOpen
          panelClassName="space-y-6 pt-3"
        >
          <p className="text-xs text-slate-600 dark:text-slate-400 glass:text-glass-on-surface-variant">
            Changing your password automatically signs out every other device while keeping this session active.
          </p>

          <form onSubmit={handleChangePassword} className="space-y-4 max-w-md">
            <div>
              <label htmlFor="current-password" className="block text-sm text-slate-700 dark:text-slate-300 glass:text-glass-on-surface mb-1">
                Current Password
              </label>
              <input
                id="current-password"
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className={inputClass}
                required
              />
            </div>
            <div>
              <label htmlFor="new-password" className="block text-sm text-slate-700 dark:text-slate-300 glass:text-glass-on-surface mb-1">
                New Password
              </label>
              <input
                id="new-password"
                type="password"
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className={inputClass}
                required
              />
              <p className="text-xs text-slate-500 dark:text-slate-400 glass:text-glass-on-surface-variant mt-1">At least 8 characters.</p>
            </div>
            <div>
              <label htmlFor="confirm-password" className="block text-sm text-slate-700 dark:text-slate-300 glass:text-glass-on-surface mb-1">
                Confirm New Password
              </label>
              <input
                id="confirm-password"
                type="password"
                minLength={8}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className={inputClass}
                required
              />
            </div>
            <button
              type="submit"
              disabled={changingPassword}
              className="px-5 py-2 text-sm glass-btn-primary disabled:opacity-50"
            >
              {changingPassword ? 'Updating...' : 'Change Password'}
            </button>
          </form>

          <div className="pt-4 border-t border-slate-200 dark:border-slate-700 glass:border-white/15 flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-slate-800 dark:text-white glass:text-white">Sign out everywhere</p>
              <p className="text-xs text-slate-500 dark:text-slate-400 glass:text-glass-on-surface-variant">
                Revokes all active web and Android companion tokens immediately.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setConfirmLogoutAll(true)}
              className="px-4 py-2 rounded-lg border border-rose-300 dark:border-rose-700 text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/40 glass:bg-rose-500/15 glass:border-rose-400/35 glass:text-rose-200 glass:hover:bg-rose-500/25 text-sm font-medium transition-colors"
            >
              Sign Out All Devices
            </button>
          </div>
        </AccordionItem>

        <AccordionItem
          title="Data Backup & Export"
          subtitle="Download a complete JSON snapshot or CSV spreadsheet of your financial records."
          panelClassName="space-y-4 pt-3"
        >
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              disabled={exportingJson}
              onClick={() =>
                downloadFile(
                  '/export/json',
                  `expense-tracker-backup-${new Date().toISOString().slice(0, 10)}.json`,
                  setExportingJson
                )
              }
              className="px-4 py-2 text-sm glass-btn-primary disabled:opacity-50"
            >
              {exportingJson ? 'Preparing Backup...' : 'Export Full JSON Backup'}
            </button>
            <button
              type="button"
              disabled={exportingCsv}
              onClick={() => downloadFile('/export/csv', 'expenses_export.csv', setExportingCsv)}
              className="px-4 py-2 text-sm font-medium glass-btn-ghost disabled:opacity-50"
            >
              {exportingCsv ? 'Exporting...' : 'Export Expenses CSV'}
            </button>
          </div>
        </AccordionItem>
      </AccordionGroup>

      <ConfirmDialog
        isOpen={confirmLogoutAll}
        title="Sign out of all devices?"
        message="This will immediately invalidate your session on this browser, any other browsers, and the Android companion app. You will need to sign in again."
        confirmLabel="Sign Out All"
        busy={loggingOutAll}
        onConfirm={handleLogoutAll}
        onClose={() => setConfirmLogoutAll(false)}
      />
    </div>
  );
};

export default Settings;
