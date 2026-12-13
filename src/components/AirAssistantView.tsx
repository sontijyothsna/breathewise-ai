import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  Copy,
  Send,
  Trash2,
} from 'lucide-react';
import type { AirQualitySnapshot, ChatMessage } from '../types/airQuality';
import { getAqiMeta } from '../utils/aqi';

interface AirAssistantViewProps {
  snapshot: AirQualitySnapshot;
  householdContext: string;
  pendingQuestion: string | null;
  onConsumePendingQuestion: () => void;
}

function renderInlineBold(text: string): React.ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-slate-900">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

const FormattedProse: React.FC<{ content: string }> = ({ content }) => {
  const lines = content.split('\n');
  const blocks: React.ReactNode[] = [];
  let listItems: string[] = [];

  const flushList = (keyPrefix: string) => {
    if (listItems.length === 0) return;
    blocks.push(
      <ul key={keyPrefix} className="space-y-1.5 my-2 pl-1">
        {listItems.map((item, idx) => (
          <li key={idx} className="flex items-start gap-2 text-sm text-slate-700 leading-relaxed">
            <span className="text-teal-700 font-mono mt-0.5" aria-hidden="true">
              •
            </span>
            <span>{renderInlineBold(item)}</span>
          </li>
        ))}
      </ul>
    );
    listItems = [];
  };

  lines.forEach((rawLine, index) => {
    const line = rawLine.trim();
    if (!line) {
      flushList(`list-${index}`);
      return;
    }

    const bulletMatch = line.match(/^([-*]|\d+\.)\s+(.*)$/);
    if (bulletMatch) {
      listItems.push(bulletMatch[2]);
      return;
    }

    flushList(`list-before-${index}`);

    if (line.startsWith('### ') || line.startsWith('## ')) {
      const headingText = line.replace(/^#{2,3}\s+/, '');
      blocks.push(
        <h4 key={`h-${index}`} className="text-sm font-semibold text-slate-900 mt-3 mb-1">
          {renderInlineBold(headingText)}
        </h4>
      );
      return;
    }

    blocks.push(
      <p key={`p-${index}`} className="text-sm text-slate-700 leading-relaxed my-1.5">
        {renderInlineBold(line)}
      </p>
    );
  });

  flushList('list-end');

  return <div>{blocks}</div>;
};

export const AirAssistantView: React.FC<AirAssistantViewProps> = ({
  snapshot,
  householdContext,
  pendingQuestion,
  onConsumePendingQuestion,
}) => {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  const { city, current } = snapshot;
  const meta = getAqiMeta(current.us_aqi);

  const starterPrompts = [
    `What does ${current.dominantPollutant} at current levels in ${city.name} mean for daily health?`,
    `When is the safest time today to open windows and ventilate my home in ${city.name}?`,
    `How do PM2.5 and Ozone affect children differently from adults?`,
    `What type of indoor air filter or mask makes the biggest difference at AQI ${current.us_aqi}?`,
  ];

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isStreaming]);

  const sendQuestion = async (questionText: string) => {
    const trimmed = questionText.trim();
    if (!trimmed || isStreaming) return;

    setError(null);
    const userMessage: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: trimmed,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    const assistantId = `assistant-${Date.now() + 1}`;
    const assistantPlaceholder: ChatMessage = {
      id: assistantId,
      role: 'assistant',
      content: '',
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    const historySnapshot = [...messages];
    setMessages((prev) => [...prev, userMessage, assistantPlaceholder]);
    setInput('');
    setIsStreaming(true);

    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    try {
      const response = await fetch('/api/assistant/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          message: trimmed,
          history: historySnapshot.map((m) => ({ role: m.role, content: m.content })),
          snapshot,
          householdProfile: householdContext,
        }),
      });

      if (!response.ok) {
        const errPayload = (await response.json().catch(() => ({}))) as { error?: string };
        throw new Error(errPayload.error || `Request failed (${response.status})`);
      }

      const reader = response.body?.getReader();
      if (!reader) {
        throw new Error('Streaming response unavailable.');
      }

      const decoder = new TextDecoder();
      let buffer = '';
      let accumulated = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const events = buffer.split('\n\n');
        buffer = events.pop() ?? '';

        for (const event of events) {
          const line = event.trim();
          if (!line.startsWith('data:')) continue;
          const payload = line.slice(5).trim();
          if (payload === '[DONE]') continue;

          try {
            const parsed = JSON.parse(payload) as { text?: string; error?: string };
            if (parsed.error) {
              throw new Error(parsed.error);
            }
            if (parsed.text) {
              accumulated += parsed.text;
              setMessages((prev) =>
                prev.map((m) => (m.id === assistantId ? { ...m, content: accumulated } : m))
              );
            }
          } catch (parseErr) {
            if (parseErr instanceof Error && parseErr.message !== 'Unexpected end of JSON input') {
              throw parseErr;
            }
          }
        }
      }

      if (!accumulated) {
        throw new Error('No response received from AI Air Assistant.');
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      const errMessage = err instanceof Error ? err.message : 'Unable to reach AI Air Assistant.';
      setError(errMessage);
      // Remove empty assistant placeholder if nothing streamed yet
      setMessages((prev) => prev.filter((m) => !(m.id === assistantId && !m.content)));
    } finally {
      setIsStreaming(false);
    }
  };

  useEffect(() => {
    if (pendingQuestion) {
      const q = pendingQuestion;
      onConsumePendingQuestion();
      void sendQuestion(q);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingQuestion]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void sendQuestion(input);
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1500);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <div className="bg-white border border-slate-200 rounded-xl flex flex-col min-h-[600px] max-h-[calc(100vh-160px)]">
      {/* Assistant Header & Active Telemetry Context */}
      <div className="px-6 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            AI Air Assistant
          </h2>
          <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
            Context: {city.name} · US AQI {current.us_aqi} ({meta.label}) · Primary {current.dominantPollutant} · PM2.5 {current.pollutants.pm2_5} µg/m³
          </p>
        </div>

        {messages.length > 0 && (
          <button
            type="button"
            onClick={() => {
              abortControllerRef.current?.abort();
              setMessages([]);
              setError(null);
              setIsStreaming(false);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors self-start sm:self-auto whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Clear chat
          </button>
        )}
      </div>

      {/* Conversation Viewport */}
      <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
        {messages.length === 0 ? (
          <div className="max-w-2xl mx-auto py-8 space-y-6">
            <div className="space-y-2">
              <h3 className="text-base font-semibold text-slate-900">
                Ask anything about air pollution, health effects, or daily protection
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                Every answer is grounded in {city.name}&rsquo;s live air quality sensors, wind conditions, and 24-hour forecast.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {starterPrompts.map((prompt, index) => (
                <button
                  key={index}
                  type="button"
                  onClick={() => void sendQuestion(prompt)}
                  className="text-left p-4 rounded-lg border border-slate-200 bg-slate-50/60 hover:bg-slate-100/80 hover:border-slate-300 transition-colors cursor-pointer"
                >
                  <div className="text-xs font-medium text-teal-700 mb-1">
                    Suggested question
                  </div>
                  <div className="text-sm text-slate-800 leading-snug">
                    {prompt}
                  </div>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="space-y-5 max-w-3xl mx-auto">
            {messages.map((msg) => {
              const isUser = msg.role === 'user';
              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                >
                  <div className="flex items-center gap-2 text-[11px] text-slate-400 mb-1 tabular-nums">
                    <span className="font-medium text-slate-600">
                      {isUser ? 'You' : 'BreatheWise AI'}
                    </span>
                    <span>·</span>
                    <span>{msg.timestamp}</span>
                  </div>

                  <div
                    className={`rounded-xl px-4 py-3 max-w-[90%] sm:max-w-[82%] ${
                      isUser
                        ? 'bg-teal-700 text-white text-sm leading-relaxed'
                        : 'bg-slate-50 border border-slate-200 text-slate-800'
                    }`}
                  >
                    {isUser ? (
                      <p className="whitespace-pre-wrap">{msg.content}</p>
                    ) : msg.content ? (
                      <FormattedProse content={msg.content} />
                    ) : (
                      <span className="text-xs text-slate-500">
                        Analyzing {city.name} air quality…
                      </span>
                    )}
                  </div>

                  {!isUser && msg.content && !isStreaming && (
                    <button
                      type="button"
                      onClick={() => void handleCopy(msg.id, msg.content)}
                      className="mt-1.5 inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-slate-700 transition-colors cursor-pointer"
                    >
                      {copiedId === msg.id ? (
                        <>
                          <Check className="w-3 h-3 text-emerald-600" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" />
                          <span>Copy answer</span>
                        </>
                      )}
                    </button>
                  )}
                </div>
              );
            })}
            <div ref={messagesEndRef} />
          </div>
        )}

        {error && (
          <div className="max-w-3xl mx-auto flex items-start gap-2.5 p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}
      </div>

      {/* Input Composer */}
      <form
        onSubmit={handleSubmit}
        className="px-6 py-4 border-t border-slate-200 bg-slate-50/60 rounded-b-xl"
      >
        <div className="max-w-3xl mx-auto flex items-center gap-2.5">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={`Ask about ${city.name}'s air quality, pollutants, masks, or outdoor plans…`}
            disabled={isStreaming}
            className="flex-1 px-4 py-2.5 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-teal-600 disabled:opacity-60"
          />
          <button
            type="submit"
            disabled={!input.trim() || isStreaming}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-medium bg-teal-700 text-white rounded-lg hover:bg-teal-800 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" />
            <span>{isStreaming ? 'Thinking…' : 'Send'}</span>
          </button>
        </div>
      </form>
    </div>
  );
};
