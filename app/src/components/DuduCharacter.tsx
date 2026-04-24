import React, { useMemo } from 'react';
import './DuduCharacter.css';

export type DuduState =
  | 'idle'
  | 'walk'
  | 'happy'
  | 'thinking'
  | 'speaking'
  | 'confused'
  | 'sleepy';

export interface DuduCharacterProps {
  state?: DuduState;
  /** 是否朝向左侧（默认朝右） */
  facingLeft?: boolean;
  /** 像素尺寸（正方形） */
  size?: number;
  /** 走路时身体上下浮动幅度（像素），用于"活感"。默认 0（由父级 window 移动控制） */
  bobOffset?: number;
}

/** 状态 → 高质量 PNG 资源映射 */
const STATE_TO_IMAGE: Record<DuduState, string> = {
  idle: '/pikachu/idle.png',
  walk: '/pikachu/idle.png', // 用 idle 图 + CSS 走路弹动
  happy: '/pikachu/happy.png',
  thinking: '/pikachu/thinking.png',
  speaking: '/pikachu/speaking.png',
  confused: '/pikachu/thinking.png',
  sleepy: '/pikachu/sleepy.png',
};

/**
 * Dudu 角色组件 v2 — AI 生成的高质量皮卡丘 PNG + CSS 微动
 *
 * 设计：
 * - PNG 图作为角色本体（5 套表情，512×512，透明底）
 * - CSS 控制呼吸/眨眼模拟/弹跳/走路晃动等"活感"
 * - 朝向通过 scaleX(-1) 翻转
 * - 状态切换有平滑 cross-fade，不会突兀
 */
const DuduCharacter: React.FC<DuduCharacterProps> = ({
  state = 'idle',
  facingLeft = false,
  size = 128,
  bobOffset = 0,
}) => {
  // 预加载所有状态图，切换时无延迟
  const allImages = useMemo(
    () => Array.from(new Set(Object.values(STATE_TO_IMAGE))),
    [],
  );

  return (
    <div
      className="dudu-char-wrap"
      data-state={state}
      data-facing={facingLeft ? 'left' : 'right'}
      style={{
        width: size,
        height: size,
        transform: bobOffset ? `translateY(${bobOffset}px)` : undefined,
      }}
    >
      {/* 隐形预加载所有 PNG */}
      <div className="dudu-char-preload">
        {allImages.map((src) => (
          <img key={src} src={src} alt="" aria-hidden="true" />
        ))}
      </div>

      {/* 主体：所有 state 同时存在，靠 opacity 切换（cross-fade） */}
      {(Object.keys(STATE_TO_IMAGE) as DuduState[]).map((s) => (
        <img
          key={s}
          className={`dudu-char-img dudu-char-img--${s} ${
            s === state ? 'is-active' : ''
          }`}
          src={STATE_TO_IMAGE[s]}
          alt={`Dudu ${s}`}
          draggable={false}
        />
      ))}
    </div>
  );
};

export default DuduCharacter;
