import React, { useCallback, useState } from 'react';

/** 宠物支持的动画状态 */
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
  /** 当前动画帧图片 src */
  frameSrc: string;
  /** 当前动画状态（用于附加 CSS class） */
  animationState: AnimationState;
  /** 宠物在屏幕上的 X 坐标 */
  x: number;
  /** 宠物在屏幕上的 Y 坐标 */
  y: number;
  /** 宠物尺寸，默认 128 */
  size?: number;
  /** 点击宠物回调 */
  onPetClick?: () => void;
  /** 鼠标按下回调（用于拖拽） */
  onMouseDown?: (e: React.MouseEvent) => void;
}

/**
 * 宠物角色组件
 * - 显示当前动画帧
 * - 鼠标进入时取消穿透，离开时恢复穿透
 * - 位置由 x, y 控制，position absolute
 */
const Pet: React.FC<PetProps> = ({
  frameSrc,
  animationState,
  x,
  y,
  size = 128,
  onPetClick,
  onMouseDown,
}) => {
  const [hovering, setHovering] = useState(false);

  const handleMouseEnter = useCallback(() => {
    setHovering(true);
  }, []);

  const handleMouseLeave = useCallback(() => {
    setHovering(false);
  }, []);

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
        pointerEvents: hovering ? 'auto' : 'none',
        cursor: 'pointer',
        userSelect: 'none',
        WebkitUserSelect: 'none',
      }}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      onClick={handleClick}
      onMouseDown={onMouseDown}
    >
      <img
        src={frameSrc}
        alt={`Dudu - ${animationState}`}
        draggable={false}
        style={{
          width: '100%',
          height: '100%',
          objectFit: 'contain',
          pointerEvents: 'auto',
          imageRendering: 'pixelated',
        }}
      />
    </div>
  );
};

export default Pet;
