import React, { useEffect, useState } from 'react';
import { MessageCircle, X } from 'lucide-react';
import { ChatbotPage } from '../pages/ChatbotPage.jsx';

export function ChatbotWidget({ open: controlledOpen, onOpenChange }) {
  const [internalOpen, setInternalOpen] = useState(false);
  const isControlled = typeof controlledOpen === 'boolean';
  const open = isControlled ? controlledOpen : internalOpen;

  const setOpen = (next) => {
    const value = typeof next === 'function' ? next(open) : next;
    if (isControlled) {
      onOpenChange?.(value);
    } else {
      setInternalOpen(value);
    }
  };

  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(() => document.querySelector('.chatbot-widget__body textarea')?.focus(), 80);
    return () => window.clearTimeout(timer);
  }, [open]);

  return (
    <div className={`chatbot-widget ${open ? 'is-open' : ''}`}>
      {open && (
        <section className="chatbot-widget__panel" aria-label="EUREKA research assistant">
          <header>
            <div>
              <strong>Research assistant</strong>
              <span>Ask, explore and refine ideas</span>
            </div>
            <button type="button" className="ui-icon-btn" onClick={() => setOpen(false)} aria-label="Close assistant">
              <X size={18} />
            </button>
          </header>
          <div className="chatbot-widget__body">
            <ChatbotPage />
          </div>
        </section>
      )}
      <button
        type="button"
        className="chatbot-widget__trigger"
        onClick={() => setOpen((v) => !v)}
        aria-label={open ? 'Close research assistant' : 'Open research assistant'}
      >
        {open ? <X size={22} /> : <MessageCircle size={22} />}
      </button>
    </div>
  );
}
