import { useState, useEffect } from 'react';
import api from '../../api/client';
import toast from 'react-hot-toast';
import { renderMarkdownBoldSegments } from '../../utils/phase3';

const OPT_IN_STORAGE_KEY = 'copilot_opt_in_v1';

const FormattedText = ({ text }) => {
  const segments = renderMarkdownBoldSegments(text);
  return (
    <span>
      {segments.map((seg, i) =>
        seg.bold ? (
          <strong key={i} className="font-semibold text-gray-900 dark:text-white glass:text-white">
            {seg.text}
          </strong>
        ) : (
          <span key={i}>{seg.text}</span>
        )
      )}
    </span>
  );
};

const CopilotPage = () => {
  const [optIn, setOptIn] = useState(() => {
    try {
      return window.localStorage.getItem(OPT_IN_STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const [prompts, setPrompts] = useState([]);
  const [question, setQuestion] = useState('');
  const [asking, setAsking] = useState(false);
  const [messages, setMessages] = useState([]);

  useEffect(() => {
    if (!optIn) return undefined;
    let cancelled = false;
    api
      .get('/copilot/prompts')
      .then((res) => {
        if (!cancelled) setPrompts(res.data?.prompts || []);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [optIn]);

  const updateOptIn = (nextVal) => {
    setOptIn(nextVal);
    try {
      window.localStorage.setItem(OPT_IN_STORAGE_KEY, String(nextVal));
    } catch {
      // Ignore storage failures in private browsing
    }
    toast.success(nextVal ? 'AI Finance Copilot enabled' : 'Copilot access paused');
  };

  const askQuestion = async (rawQ) => {
    const q = (rawQ ?? question).trim();
    if (!q || !optIn) return;
    setQuestion('');
    setMessages((prev) => [...prev, { id: `u-${Date.now()}`, role: 'user', text: q }]);
    setAsking(true);

    try {
      const res = await api.post('/copilot/ask', { question: q, optIn: true });
      const data = res.data;
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: data.answer,
          metrics: data.metrics || [],
          table: data.table || null,
          followUps: data.followUps || [],
          toolUsed: data.toolUsed,
          latencyMs: data.latencyMs,
          piiRedacted: data.piiRedacted,
        },
      ]);
    } catch (error) {
      const msg = error.response?.data?.error || 'Could not answer that question right now.';
      toast.error(msg);
      setMessages((prev) => [
        ...prev,
        { id: `e-${Date.now()}`, role: 'assistant', text: msg, error: true },
      ]);
    } finally {
      setAsking(false);
    }
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="page-title text-gray-800 dark:text-white glass:text-white glass-text-shadow flex items-center gap-2">
            <span aria-hidden="true">✨</span>
            <span>Ask Your Money — Finance Copilot</span>
          </h1>
          <p className="text-xs text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant mt-0.5">
            100% ledger-grounded answers & Home Loan what-if simulations in under 3 seconds.
          </p>
        </div>

        {optIn && (
          <button
            type="button"
            onClick={() => updateOptIn(false)}
            className="px-3 py-1.5 text-xs font-medium glass-btn-ghost"
          >
            Pause Copilot Access
          </button>
        )}
      </div>

      {!optIn ? (
        <div className="glass-surface p-6 sm:p-8 space-y-4">
          <div className="flex items-start gap-3">
            <span className="text-2xl" aria-hidden="true">🛡️</span>
            <div className="space-y-2">
              <h2 className="text-lg font-semibold text-gray-800 dark:text-white glass:text-white">
                Privacy-First Opt-In Required
              </h2>
              <p className="text-sm text-gray-600 dark:text-gray-300 glass:text-glass-on-surface-variant">
                Ask Your Money runs strict user-scoped ledger & loan tools directly on the server.
                No raw SQL is ever generated, and PII (email addresses, account last4 digits, and folio numbers) is stripped automatically.
              </p>
              <ul className="text-xs text-gray-600 dark:text-gray-300 glass:text-glass-on-surface-variant space-y-1 list-disc list-inside">
                <li>Period comparisons (e.g., &quot;How much did I spend on food delivery in Q3 vs Q4?&quot;)</li>
                <li>Spending spike attribution (e.g., &quot;Why was October spending higher than average?&quot;)</li>
                <li>Loan prepayment simulator (e.g., &quot;How much interest & tenure do I save if I prepay ₹2,00,000?&quot;)</li>
                <li>Net Worth, Safe-to-Spend & upcoming bill checks</li>
              </ul>
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => updateOptIn(true)}
                  className="px-5 py-2.5 text-sm font-semibold glass-btn-primary"
                >
                  Enable Ask Your Money
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <>
          {/* Suggested prompts */}
          {prompts.length > 0 && (
            <div className="glass-surface p-4 space-y-2">
              <p className="text-xs font-medium text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant">
                Try asking:
              </p>
              <div className="flex flex-wrap gap-2">
                {prompts.map((p) => (
                  <button
                    key={p}
                    type="button"
                    disabled={asking}
                    onClick={() => askQuestion(p)}
                    className="px-3 py-1.5 rounded-full text-xs font-medium bg-indigo-50 text-indigo-700 hover:bg-indigo-100 dark:bg-indigo-900/50 dark:text-indigo-200 glass:bg-white/10 glass:text-glass-secondary glass:border glass:border-white/15 glass:hover:bg-white/20 transition disabled:opacity-50"
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Conversation thread */}
          <div className="space-y-4">
            {messages.length === 0 ? (
              <div className="glass-surface p-8 text-center text-sm text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant">
                Pick a question above or type anything about your spending, budgets, bills, loans, or Net Worth.
              </div>
            ) : (
              messages.map((msg) => (
                <div
                  key={msg.id}
                  className={
                    msg.role === 'user'
                      ? 'flex justify-end'
                      : 'flex justify-start'
                  }
                >
                  {msg.role === 'user' ? (
                    <div className="max-w-xl px-4 py-2.5 rounded-2xl bg-blue-600 text-white text-sm glass:bg-white/20 glass:border glass:border-white/25">
                      {msg.text}
                    </div>
                  ) : (
                    <div className="glass-surface p-5 w-full space-y-4">
                      <div className="text-sm text-gray-800 dark:text-gray-100 glass:text-glass-on-surface leading-relaxed">
                        <FormattedText text={msg.text} />
                      </div>

                      {Array.isArray(msg.metrics) && msg.metrics.length > 0 && (
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          {msg.metrics.map((m) => (
                            <div key={m.label} className="glass-subcard p-3">
                              <p className="text-[11px] text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant">
                                {m.label}
                              </p>
                              <p className="text-base font-bold text-gray-800 dark:text-white glass:text-white tabular-nums mt-0.5">
                                {m.value}
                              </p>
                            </div>
                          ))}
                        </div>
                      )}

                      {msg.table && Array.isArray(msg.table.rows) && msg.table.rows.length > 0 && (
                        <div className="overflow-x-auto glass-subcard p-2">
                          <table className="w-full text-xs">
                            <thead>
                              <tr className="text-left text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant border-b border-gray-200/70 dark:border-gray-700 glass:border-white/10">
                                {msg.table.columns.map((col) => (
                                  <th key={col} className="py-1.5 px-2 font-medium">
                                    {col}
                                  </th>
                                ))}
                              </tr>
                            </thead>
                            <tbody>
                              {msg.table.rows.map((row, rIdx) => (
                                <tr
                                  key={rIdx}
                                  className="border-b last:border-none border-gray-100 dark:border-gray-800 glass:border-white/5"
                                >
                                  {row.map((cell, cIdx) => (
                                    <td
                                      key={cIdx}
                                      className="py-1.5 px-2 text-gray-700 dark:text-gray-200 glass:text-glass-on-surface tabular-nums"
                                    >
                                      {cell}
                                    </td>
                                  ))}
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-gray-200/60 dark:border-gray-700 glass:border-white/10">
                        <span className="text-[11px] text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant">
                          ⚡ {msg.latencyMs || 1}ms · Tool: {msg.toolUsed || 'ledger'} · Ledger-grounded · PII redacted
                        </span>
                        {Array.isArray(msg.followUps) && msg.followUps.length > 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            {msg.followUps.map((f) => (
                              <button
                                key={f}
                                type="button"
                                disabled={asking}
                                onClick={() => askQuestion(f)}
                                className="px-2.5 py-1 rounded-full text-[11px] glass-btn-ghost disabled:opacity-40"
                              >
                                {f}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>

          {/* Query composer */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              askQuestion();
            }}
            className="glass-surface p-3 flex items-center gap-3 sticky bottom-4 z-20"
          >
            <input
              type="text"
              placeholder='Ask anything… e.g. "How much interest do I save if I prepay ₹2,00,000?"'
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              className="flex-1 px-4 py-2.5 text-sm glass-input"
              maxLength={500}
            />
            <button
              type="submit"
              disabled={asking || !question.trim()}
              className="px-5 py-2.5 text-sm font-semibold glass-btn-primary disabled:opacity-40"
            >
              {asking ? 'Analyzing...' : 'Ask'}
            </button>
          </form>
        </>
      )}
    </div>
  );
};

export default CopilotPage;
