import React, { useState, useEffect, useCallback, useRef } from 'react';
import Pet, { type AnimationState } from './components/Pet';
import { AnimationEngine } from './animations/AnimationEngine';
import { PetStateMachine, type PetState } from './animations/StateMachine';
import { useDrag } from './hooks/useDrag';
import { useAgent } from './hooks/useAgent';
import { useGrowth } from './hooks/useGrowth';
import './styles/global.css';

const FIRST_LAUNCH_KEY = 'dudu_first_launch';
const PET_SIZE = 128;

const App: React.FC = () => {
  // ---- 状态 ----
  const [animState, setAnimState] = useState<AnimationState>('idle');
  const [frameSrc, setFrameSrc] = useState('');
  const [petPos] = useState({ x: 200, y: 400 });
  const [showBubble, setShowBubble] = useState(false);
  const [bubbleText, setBubbleText] = useState('');
  const [showInput, setShowInput] = useState(false);
  const [inputValue, setInputValue] = useState('');
  const [isHatching, setIsHatching] = useState(false);

  // ---- Hooks ----
  const { onMouseDown } = useDrag();
  const { agentState, streamText, sendMessage, isStreaming } = useAgent();
  const { level, addExp } = useGrowth();

  // ---- Refs ----
  const engineRef = useRef<AnimationEngine | null>(null);
  const smRef = useRef<PetStateMachine | null>(null);
  const bubbleTimerRef = useRef<ReturnType<typeof setTimeout>>();

  // ---- 初始化动画引擎 & 状态机 ----
  useEffect(() => {
    const engine = new AnimationEngine();
    engineRef.current = engine;

    engine.onFrame((_idx, src) => setFrameSrc(src));

    const sm = new PetStateMachine((state: PetState, anim: string) => {
      setAnimState(state as AnimationState);
      engine.play(anim);
    });
    smRef.current = sm;

    return () => {
      engine.destroy();
      sm.destroy();
    };
  }, []);

  // ---- 首次启动检测 → 蛋孵化 ----
  useEffect(() => {
    const launched = localStorage.getItem(FIRST_LAUNCH_KEY);
    if (!launched) {
      setIsHatching(true);
      localStorage.setItem(FIRST_LAUNCH_KEY, 'true');
      smRef.current?.transition('hatch_complete');
      // 模拟孵化完成
      const timer = setTimeout(() => {
        setIsHatching(false);
        showBubbleMessage('你好！我是 Dudu 🐣', 4000);
      }, 3000);
      return () => clearTimeout(timer);
    }
  }, []);

  // ---- Agent 状态 → 驱动状态机 ----
  useEffect(() => {
    const sm = smRef.current;
    if (!sm) return;
    switch (agentState) {
      case 'thinking':
        sm.transition('agent_start_think');
        break;
      case 'speaking':
        sm.transition('agent_stream');
        break;
      case 'working':
        sm.transition('agent_tool_call');
        break;
      case 'idle':
        sm.transition('agent_done');
        break;
    }
  }, [agentState]);

  // ---- 流式文本 → 气泡 ----
  useEffect(() => {
    if (isStreaming && streamText) {
      setShowBubble(true);
      setBubbleText(streamText);
    }
    if (!isStreaming && streamText) {
      // 流结束后保持气泡 5 秒
      bubbleTimerRef.current = setTimeout(() => {
        setShowBubble(false);
      }, 5000);
    }
    return () => {
      if (bubbleTimerRef.current) clearTimeout(bubbleTimerRef.current);
    };
  }, [isStreaming, streamText]);

  // ---- 气泡消息工具函数 ----
  const showBubbleMessage = useCallback((text: string, duration = 3000) => {
    setBubbleText(text);
    setShowBubble(true);
    if (bubbleTimerRef.current) clearTimeout(bubbleTimerRef.current);
    bubbleTimerRef.current = setTimeout(() => setShowBubble(false), duration);
  }, []);

  // ---- 点击宠物 ----
  const handlePetClick = useCallback(() => {
    smRef.current?.transition('user_click');
    addExp(1, 'pet_click');
    setShowInput((prev) => !prev);
  }, [addExp]);

  // ---- 发送消息 ----
  const handleSend = useCallback(() => {
    const text = inputValue.trim();
    if (!text) return;
    sendMessage(text);
    setInputValue('');
    setShowInput(false);
    addExp(5, 'send_message');
  }, [inputValue, sendMessage, addExp]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        handleSend();
      }
      if (e.key === 'Escape') {
        setShowInput(false);
      }
    },
    [handleSend],
  );

  // ---- 渲染 ----
  return (
    <div id="dudu-app" style={{ width: '100%', height: '100%', position: 'relative' }}>
      {/* 对话气泡 */}
      {showBubble && (
        <div
          className="dudu-bubble dudu-bubble--enter"
          style={{
            left: petPos.x + PET_SIZE / 2 - 140,
            top: petPos.y - 60,
          }}
        >
          {bubbleText}
        </div>
      )}

      {/* 宠物 */}
      <Pet
        frameSrc={frameSrc}
        animationState={isHatching ? 'hatch' : animState}
        x={petPos.x}
        y={petPos.y}
        size={PET_SIZE}
        onPetClick={handlePetClick}
        onMouseDown={onMouseDown}
      />

      {/* 输入框 */}
      {showInput && (
        <input
          className="dudu-input"
          style={{
            left: petPos.x + PET_SIZE / 2 - 130,
            top: petPos.y + PET_SIZE + 16,
          }}
          placeholder="跟 Dudu 说点什么..."
          value={inputValue}
          onChange={(e) => setInputValue(e.target.value)}
          onKeyDown={handleKeyDown}
          autoFocus
        />
      )}

      {/* 等级显示 */}
      <div
        style={{
          position: 'absolute',
          left: petPos.x + PET_SIZE + 8,
          top: petPos.y,
          fontSize: 12,
          color: '#7c6ff7',
          fontWeight: 600,
          pointerEvents: 'none',
        }}
      >
        Lv.{level}
      </div>
    </div>
  );
};

export default App;
