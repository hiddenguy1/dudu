import React, { useState, useRef, useCallback, useEffect } from 'react';
import DuduCharacter from './DuduCharacter';

export interface HatchSequenceProps {
  onComplete: (name: string) => void;
}

type HatchPhase = 'shaking' | 'cracking' | 'revealing' | 'naming' | 'greeting';

const PHASE_DURATIONS: Record<Exclude<HatchPhase, 'naming'>, number> = {
  shaking: 1600,
  cracking: 1400,
  revealing: 800,
  greeting: 2400,
};

/**
 * 蛋孵化序列 — 纯 SVG，无 PNG 依赖
 *
 * 阶段：shaking → cracking → revealing → naming → greeting
 */
const HatchSequence: React.FC<HatchSequenceProps> = ({ onComplete }) => {
  const [phase, setPhase] = useState<HatchPhase>('shaking');
  const [name, setName] = useState('');
  const [petName, setPetName] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  // 自动推进阶段（除 naming 需用户输入）
  useEffect(() => {
    if (phase === 'naming') return;

    const ms = PHASE_DURATIONS[phase];
    const t = setTimeout(() => {
      if (phase === 'shaking') setPhase('cracking');
      else if (phase === 'cracking') setPhase('revealing');
      else if (phase === 'revealing') setPhase('naming');
      else if (phase === 'greeting') onComplete(petName);
    }, ms);

    return () => clearTimeout(t);
  }, [phase, petName, onComplete]);

  useEffect(() => {
    if (phase === 'naming') {
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  }, [phase]);

  const handleNameSubmit = useCallback(() => {
    const trimmed = name.trim();
    if (!trimmed) return;
    setPetName(trimmed);
    localStorage.setItem('dudu_pet_name', trimmed);
    setPhase('greeting');
  }, [name]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        handleNameSubmit();
      }
    },
    [handleNameSubmit],
  );

  const showCharacter = phase === 'revealing' || phase === 'greeting' || phase === 'naming';
  const showEgg = phase === 'shaking' || phase === 'cracking';

  return (
    <div className="dudu-hatch-overlay">
      <div className="dudu-hatch-content">
        <div className="dudu-hatch-stage">
          {showEgg && (
            <svg
              viewBox="0 0 200 220"
              className={`dudu-egg dudu-egg--${phase}`}
              width="200"
              height="220"
            >
              {/* 阴影 */}
              <ellipse cx="100" cy="206" rx="56" ry="6" fill="rgba(0,0,0,0.18)" />

              {/* 蛋身 */}
              <ellipse
                cx="100"
                cy="110"
                rx="68"
                ry="86"
                fill="#fef9c3"
                stroke="#92400e"
                strokeWidth="3"
              />

              {/* 蛋身花纹 */}
              <circle cx="76" cy="80" r="10" fill="#fbbf24" opacity="0.6" />
              <circle cx="124" cy="100" r="14" fill="#fbbf24" opacity="0.6" />
              <circle cx="86" cy="140" r="9" fill="#fbbf24" opacity="0.6" />
              <circle cx="120" cy="160" r="11" fill="#fbbf24" opacity="0.6" />
              <circle cx="100" cy="50" r="8" fill="#fbbf24" opacity="0.6" />

              {/* 裂纹（仅 cracking 显示） */}
              {phase === 'cracking' && (
                <g className="dudu-egg-cracks">
                  <path
                    d="M 100 40 L 92 60 L 102 78 L 88 96 L 100 110 L 86 130 L 100 150"
                    stroke="#1f2937"
                    strokeWidth="2.5"
                    fill="none"
                  />
                  <path
                    d="M 70 70 L 78 80 L 68 92 L 80 100"
                    stroke="#1f2937"
                    strokeWidth="2"
                    fill="none"
                  />
                  <path
                    d="M 130 100 L 124 112 L 136 124 L 128 140"
                    stroke="#1f2937"
                    strokeWidth="2"
                    fill="none"
                  />
                </g>
              )}
            </svg>
          )}

          {showCharacter && (
            <div className={`dudu-reveal dudu-reveal--${phase}`}>
              <DuduCharacter state="happy" size={200} />
            </div>
          )}
        </div>

        {phase === 'naming' && (
          <div className="dudu-hatch-naming">
            <p className="dudu-hatch-prompt">给你的新伙伴取个名字吧！</p>
            <input
              ref={inputRef}
              className="dudu-hatch-input"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="输入名字..."
              maxLength={20}
            />
            <button
              className="dudu-hatch-btn"
              onClick={handleNameSubmit}
              disabled={!name.trim()}
            >
              确定
            </button>
          </div>
        )}

        {phase === 'greeting' && (
          <div className="dudu-hatch-greeting dudu-bubble--enter">
            <p>皮卡！我叫 {petName}，请多关照！</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default HatchSequence;
