import React, { useState, useEffect, useRef, useCallback } from 'react';

export interface CommandPaletteProps {
  isVisible: boolean;
  onSubmit: (text: string) => void;
  onClose: () => void;
}

const HISTORY_KEY = 'dudu_chat_history';
const MAX_HISTORY = 5;

function loadHistory(): string[] {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    if (raw) return JSON.parse(raw) as string[];
  } catch {
    // ignore
  }
  return [];
}

function saveHistory(history: string[]): void {
  localStorage.setItem(HISTORY_KEY, JSON.stringify(history.slice(0, MAX_HISTORY)));
}

const CommandPalette: React.FC<CommandPaletteProps> = ({
  isVisible,
  onSubmit,
  onClose,
}) => {
  const [input, setInput] = useState('');
  const [history, setHistory] = useState<string[]>(loadHistory);
  const inputRef = useRef<HTMLInputElement>(null);

  // Listen for Tauri toggle event
  useEffect(() => {
    let unlisten: (() => void) | null = null;
    let mounted = true;

    const setup = async () => {
      try {
        const { listen } = await import('@tauri-apps/api/event');
        const u = await listen<void>('toggle-command-palette', () => {
          // Parent handles visibility toggle via this event
        });
        if (mounted) unlisten = u;
      } catch {
        // Not in Tauri env
      }
    };
    setup();

    return () => {
      mounted = false;
      unlisten?.();
    };
  }, []);

  // Auto-focus when visible
  useEffect(() => {
    if (isVisible) {
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [isVisible]);

  const handleSubmit = useCallback(() => {
    const trimmed = input.trim();
    if (!trimmed) return;

    onSubmit(trimmed);

    // Update history
    const newHistory = [trimmed, ...history.filter((h) => h !== trimmed)].slice(
      0,
      MAX_HISTORY,
    );
    setHistory(newHistory);
    saveHistory(newHistory);

    setInput('');
    onClose();
  }, [input, history, onSubmit, onClose]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        handleSubmit();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    },
    [handleSubmit, onClose],
  );

  if (!isVisible) return null;

  return (
    <div className="dudu-palette-overlay" onClick={onClose}>
      <div
        className="dudu-palette"
        onClick={(e) => e.stopPropagation()}
      >
        <input
          ref={inputRef}
          className="dudu-palette-input"
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="🐾 跟 Dudu 说..."
        />
        {history.length > 0 && (
          <ul className="dudu-palette-history">
            {history.map((item, i) => (
              <li
                key={`${item}-${i}`}
                className="dudu-palette-history-item"
                onClick={() => {
                  setInput(item);
                  inputRef.current?.focus();
                }}
              >
                {item}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
};

export default CommandPalette;
