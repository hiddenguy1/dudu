import {
  useState,
  useEffect,
  useRef,
  useCallback,
  useImperativeHandle,
  forwardRef,
} from 'react';

export interface ChatBubbleProps {
  isVisible: boolean;
  isStreaming: boolean;
}

export interface ChatBubbleHandle {
  appendDelta: (text: string) => void;
  clear: () => void;
}

const CHAR_INTERVAL = 50; // 50ms per char
const FADE_DELAY = 3000; // 3s no new content → fade out

const ChatBubble = forwardRef<ChatBubbleHandle, ChatBubbleProps>(
  ({ isVisible, isStreaming }, ref) => {
    const [displayedText, setDisplayedText] = useState('');
    const bufferRef = useRef('');
    const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
    const fadeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const [fading, setFading] = useState(false);

    // Flush remaining buffer immediately
    const flushBuffer = useCallback(() => {
      if (bufferRef.current.length > 0) {
        const remaining = bufferRef.current;
        bufferRef.current = '';
        setDisplayedText((prev) => prev + remaining);
      }
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    }, []);

    // Start char-by-char typing from buffer
    const startTyping = useCallback(() => {
      if (timerRef.current) return;
      timerRef.current = setInterval(() => {
        if (bufferRef.current.length === 0) {
          if (timerRef.current) {
            clearInterval(timerRef.current);
            timerRef.current = null;
          }
          return;
        }
        const ch = bufferRef.current[0];
        bufferRef.current = bufferRef.current.slice(1);
        setDisplayedText((prev) => prev + ch);
      }, CHAR_INTERVAL);
    }, []);

    // Reset fade timer on new content
    const resetFadeTimer = useCallback(() => {
      setFading(false);
      if (fadeTimerRef.current) {
        clearTimeout(fadeTimerRef.current);
      }
      fadeTimerRef.current = setTimeout(() => {
        setFading(true);
      }, FADE_DELAY);
    }, []);

    useImperativeHandle(
      ref,
      () => ({
        appendDelta(text: string) {
          bufferRef.current += text;
          resetFadeTimer();
          startTyping();
        },
        clear() {
          bufferRef.current = '';
          setDisplayedText('');
          setFading(false);
          if (timerRef.current) {
            clearInterval(timerRef.current);
            timerRef.current = null;
          }
          if (fadeTimerRef.current) {
            clearTimeout(fadeTimerRef.current);
            fadeTimerRef.current = null;
          }
        },
      }),
      [resetFadeTimer, startTyping],
    );

    // When streaming ends, flush remaining buffer
    useEffect(() => {
      if (!isStreaming) {
        flushBuffer();
      }
    }, [isStreaming, flushBuffer]);

    // Cleanup on unmount
    useEffect(() => {
      return () => {
        if (timerRef.current) clearInterval(timerRef.current);
        if (fadeTimerRef.current) clearTimeout(fadeTimerRef.current);
      };
    }, []);

    if (!isVisible && !displayedText) return null;

    return (
      <div
        className={`dudu-bubble ${fading ? 'dudu-bubble--exit' : 'dudu-bubble--enter'}`}
      >
        <span>{displayedText}</span>
        {isStreaming && <span className="dudu-cursor">|</span>}
      </div>
    );
  },
);

ChatBubble.displayName = 'ChatBubble';

export default ChatBubble;
