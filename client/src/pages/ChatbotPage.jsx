import React, { useEffect, useRef, useState } from 'react';
import { Bot, Send, Sparkles, Trash2, User } from 'lucide-react';
import { Badge, LoadingSpinner, PageHeader, StateBanner } from '../components/ui.jsx';
import { MarkdownMessage } from '../components/MarkdownMessage.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { sendChatMessage } from '../services/aiApi.js';
import { getFriendlyErrorMessage } from '../services/api.js';

const STARTER_PROMPTS = [
  'How do I pick a focused research topic in AI/ML?',
  'Help me draft a polite cold email to a professor.',
  'What makes a good literature review workflow?',
  'How do I evaluate if a research paper is worth replicating?',
];

export function ChatbotPage() {
  const { user } = useAuth();
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [lastModel, setLastModel] = useState('');
  const endRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  const sendPrompt = async (rawText) => {
    const text = rawText.trim();
    if (!text || sending) return;

    setError('');
    const historyToSend = messages.map(({ role, text: msgText }) => ({ role, text: msgText }));
    const userMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    setMessages((prev) => [...prev, userMessage]);
    setInput('');
    setSending(true);

    try {
      const data = await sendChatMessage({ message: text, history: historyToSend });
      if (!data || typeof data.reply !== 'string') {
        throw new Error('The AI service returned an empty reply.');
      }
      if (data.model) setLastModel(data.model);

      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: data.reply,
          model: data.model || '',
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
    } catch (err) {
      setError(getFriendlyErrorMessage(err));
      // Keep the user's message visible so they can retry, and restore text if input is empty
      setInput((curr) => curr || text);
    } finally {
      setSending(false);
      inputRef.current?.focus();
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    sendPrompt(input);
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendPrompt(input);
    }
  };

  const handleClear = () => {
    setMessages([]);
    setError('');
    setLastModel('');
  };

  return (
    <div className="page-stack chat-page">
      <PageHeader
        kicker="AI intelligence"
        title="Research AI Chatbot"
        description="Brainstorm topics, refine research questions, and plan outreach with your research assistant."
        badge={lastModel ? <Badge tone="lavender">Model: {lastModel}</Badge> : <Badge tone="aqua">POST /api/ai/chat</Badge>}
        actions={
          messages.length > 0 && (
            <button type="button" className="btn-secondary" onClick={handleClear} disabled={sending}>
              <Trash2 size={15} /> Clear chat
            </button>
          )
        }
      />

      {error && (
        <StateBanner type="error" title="Could not get an AI response" onDismiss={() => setError('')}>
          {error}
        </StateBanner>
      )}

      <div className="chat-shell">
        <div className="chat-messages" role="log" aria-live="polite" aria-label="Chat conversation">
          {messages.length === 0 ? (
            <div className="chat-empty">
              <div className="chat-empty__icon">
                <Sparkles size={26} strokeWidth={1.6} />
              </div>
              <h3>Start a research conversation</h3>
              <p>
                Ask about research directions, reading strategies, methodologies, or how to connect
                with faculty. Conversations are sent directly to <code>/api/ai/chat</code>.
              </p>
              <div className="starter-grid">
                {STARTER_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    className="starter-chip"
                    onClick={() => sendPrompt(prompt)}
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg) => (
              <div key={msg.id} className={`chat-row chat-row--${msg.role}`}>
                <div className="chat-avatar" aria-hidden="true">
                  {msg.role === 'user' ? <User size={16} /> : <Bot size={16} />}
                </div>
                <div className={`chat-bubble chat-bubble--${msg.role}`}>
                  <div className="chat-bubble__meta">
                    <strong>{msg.role === 'user' ? user?.name || 'You' : 'Eureka AI'}</strong>
                    <span>{msg.timestamp}</span>
                  </div>
                  <div className="chat-bubble__text">
                    {msg.role === 'assistant' ? <MarkdownMessage text={msg.text} /> : msg.text}
                  </div>
                  {msg.model && <small className="chat-bubble__model">{msg.model}</small>}
                </div>
              </div>
            ))
          )}

          {sending && (
            <div className="chat-row chat-row--assistant">
              <div className="chat-avatar" aria-hidden="true">
                <Bot size={16} />
              </div>
              <div className="chat-bubble chat-bubble--assistant chat-bubble--loading">
                <LoadingSpinner inline label="Thinking..." />
              </div>
            </div>
          )}

          <div ref={endRef} />
        </div>

        <form className="chat-composer" onSubmit={handleSubmit}>
          <textarea
            autoFocus
            ref={inputRef}
            rows={2}
            maxLength={4000}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Ask a research question... (Enter to send, Shift+Enter for new line)"
            disabled={sending}
            aria-label="Message input"
          />
          <button type="submit" className="btn-primary chat-send" disabled={sending || !input.trim()}>
            <Send size={16} />
            <span>Send</span>
          </button>
        </form>
      </div>
    </div>
  );
}
