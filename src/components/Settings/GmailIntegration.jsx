import { useState, useEffect, useRef, useCallback } from 'react';
import { Link } from 'react-router-dom';
import api from '../../api/client';
import toast from 'react-hot-toast';
import { useConfirm } from '../../context/ConfirmContext';

const GmailIntegration = () => {
  const confirm = useConfirm();
  const [isConnected, setIsConnected] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isDisconnecting, setIsDisconnecting] = useState(false);
  const pollTimerRef = useRef(null);

  const checkGmailStatus = useCallback(async () => {
    try {
      const res = await api.get('/auth/gmail/status');
      const connected = Boolean(res.data?.connected);
      setIsConnected(connected);
      return connected;
    } catch {
      setIsConnected(false);
      return false;
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    api.get('/auth/gmail/status')
      .then((res) => {
        if (!cancelled) setIsConnected(Boolean(res.data?.connected));
      })
      .catch(() => {
        if (!cancelled) setIsConnected(false);
      });
    return () => {
      cancelled = true;
      if (pollTimerRef.current) {
        clearInterval(pollTimerRef.current);
        pollTimerRef.current = null;
      }
    };
  }, []);

  const handleConnect = async () => {
    setIsLoading(true);
    try {
      const res = await api.get('/auth/gmail');
      const { authUrl } = res.data;

      const width = 500;
      const height = 600;
      const left = window.screenX + (window.outerWidth - width) / 2;
      const top = window.screenY + (window.outerHeight - height) / 2;
      const popup = window.open(
        authUrl,
        'gmail-auth',
        `width=${width},height=${height},left=${left},top=${top}`
      );

      if (!popup) {
        toast.error('Popup was blocked. Please allow popups for this site and try again.');
        setIsLoading(false);
        return;
      }

      if (pollTimerRef.current) {
        clearInterval(pollTimerRef.current);
      }

      pollTimerRef.current = setInterval(async () => {
        if (popup.closed) {
          clearInterval(pollTimerRef.current);
          pollTimerRef.current = null;
          const connected = await checkGmailStatus();
          setIsLoading(false);
          if (connected) {
            toast.success('Gmail connected successfully!');
          } else {
            toast.error('Gmail connection was not completed.');
          }
        }
      }, 1000);
    } catch {
      toast.error('Failed to initiate Gmail connection.');
      setIsLoading(false);
    }
  };

  const handleDisconnect = async () => {
    const ok = await confirm({
      title: 'Disconnect Gmail?',
      message: 'Automatic receipt imports will stop until you reconnect your Gmail account.',
      confirmLabel: 'Disconnect',
      variant: 'danger',
    });
    if (!ok) {
      return;
    }
    setIsDisconnecting(true);
    try {
      await api.post('/auth/gmail/disconnect');
      setIsConnected(false);
      toast.success('Gmail disconnected.');
    } catch (error) {
      toast.error(error.response?.data?.error || 'Failed to disconnect Gmail.');
    } finally {
      setIsDisconnecting(false);
    }
  };

  // ✅ Manually trigger sync
  const handleSync = async () => {
    setIsSyncing(true);
    try {
      const res = await api.post('/gmail/sync');
      toast.success(res.data.message || 'Sync completed!');
    } catch (error) {
      toast.error(error.response?.data?.error || 'Sync failed.');
    } finally {
      setIsSyncing(false);
    }
  };

  return (
    <div className="glass-surface p-6">
      <h3 className="text-lg font-semibold text-gray-800 dark:text-white glass:text-white mb-4">
        Gmail Integration
      </h3>
      <p className="text-sm text-gray-600 dark:text-gray-400 glass:text-glass-on-surface-variant mb-4">
        Connect your Gmail account to import transaction alerts from{' '}
        <span className="font-medium text-gray-800 dark:text-gray-200 glass:text-white">
          YES BANK, ICICI Bank, Amazon Pay, HDFC Bank, Axis Bank, SBI, Union Bank, and other Indian banks
        </span>{' '}
        into your Pending review queue.
      </p>
      {isConnected ? (
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center space-x-2 text-green-600 dark:text-green-400 glass:text-emerald-300 font-medium">
            <span>✅</span>
            <span>Gmail is connected</span>
          </div>
          <button
            type="button"
            onClick={handleSync}
            disabled={isSyncing || isDisconnecting}
            className="px-4 py-2 text-sm glass-btn-primary disabled:opacity-50"
          >
            {isSyncing ? 'Syncing...' : 'Sync Now'}
          </button>
          <Link
            to="/pending"
            className="px-4 py-2 text-sm font-medium glass-btn-ghost"
          >
            View Pending Queue
          </Link>
          <button
            type="button"
            onClick={handleDisconnect}
            disabled={isDisconnecting || isSyncing}
            className="border border-red-300 dark:border-red-700 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 glass:bg-rose-500/15 glass:border-rose-400/35 glass:text-rose-200 glass:hover:bg-rose-500/25 glass:rounded-[0.875rem] px-4 py-2 text-sm font-medium rounded-lg transition disabled:opacity-50"
          >
            {isDisconnecting ? 'Disconnecting...' : 'Disconnect'}
          </button>
          <p className="text-xs text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant">
            Auto-sync runs every 6 hours.
          </p>
        </div>
      ) : (
        <button
          type="button"
          onClick={handleConnect}
          disabled={isLoading}
          className="bg-red-600 hover:bg-red-700 text-white px-6 py-2 text-sm font-semibold rounded-lg transition glass:bg-white glass:text-[#2f3131] glass:hover:bg-[#e2e2e2] glass:rounded-[0.875rem] disabled:opacity-50"
        >
          {isLoading ? 'Connecting...' : 'Connect Gmail'}
        </button>
      )}
    </div>
  );
};

export default GmailIntegration;