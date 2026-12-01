import { useState, useRef, useEffect } from 'react';
import {
  Sparkles, X, Send, RotateCcw, AlertCircle, Info, CheckCircle2,
} from 'lucide-react';
import { api } from '@/services/api';
import { useGlobalFilters } from '@/context/FilterContext';

const STARTER_PROMPTS = [
  'Which wards and zones are most affected right now?',
  'How many complaints are pending vs resolved?',
  'Summarize repeat complaints and high-risk areas',
  'Compare department performance and pending actions',
  'What complaint trends and emerging issues are rising?',
];

export default function AiAssistantDrawer({ open, onClose }) {
  const { dateRange, dateRangeParam } = useGlobalFilters();
  const [scopeMode, setScopeMode] = useState('active'); // 'active' | 'all'
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [lastFailedPrompt, setLastFailedPrompt] = useState(null);

  const inputRef = useRef(null);
  const endRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    const timer = setTimeout(() => inputRef.current?.focus(), 80);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      clearTimeout(timer);
    };
  }, [open, onClose]);

  useEffect(() => {
    if (open) {
      endRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, sending, open]);

  if (!open) return null;

  const effectiveDateRange = scopeMode === 'all' ? 'all' : dateRangeParam;
  const effectiveLabel = scopeMode === 'all' ? 'All records' : dateRange;

  async function sendQuestion(rawQuestion, isRetry = false) {
    const question = rawQuestion.trim();
    if (!question || sending) return;

    setLastFailedPrompt(null);

    const nonErrorMessages = messages.filter((m) => !m.isError);
    const historySource =
      isRetry &&
      nonErrorMessages.length > 0 &&
      nonErrorMessages[nonErrorMessages.length - 1].role === 'user' &&
      nonErrorMessages[nonErrorMessages.length - 1].content === question
        ? nonErrorMessages.slice(0, -1)
        : nonErrorMessages;

    const history = historySource.map((m) => ({
      role: m.role,
      content: m.content,
    }));

    if (!isRetry) {
      setMessages((prev) => [
        ...prev,
        { id: `u-${Date.now()}`, role: 'user', content: question },
      ]);
      setInput('');
    } else {
      setMessages((prev) => prev.filter((m) => !m.isError));
    }

    setSending(true);
    try {
      const reply = await api.askAi({
        message: question,
        history,
        dateRange: effectiveDateRange,
      });

      if (!reply || typeof reply.answer !== 'string' || !reply.answer.trim()) {
        throw new Error('The AI assistant returned an empty or invalid response.');
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          content: reply.answer,
          keyStats: Array.isArray(reply.keyStats) ? reply.keyStats : [],
          recommendations: Array.isArray(reply.recommendations) ? reply.recommendations : [],
          dataNotice: typeof reply.dataNotice === 'string' ? reply.dataNotice : '',
          scopeLabel: reply.scopeLabel || effectiveLabel,
        },
      ]);
    } catch (err) {
      setLastFailedPrompt(question);
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: 'assistant',
          isError: true,
          content: err?.message || 'Unable to reach the AI assistant right now.',
        },
      ]);
    } finally {
      setSending(false);
    }
  }

  function handleSubmit(e) {
    e.preventDefault();
    sendQuestion(input);
  }

  function handleReset() {
    setMessages([]);
    setLastFailedPrompt(null);
    setInput('');
    inputRef.current?.focus();
  }

  return (
    <div className="fixed inset-0 z-[60] flex justify-end">
      <div
        className="absolute inset-0 bg-navy-950/40 animate-fade-in"
        onClick={onClose}
      />

      <aside
        aria-label="Grievance Intelligence AI Assistant"
        className="relative w-full sm:w-[460px] max-w-full bg-gray-50 h-full shadow-2xl border-l border-gray-200 flex flex-col animate-slide-in"
      >
        {/* Header */}
        <div className="bg-white px-5 py-4 border-b border-gray-200 flex items-start justify-between gap-3 shrink-0">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-navy-800 text-teal-300 flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-semibold text-navy-900 truncate">
                Grievance Intelligence Assistant
              </h2>
              <p className="text-xs text-gray-500 mt-0.5 truncate">
                Grounded in live complaint &amp; ward records
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {messages.length > 0 && (
              <button
                type="button"
                onClick={handleReset}
                title="Clear conversation"
                aria-label="Clear conversation"
                className="p-2 rounded-lg text-gray-400 hover:text-navy-700 hover:bg-gray-100"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close AI Assistant"
              className="p-2 -mr-1 rounded-lg text-gray-400 hover:text-navy-700 hover:bg-gray-100"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Scope switcher */}
        <div className="bg-white px-5 py-2.5 border-b border-gray-100 flex items-center justify-between gap-2 text-xs shrink-0">
          <span className="text-gray-500">Data scope:</span>
          <div className="flex items-center gap-1 bg-gray-100 rounded-md p-0.5">
            <button
              type="button"
              onClick={() => setScopeMode('active')}
              className={`px-2.5 py-1 rounded text-xs font-medium transition-colors ${
                scopeMode === 'active'
                  ? 'bg-white text-navy-800 shadow-sm'
                  : 'text-gray-500 hover:text-navy-700'
              }`}
            >
              {dateRange}
            </button>
            <button
              type="button"
              onClick={() => setScopeMode('all')}
              className={`px-2.5 py-1 rounded text-xs font-medium transition-colors ${
                scopeMode === 'all'
                  ? 'bg-white text-navy-800 shadow-sm'
                  : 'text-gray-500 hover:text-navy-700'
              }`}
            >
              All records
            </button>
          </div>
        </div>

        {/* Chat thread */}
        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
          {messages.length === 0 ? (
            <div className="space-y-4 pt-2">
              <div className="bg-white rounded-xl border border-gray-200 p-4 shadow-sm">
                <p className="text-sm font-medium text-navy-900">
                  Ask about complaints, wards, departments, or trends
                </p>
                <p className="text-xs text-gray-500 mt-1 leading-relaxed">
                  Answers are generated directly from your live database records and support multi-turn follow-up questions.
                </p>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide px-1">
                  Suggested questions
                </p>
                {STARTER_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => sendQuestion(prompt)}
                    className="w-full text-left px-3.5 py-2.5 rounded-lg bg-white border border-gray-200 hover:border-navy-300 hover:bg-navy-50/40 text-sm text-navy-800 transition-colors shadow-sm"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg) => {
              if (msg.role === 'user') {
                return (
                  <div key={msg.id} className="flex justify-end">
                    <div className="max-w-[85%] rounded-xl rounded-br-sm bg-navy-800 text-white px-4 py-2.5 text-sm leading-relaxed shadow-sm">
                      {msg.content}
                    </div>
                  </div>
                );
              }

              if (msg.isError) {
                return (
                  <div key={msg.id} className="flex justify-start">
                    <div className="max-w-[92%] rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700 space-y-2">
                      <div className="flex items-start gap-2">
                        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                        <p className="text-xs leading-relaxed">{msg.content}</p>
                      </div>
                      {lastFailedPrompt && (
                        <button
                          type="button"
                          onClick={() => sendQuestion(lastFailedPrompt, true)}
                          className="text-xs font-semibold text-red-800 underline hover:no-underline"
                        >
                          Retry question
                        </button>
                      )}
                    </div>
                  </div>
                );
              }

              return (
                <div key={msg.id} className="flex justify-start">
                  <div className="w-full max-w-[94%] rounded-xl rounded-bl-sm bg-white border border-gray-200 px-4 py-3.5 shadow-sm space-y-3">
                    <p className="text-sm text-navy-900 leading-relaxed whitespace-pre-line">
                      {msg.content}
                    </p>

                    {msg.keyStats?.length > 0 && (
                      <div className="grid grid-cols-2 gap-2 pt-1">
                        {msg.keyStats.map((stat, idx) => (
                          <div
                            key={`${stat.label}-${idx}`}
                            className="p-2.5 rounded-lg bg-gray-50 border border-gray-100"
                          >
                            <p className="text-[11px] text-gray-500 truncate">{stat.label}</p>
                            <p className="text-sm font-semibold text-navy-900 mt-0.5 tabular-nums">
                              {stat.value}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}

                    {msg.recommendations?.length > 0 && (
                      <div className="pt-1 border-t border-gray-100">
                        <p className="text-xs font-semibold text-navy-800 mb-1.5 flex items-center gap-1.5">
                          <CheckCircle2 className="w-3.5 h-3.5 text-teal-600" />
                          Recommendations
                        </p>
                        <ul className="space-y-1.5">
                          {msg.recommendations.map((rec, idx) => (
                            <li key={idx} className="text-xs text-gray-700 leading-relaxed flex items-start gap-2">
                              <span className="w-1.5 h-1.5 rounded-full bg-teal-500 mt-1.5 shrink-0" />
                              <span>{rec}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {msg.dataNotice && (
                      <div className="flex items-start gap-2 p-2.5 rounded-lg bg-amber-50 border border-amber-100 text-xs text-amber-900">
                        <Info className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-600" />
                        <span>{msg.dataNotice}</span>
                      </div>
                    )}

                    <div className="text-[11px] text-gray-400">
                      Scope: {msg.scopeLabel}
                    </div>
                  </div>
                </div>
              );
            })
          )}

          {sending && (
            <div className="flex justify-start">
              <div className="rounded-xl rounded-bl-sm bg-white border border-gray-200 px-4 py-3 shadow-sm flex items-center gap-2 text-xs text-gray-500">
                <span className="w-3.5 h-3.5 border-2 border-navy-600 border-t-transparent rounded-full animate-spin" />
                Analyzing grievance records…
              </div>
            </div>
          )}

          <div ref={endRef} />
        </div>

        {/* Input form */}
        <form
          onSubmit={handleSubmit}
          className="bg-white px-4 py-3 border-t border-gray-200 shrink-0"
        >
          <div className="flex items-center gap-2">
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask a question or follow-up…"
              disabled={sending}
              maxLength={1500}
              className="input flex-1 py-2.5 text-sm"
            />
            <button
              type="submit"
              disabled={!input.trim() || sending}
              aria-label="Send question"
              className="btn-primary !px-3.5 !py-2.5 shrink-0"
            >
              <Send className="w-4 h-4" />
            </button>
          </div>
        </form>
      </aside>
    </div>
  );
}
