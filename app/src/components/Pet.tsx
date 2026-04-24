import React, { useCallback } from 'react';
import DuduCharacter from './DuduCharacter';
import type { DuduState } from './DuduCharacter';

/** 宠物支持的动画状态（与状态机保持一致） */
export type AnimationState =
  | 'idle'
  | 'walk'
  | 'happy'
  | 'thinking'
  | 'speaking'
  | 'confused'
  | 'sleepy'
  | 'hatch'
  | 'listen'
  | 'run'
  | 'point';

export interface PetProps {
  /** 当前动画状态 */
  animationState: AnimationState;
  /** 宠物在窗口内的 X 坐标 */
  x: number;
  /** 宠物在窗口内的 Y 坐标 */
  y: number;
  /** 宠物尺寸，默认 128 */
  size?: number;
  /** 朝向左侧 */
  facingLeft?: boolean;
  /** 点击宠物回调 */
  onPetClick?: () => void;
  /** 鼠标按下回调（拖拽） */
  onMouseDown?: (e: React.MouseEvent) => void;
  /** 鼠标进入（取消穿透） */
  onMouseEnter?: () => void;
  /** 鼠标离开（恢复穿透） */
  onMouseLeave?: () => void;
}

/** 把状态机的状态映射成 DuduCharacter 能渲染的状态 */
function mapToCharState(s: AnimationState): DuduState {
  switch (s) {
    case 'run':
      return 'walk';
    case 'listen':
      return 'thinking';
    case 'point':
      return 'happy';
    case 'hatch':
      return 'happy';
    default:
      return s;
  }
}

const Pet: React.FC<PetProps> = ({
  animationState,
  x,
  y,
  size = 128,
  facingLeft = false,
  onPetClick,
  onMouseDown,
  onMouseEnter,
  onMouseLeave,
}) => {
  const charState = mapToCharState(animationState);

  const handleClick = useCallback(() => {
    onPetClick?.();
  }, [onPetClick]);

  return (
    <div
      className={`dudu-pet dudu-pet--${animationState}`}
      style={{
        position: 'absolute',
        left: x,
        top: y,
        width: size,
        height: size,
        background: 'transparent',
        border: 'none',
        cursor: 'grab',
        userSelect: 'none',
        WebkitUserSelect: 'none',
      }}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
      onClick={handleClick}
      onMouseDown={onMouseDown}
    >
      <DuduCharacter state={charState} facingLeft={facingLeft} size={size} />
    </div>
  );
};

export default Pet;
