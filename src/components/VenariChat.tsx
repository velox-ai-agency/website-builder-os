import React, { useEffect, useRef, useState } from 'react';
import { Send, X, RotateCcw } from 'lucide-react';
import { api } from '../lib/api';
import { BrandMark } from './Icons';
import type { VenariMessage } from '../types';

interface VenariChatProps {
  open: boolean;
  onClose: () => void;
  activeRunId?: string;
  activeTab: string;
}

export const VenariChat: React.FC<VenariChatProps> = ({ open, onClose, activeRunId, activeTab }) => {
  const [messages, setMessages] = useState<VenariMessage[]>([]);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    api.venariGet().then((r) => setMessages(r.messages)).catch(() => {});
  }, [open]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, open]);

  if (!open) return null;

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    const val = text.trim();
    if (!val || sending) return;
    setText('');
    setSending(true);
    try {
      const res = await api.venariSend(val, { runId: activeRunId, tab: activeTab });
      setMessages(res.messages);
    } finally {
      setSending(false);
    }
  };

  return (
    <div
      style={{
        position: 'fixed',
        right: 20,
        bottom: 82,
        zIndex: 150,
        width: 'min(92vw, 370px)',
        height: 'min(72vh, 520px)',
        borderRadius: 20,
        border: '1px solid var(--line)',
        background: 'var(--surface)',
        boxShadow: '0 22px 64px rgba(0,0,0,0.45)',
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 16px', borderBottom: '1px solid var(--line)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
          <BrandMark size={26} />
          <div>
            <div style={{ fontSize: 14, fontWeight: 600 }}>Website Builder OS</div>
            <div style={{ fontSize: 11, color: 'var(--muted)' }}>Studio assistant</div>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 4 }}>
          <button
            type="button"
            className="btn-ghost"
            style={{ padding: 6 }}
            title="New conversation"
            onClick={async () => {
              const r = await api.venariNew();
              setMessages(r.messages);
            }}
          >
            <RotateCcw size={14} />
          </button>
          <button type="button" className="btn-ghost" style={{ padding: 6 }} onClick={onClose} aria-label="Close chat">
            <X size={16} />
          </button>
        </div>
      </div>

      <div style={{ flex: 1, overflowY: 'auto', padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
        {messages.length === 0 && (
          <div style={{ fontSize: 13, color: 'var(--muted)', padding: '14px 4px', lineHeight: 1.5 }}>
            Ask about your current search, design picks, creative brief, built websites, or next steps.
          </div>
        )}
        {messages.map((m) => (
          <div
            key={m.id}
            style={{
              alignSelf: m.role === 'user' ? 'flex-end' : 'flex-start',
              maxWidth: '86%',
              padding: '9px 13px',
              borderRadius: 14,
              fontSize: 13,
              lineHeight: 1.45,
              background: m.role === 'user' ? 'var(--accent)' : 'var(--raised)',
              color: m.role === 'user' ? '#fff' : 'var(--text)',
              border: m.role === 'user' ? 'none' : '1px solid var(--line)',
            }}
          >
            {m.text}
          </div>
        ))}
        {sending && (
          <div style={{ alignSelf: 'flex-start', padding: '9px 13px', borderRadius: 14, background: 'var(--raised)', border: '1px solid var(--line)', color: 'var(--muted)', fontSize: 12.5, display: 'flex', alignItems: 'center', gap: 8 }}>
            <span className="lv-spin-inline" /> Thinking...
          </div>
        )}
        <div ref={endRef} />
      </div>

      <form onSubmit={send} style={{ display: 'flex', gap: 8, padding: 12, borderTop: '1px solid var(--line)' }}>
        <input
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Ask anything..."
          style={{ flex: 1, padding: '9px 12px', borderRadius: 999, border: '1px solid var(--line)', background: 'var(--raised)', color: 'var(--text)', fontSize: 13 }}
        />
        <button type="submit" className="btn-primary" disabled={sending || !text.trim()} style={{ borderRadius: 999, padding: '9px 13px' }}>
          <Send size={14} />
        </button>
      </form>
    </div>
  );
};
