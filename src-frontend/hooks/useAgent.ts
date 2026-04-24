import { useState, useEffect, useCallback, useRef } from 'react';

/** 连接状态 */
export type ConnectionStatus = 'connected' | 'disconnected' | 'reconnecting';

/** Agent 工作状态 */
export type AgentState = 'idle' | 'thinking' | 'working' | 'speaking';

/** Agent 消息事件 payload */
interface AgentMessagePayload {
  type: 'text' | 'tool_call' | 'tool_result' | 'error' | 'done';
  content?: string;
  tool?: string;
}

/** Agent 状态事件 payload */
interface AgentStatusPayload {
  state: AgentState;
}

/** Agent 错误事件 payload */
interface AgentErrorPayload {
  message: string;
  code?: string;
}

/**
 * Agent 通信 Hook
 * - 监听 Tauri 事件（agent-message, agent-status, agent-error）
 * - 管理连接状态、Agent 状态、流式文本缓冲
 */
export function useAgent() {
  const [status, setStatus] = useState<ConnectionStatus>('disconnected');
  const [agentState, setAgentState] = useState<AgentState>('idle');
  const [streamText, setStreamText] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const unlisteners = useRef<Array<() => void>>([]);

  useEffect(() => {
    let mounted = true;

    const setup = async () => {
      try {
        const { listen } = await import('@tauri-apps/api/event');

        const u1 = await listen<AgentMessagePayload>(
          'agent-message',
          (event) => {
            if (!mounted) return;
            const { type, content } = event.payload;
            switch (type) {
              case 'text':
                setIsStreaming(true);
                setStreamText((prev) => prev + (content ?? ''));
                break;
              case 'tool_call':
                setAgentState('working');
                break;
              case 'done':
                setIsStreaming(false);
                setAgentState('idle');
                break;
              case 'error':
                setIsStreaming(false);
                setAgentState('idle');
                break;
            }
          },
        );

        const u2 = await listen<AgentStatusPayload>(
          'agent-status',
          (event) => {
            if (!mounted) return;
            setAgentState(event.payload.state);
            setStatus('connected');
          },
        );

        const u3 = await listen<AgentErrorPayload>(
          'agent-error',
          (event) => {
            if (!mounted) return;
            console.error('[useAgent] Error:', event.payload.message);
            setAgentState('idle');
            setIsStreaming(false);
          },
        );

        unlisteners.current = [u1, u2, u3];
        if (mounted) setStatus('connected');
      } catch {
        if (mounted) setStatus('disconnected');
      }
    };

    setup();

    return () => {
      mounted = false;
      unlisteners.current.forEach((fn) => fn());
      unlisteners.current = [];
    };
  }, []);

  const sendMessage = useCallback(async (content: string) => {
    try {
      const { invoke } = await import('@tauri-apps/api/core');
      setStreamText('');
      setIsStreaming(true);
      setAgentState('thinking');
      await invoke('send_agent_message', { content });
    } catch (err) {
      console.error('[useAgent] sendMessage failed:', err);
      setIsStreaming(false);
      setAgentState('idle');
    }
  }, []);

  return { status, agentState, streamText, sendMessage, isStreaming };
}

export default useAgent;
