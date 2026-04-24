/** 单个动画的定义 */
interface AnimationDef {
  name: string;
  frames: string[];
  loop: boolean;
}

/** 帧回调签名 */
type FrameCallback = (frameIndex: number, frameSrc: string) => void;

/**
 * 动画引擎
 * - requestAnimationFrame 驱动，12fps（~83ms/帧）
 * - 支持预加载、循环/单次播放
 */
export class AnimationEngine {
  private static readonly FPS = 12;
  private static readonly FRAME_DURATION = 1000 / AnimationEngine.FPS; // ~83ms

  private animations = new Map<string, AnimationDef>();
  private preloadedImages = new Map<string, HTMLImageElement[]>();
  private currentAnimation: string | null = null;
  private currentFrame = 0;
  private lastFrameTime = 0;
  private rafId: number | null = null;
  private playing = false;
  private frameCallbacks: FrameCallback[] = [];

  /** 注册一个动画（帧序列 + 是否循环） */
  loadAnimation(name: string, frames: string[], loop: boolean): void {
    this.animations.set(name, { name, frames, loop });
    this.preload(name, frames);
  }

  /** 预加载所有帧图片，避免播放时闪烁 */
  private preload(name: string, frames: string[]): void {
    const images = frames.map((src) => {
      const img = new Image();
      img.src = src;
      return img;
    });
    this.preloadedImages.set(name, images);
  }

  /** 从目录路径 + 帧数批量生成帧路径并加载 */
  loadAnimationFromDir(
    name: string,
    dirPath: string,
    frameCount: number,
    ext: string = 'png',
    loop: boolean = true,
  ): void {
    const frames: string[] = [];
    for (let i = 0; i < frameCount; i++) {
      const padded = String(i).padStart(4, '0');
      frames.push(`${dirPath}/${name}_${padded}.${ext}`);
    }
    this.loadAnimation(name, frames, loop);
  }

  /** 播放指定动画 */
  play(name: string): void {
    const anim = this.animations.get(name);
    if (!anim) {
      console.warn(`[AnimationEngine] Animation "${name}" not found`);
      return;
    }
    this.currentAnimation = name;
    this.currentFrame = 0;
    this.playing = true;
    this.lastFrameTime = 0;
    this.emitFrame(anim);
    this.startLoop();
  }

  /** 停止播放，重置到第 0 帧 */
  stop(): void {
    this.playing = false;
    this.currentFrame = 0;
    this.cancelLoop();
  }

  /** 暂停播放（保持当前帧） */
  pause(): void {
    this.playing = false;
    this.cancelLoop();
  }

  /** 恢复播放 */
  resume(): void {
    if (this.currentAnimation && !this.playing) {
      this.playing = true;
      this.lastFrameTime = 0;
      this.startLoop();
    }
  }

  /** 注册帧变更回调 */
  onFrame(callback: FrameCallback): void {
    this.frameCallbacks.push(callback);
  }

  /** 移除帧回调 */
  offFrame(callback: FrameCallback): void {
    this.frameCallbacks = this.frameCallbacks.filter((cb) => cb !== callback);
  }

  /** 销毁引擎，释放资源 */
  destroy(): void {
    this.stop();
    this.frameCallbacks = [];
    this.animations.clear();
    this.preloadedImages.clear();
  }

  /** 获取当前帧索引 */
  getCurrentFrame(): number {
    return this.currentFrame;
  }

  /** 获取当前动画名 */
  getCurrentAnimation(): string | null {
    return this.currentAnimation;
  }

  // ---- 内部方法 ----

  private startLoop(): void {
    if (this.rafId !== null) return;
    const tick = (timestamp: number) => {
      if (!this.playing) return;
      if (this.lastFrameTime === 0) {
        this.lastFrameTime = timestamp;
      }
      const elapsed = timestamp - this.lastFrameTime;
      if (elapsed >= AnimationEngine.FRAME_DURATION) {
        this.lastFrameTime = timestamp - (elapsed % AnimationEngine.FRAME_DURATION);
        this.advanceFrame();
      }
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  private cancelLoop(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  private advanceFrame(): void {
    const anim = this.currentAnimation ? this.animations.get(this.currentAnimation) : null;
    if (!anim) return;

    this.currentFrame++;
    if (this.currentFrame >= anim.frames.length) {
      if (anim.loop) {
        this.currentFrame = 0;
      } else {
        this.currentFrame = anim.frames.length - 1;
        this.playing = false;
        this.cancelLoop();
        return;
      }
    }
    this.emitFrame(anim);
  }

  private emitFrame(anim: AnimationDef): void {
    const src = anim.frames[this.currentFrame];
    for (const cb of this.frameCallbacks) {
      cb(this.currentFrame, src);
    }
  }
}

export default AnimationEngine;
