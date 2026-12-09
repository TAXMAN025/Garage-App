'use client';

import { useCallback, useState } from 'react';

/** Inline confirmation banner for mock actions ("Saved", "Approved"…). */
export function useNotice() {
  const [msg, setMsg] = useState<{ text: string; tone: 'success' | 'info' | 'danger' } | null>(
    null,
  );
  const show = useCallback((text: string, tone: 'success' | 'info' | 'danger' = 'success') => {
    setMsg({ text, tone });
    setTimeout(() => setMsg(null), 3500);
  }, []);
  const node = msg ? (
    <div
      role="status"
      className={`rounded-md px-g4 py-g3 text-body ${msg.tone === 'success' ? 'bg-successBg text-onStatusBg' : msg.tone === 'danger' ? 'bg-dangerBg text-onStatusBg' : 'bg-bgTint text-textPrimary'}`}
    >
      {msg.text}
    </div>
  ) : null;
  return { show, node };
}
