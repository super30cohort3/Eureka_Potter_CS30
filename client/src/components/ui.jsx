import React, { useState } from 'react';
import { AlertCircle, CheckCircle2, Info, Loader2, Plus, X } from 'lucide-react';

export function LoadingSpinner({ label = 'Loading...', inline = false }) {
  return (
    <div className={`ui-spinner ${inline ? 'ui-spinner--inline' : ''}`} role="status" aria-live="polite">
      <Loader2 className="ui-spinner__icon" size={inline ? 16 : 24} />
      {label && <span>{label}</span>}
    </div>
  );
}

export function StateBanner({ type = 'info', title, children, action, onDismiss }) {
  const Icon = type === 'error' ? AlertCircle : type === 'success' ? CheckCircle2 : Info;
  return (
    <div className={`ui-banner ui-banner--${type}`} role={type === 'error' ? 'alert' : 'status'}>
      <Icon className="ui-banner__icon" size={18} />
      <div className="ui-banner__body">
        {title && <strong>{title}</strong>}
        {children && <div className="ui-banner__text">{children}</div>}
        {action && <div className="ui-banner__action">{action}</div>}
      </div>
      {onDismiss && (
        <button type="button" className="ui-icon-btn" onClick={onDismiss} aria-label="Dismiss message">
          <X size={16} />
        </button>
      )}
    </div>
  );
}

export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="ui-empty">
      {Icon && (
        <div className="ui-empty__icon">
          <Icon size={26} strokeWidth={1.6} />
        </div>
      )}
      <h3>{title}</h3>
      {description && <p>{description}</p>}
      {action && <div className="ui-empty__action">{action}</div>}
    </div>
  );
}

export function Badge({ children, tone = 'neutral' }) {
  return <span className={`ui-badge ui-badge--${tone}`}>{children}</span>;
}

export function PageHeader({ kicker, title, description, actions, badge }) {
  return (
    <div className="page-head">
      <div className="page-head__copy">
        {(kicker || badge) && (
          <div className="page-head__meta">
            {kicker && <span className="page-kicker">{kicker}</span>}
            {badge}
          </div>
        )}
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      {actions && <div className="page-head__actions">{actions}</div>}
    </div>
  );
}

export function TagInput({
  id,
  values = [],
  onChange,
  placeholder = 'Type and press Enter',
  maxItems = 30,
  maxLength = 100,
}) {
  const [draft, setDraft] = useState('');

  const addItem = () => {
    const cleaned = draft.trim();
    if (!cleaned) return;
    if (cleaned.length > maxLength) return;
    if (values.length >= maxItems) return;
    if (values.some((v) => v.toLowerCase() === cleaned.toLowerCase())) {
      setDraft('');
      return;
    }
    onChange([...values, cleaned]);
    setDraft('');
  };

  const removeItem = (idx) => {
    onChange(values.filter((_, i) => i !== idx));
  };

  const onKeyDown = (e) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      addItem();
    } else if (e.key === 'Backspace' && !draft && values.length > 0) {
      removeItem(values.length - 1);
    }
  };

  return (
    <div className="tag-input">
      <div className="tag-input__chips">
        {values.map((item, idx) => (
          <span className="tag-chip" key={`${item}-${idx}`}>
            <span>{item}</span>
            <button
              type="button"
              onClick={() => removeItem(idx)}
              aria-label={`Remove ${item}`}
            >
              <X size={12} />
            </button>
          </span>
        ))}
      </div>
      <div className="tag-input__row">
        <input
          id={id}
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={onKeyDown}
          placeholder={placeholder}
          maxLength={maxLength}
        />
        <button
          type="button"
          className="btn-secondary btn-sm"
          onClick={addItem}
          disabled={!draft.trim() || values.length >= maxItems}
        >
          <Plus size={14} /> Add
        </button>
      </div>
      <small className="field-hint">
        {values.length}/{maxItems} items · Press Enter or comma to add
      </small>
    </div>
  );
}

export function Modal({ open, onClose, title, subtitle, children }) {
  if (!open) return null;
  return (
    <div className="ui-modal-backdrop" role="dialog" aria-modal="true" aria-label={title} onClick={onClose}>
      <div className="ui-modal" onClick={(e) => e.stopPropagation()}>
        <div className="ui-modal__head">
          <div>
            <h2>{title}</h2>
            {subtitle && <p>{subtitle}</p>}
          </div>
          <button type="button" className="ui-icon-btn" onClick={onClose} aria-label="Close modal">
            <X size={18} />
          </button>
        </div>
        <div className="ui-modal__body">{children}</div>
      </div>
    </div>
  );
}
