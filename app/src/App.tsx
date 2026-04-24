import { useState, useEffect, useRef, useCallback } from 'react';
import Pet from './components/Pet';
import type { AnimationState } from './components/Pet';
import ChatBubble from './components/ChatBubble';
import type { ChatBubbleHandle } from './components/ChatBubble';
import CommandPalette from './components/CommandPalette';
import HatchSequence from './components/HatchSequence';
import { useAgent } from './hooks/useAgent';
import { useDrag } from './hooks/useDrag';
import { useGrowth } from './hooks/useGrowth';
import { useScreenSize } from './hooks/useScreenSize';
import { useWander } from './hooks/useWander';
import type { WanderState } from './hooks/useWander';

const STORAGE_HATCHED = 'dudu_hatched';
const PET_SIZE = 128;
const WINDOW_W = 400;
const WINDOW_H = 500;
// 宠物在窗口内的固定位置（窗口移动 = 宠物移动）
const PET_X = (WINDOW_W - PET_SIZE) / 2;
const PET_Y = WINDOW_H - PET_SIZE - 80;

const GREETINGS = [
  '皮卡皮卡！',
  '嗨～今天也要加油哦！',
  '有什么我能帮忙的吗？',
  '摸摸头～',
  '皮卡丘！',
];

function App() {
  const [isHatched, setIsHatched] = useState(
    () => localStorage.getItem(STORAGE_HATCHED) === 'true',
  );
  const [animState, setAnimState] = useState<AnimationState>('idle');
  const [facingLeft, setFacingLeft] = useState(false);
  const [showPalette, setShowPalette] = useState(false);
  const [bubbleVisible, setBubbleVisible] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [hovering, setHovering] = useState(false);

  const bubbleRef = useRef<ChatBubbleHandle>(null);

  const { agentState, streamText, sendMessage, isStreaming } = useAgent();
  const { onMouseDown: dragMouseDown, onMouseEnterPet, onMouseLeavePet } =
    useDrag();
  const { addExp } = useGrowth();
  const screen = useScreenSize();

  // Agent 在工作时暂停漫游；用户互动（hover / 拖拽 / palette 打开）时也暂停
  const wanderPaused =
    !isHatched ||
    isDragging ||
    hovering ||
    showPalette ||
    agentState === 'thinking' ||
    agentState === 'speaking' ||
    agentState === 'working';

  // 漫游状态 → 动画状态映射；agent 优先级更高
  const handleWanderState = useCallback(
    (s: WanderState, fl: boolean) => {
      // 如果 agent 在工作，不覆盖
      if (
        agentState === 'thinking' ||
        agentState === 'speaking' ||
        agentState === 'working'
      ) {
        return;
      }
      setAnimState(s as AnimationState);
      setFacingLeft(fl);
    },
    [agentState],
  );

  useWander({
    bounds: screen,
    windowWidth: WINDOW_W,
    windowHeight: WINDOW_H,
    paused: wanderPaused,
    onState: handleWanderState,
  });

  // Agent 状态变化 → 动画
  useEffect(() => {
    switch (agentState) {
      case 'thinking':
        setAnimState('thinking');
        break;
      case 'speaking':
        setAnimState('speaking');
        break;
      case 'working':
        setAnimState('thinking');
        break;
      case 'idle':
        // 让 useWander 接管
        break;
    }
  }, [agentState]);

  // 流式文本 → 气泡
  const prevStreamLen = useRef(0);
  useEffect(() => {
    if (streamText.length > prevStreamLen.current) {
      const delta = streamText.slice(prevStreamLen.current);
      bubbleRef.current?.appendDelta(delta);
      setBubbleVisible(true);
    }
    prevStreamLen.current = streamText.length;
  }, [streamText]);

  // Tauri 事件：toggle-command-palette
  useEffect(() => {
    let unlisten: (() => void) | null = null;
    let mounted = true;

    const setup = async () => {
      try {
        const { listen } = await import('@tauri-apps/api/event');
        const u = await listen<void>('toggle-command-palette', () => {
          setShowPalette((prev) => !prev);
        });
        if (mounted) unlisten = u;
      } catch {
        // 非 Tauri 环境
      }
    };
    setup();

    return () => {
      mounted = false;
      unlisten?.();
    };
  }, []);

  const handlePetClick = useCallback(() => {
    setAnimState('happy');
    addExp(5);

    const greeting = GREETINGS[Math.floor(Math.random() * GREETINGS.length)];
    bubbleRef.current?.clear();
    bubbleRef.current?.appendDelta(greeting);
    setBubbleVisible(true);

    // 1.5 秒后回 idle
    setTimeout(() => {
      setAnimState('idle');
    }, 1500);
  }, [addExp]);

  const handlePaletteSubmit = useCallback(
    (text: string) => {
      bubbleRef.current?.clear();
      prevStreamLen.current = 0;
      sendMessage(text);
      addExp(10);
    },
    [sendMessage, addExp],
  );

  const handleHatchComplete = useCallback((petName: string) => {
    localStorage.setItem(STORAGE_HATCHED, 'true');
    localStorage.setItem('dudu_pet_name', petName);
    setIsHatched(true);
  }, []);

  // 拖拽包装：开始时通知漫游暂停
  const handleMouseDown = useCallback(
    (e: React.MouseEvent) => {
      setIsDragging(true);
      dragMouseDown(e);
      // 拖拽结束的回调：监听全局 mouseup
      const onUp = () => {
        setIsDragging(false);
        window.removeEventListener('mouseup', onUp);
      };
      window.addEventListener('mouseup', onUp);
    },
    [dragMouseDown],
  );

  const handleMouseEnter = useCallback(() => {
    setHovering(true);
    onMouseEnterPet();
  }, [onMouseEnterPet]);

  const handleMouseLeave = useCallback(() => {
    setHovering(false);
    onMouseLeavePet();
  }, [onMouseLeavePet]);

  if (!isHatched) {
    return <HatchSequence onComplete={handleHatchComplete} />;
  }

  return (
    <div className="dudu-app">
      <ChatBubble
        ref={bubbleRef}
        isVisible={bubbleVisible}
        isStreaming={isStreaming}
      />
      <Pet
        animationState={animState}
        x={PET_X}
        y={PET_Y}
        size={PET_SIZE}
        facingLeft={facingLeft}
        onPetClick={handlePetClick}
        onMouseDown={handleMouseDown}
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
      />
      <CommandPalette
        isVisible={showPalette}
        onSubmit={handlePaletteSubmit}
        onClose={() => setShowPalette(false)}
      />
    </div>
  );
}

export default App;
