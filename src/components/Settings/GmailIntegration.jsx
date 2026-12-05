import { useState, useEffect, useRef, useCallback } from 'react';
import api from '../../api/client';
import toast from 'react-hot-toast';

const GmailIntegration = () => {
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
    if (!window.confirm('Disconnect Gmail? Automatic receipt imports will stop until you reconnect.')) {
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
    <div className="bg-white dark:bg-gray-800 p-6 rounded-lg shadow">
      <h3 className="text-lg font-semibold text-gray-800 dark:text-white mb-4">
        Gmail Integration
      </h3>
      <p className="text-sm text-gray-600 dark:text-gray-400 mb-4">
        Connect your Gmail account to automatically import receipts and create expenses.
      </p>
      {isConnected ? (
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center space-x-2 text-green-600 dark:text-green-400">
            <span>✅</span>
            <span>Gmail is connected</span>
          </div>
          <button
            type="button"
            onClick={handleSync}
            disabled={isSyncing || isDisconnecting}
            className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg transition disabled:opacity-50"
          >
            {isSyncing ? 'Syncing...' : 'Sync Now'}
          </button>
          <button
            type="button"
            onClick={handleDisconnect}
            disabled={isDisconnecting || isSyncing}
            className="border border-red-300 dark:border-red-700 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 px-4 py-2 rounded-lg transition disabled:opacity-50"
          >
            {isDisconnecting ? 'Disconnecting...' : 'Disconnect'}
          </button>
          <p className="text-xs text-gray-500 dark:text-gray-400">
            Auto-sync runs every 6 hours.
          </p>
        </div>
      ) : (
        <button
          type="button"
          onClick={handleConnect}
          disabled={isLoading}
          className="bg-red-600 hover:bg-red-700 text-white px-6 py-2 rounded-lg transition disabled:opacity-50"
        >
          {isLoading ? 'Connecting...' : 'Connect Gmail'}
        </button>
      )}
    </div>
  );
};

export default GmailIntegration;