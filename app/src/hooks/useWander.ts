import { useCallback, useEffect, useRef, useState } from 'react';
import type { ScreenBounds } from './useScreenSize';

export type WanderState =
  | 'idle'
  | 'walk'
  | 'happy'
  | 'sleepy'
  | 'thinking';

export interface UseWanderOptions {
  /** 屏幕物理边界（物理像素） */
  bounds: ScreenBounds;
  /** 窗口逻辑尺寸（Tauri 配置里的 width/height，逻辑像素） */
  windowWidth: number;
  windowHeight: number;
  /** 暂停 */
  paused: boolean;
  /** 状态变化回调 */
  onState?: (state: WanderState, facingLeft: boolean) => void;
  /** 上下边距（逻辑像素，会自动乘 scale factor） */
  topMargin?: number;
  bottomMargin?: number;
  /** 移动速度（物理像素/秒） */
  walkSpeedPxPerSec?: number;
}

/* ============================================================
 * Tauri API 缓存
 *   避免每帧重新 import 和 getCurrentWindow()，
 *   也避免每次 new PhysicalPosition 时的类名解析开销。
 * ============================================================ */
interface TauriAPI {
  win: {
    setPosition: (pos: unknown) => Promise<void>;
    outerPosition: () => Promise<{ x: number; y: number }>;
  };
  PhysicalPosition: new (x: number, y: number) => unknown;
}

/* ============================================================
 * 行为定义
 * ============================================================ */
interface Behavior {
  name: string;
  weight: number;
  state: WanderState;
  run: (ctx: BehaviorCtx) => Promise<void>;
}

interface BehaviorCtx {
  /** 当前位置（物理像素） */
  curX: number;
  curY: number;
  /** 屏幕边界（物理像素） */
  bounds: ScreenBounds;
  /** 窗口尺寸（物理像素） */
  physWindowW: number;
  physWindowH: number;
  /** 边距（物理像素） */
  topMargin: number;
  bottomMargin: number;
  /** 走路速度（物理像素/秒） */
  walkSpeed: number;
  /** 同步 fire-and-forget */
  setPosition: (x: number, y: number) => void;
  setFacing: (left: boolean) => void;
  isPaused: () => boolean;
  sleep: (ms: number) => Promise<void>;
  rand: (min: number, max: number) => number;
  randomTarget: () => { x: number; y: number };
}

const BEHAVIORS: Behavior[] = [
  // idle：window 完全静止，活感交给 CSS
  {
    name: 'idle_short',
    weight: 28,
    state: 'idle',
    run: async (ctx) => {
      await ctx.sleep(ctx.rand(2000, 3800));
    },
  },
  {
    name: 'idle_long',
    weight: 12,
    state: 'idle',
    run: async (ctx) => {
      await ctx.sleep(ctx.rand(4500, 7500));
    },
  },
  {
    name: 'wander',
    weight: 28,
    state: 'walk',
    run: async (ctx) => {
      const target = ctx.randomTarget();
      await walkTo(ctx, target.x, target.y);
    },
  },
  {
    name: 'short_step',
    weight: 16,
    state: 'walk',
    run: async (ctx) => {
      // 小步范围也用物理像素：±360 ≈ ±180 逻辑
      const dx = ctx.rand(-360, 360);
      const dy = ctx.rand(-120, 120);
      const target = clampToBounds(
        ctx.curX + dx,
        ctx.curY + dy,
        ctx.bounds,
        ctx.physWindowW,
        ctx.physWindowH,
        ctx.topMargin,
        ctx.bottomMargin,
      );
      await walkTo(ctx, target.x, target.y);
    },
  },
  {
    name: 'happy_jump',
    weight: 6,
    state: 'happy',
    run: async (ctx) => {
      await ctx.sleep(ctx.rand(900, 1500));
    },
  },
  {
    name: 'yawn',
    weight: 4,
    state: 'sleepy',
    run: async (ctx) => {
      await ctx.sleep(ctx.rand(1500, 2200));
    },
  },
  {
    name: 'pondering',
    weight: 4,
    state: 'thinking',
    run: async (ctx) => {
      await ctx.sleep(ctx.rand(1500, 2400));
    },
  },
];

function pickWeighted(behaviors: Behavior[]): Behavior {
  const total = behaviors.reduce((s, b) => s + b.weight, 0);
  let r = Math.random() * total;
  for (const b of behaviors) {
    r -= b.weight;
    if (r <= 0) return b;
  }
  return behaviors[0];
}

function clampToBounds(
  x: number,
  y: number,
  bounds: ScreenBounds,
  physW: number,
  physH: number,
  topMargin: number,
  bottomMargin: number,
): { x: number; y: number } {
  const minX = bounds.monitorX;
  const minY = bounds.monitorY + topMargin;
  const maxX = bounds.monitorX + bounds.width - physW;
  const maxY = bounds.monitorY + bounds.height - physH - bottomMargin;
  return {
    x: Math.round(Math.max(minX, Math.min(maxX, x))),
    y: Math.round(Math.max(minY, Math.min(maxY, y))),
  };
}

/**
 * 走路 —— 60fps + 物理像素 + 真·fire-and-forget
 *
 * 关键点：
 *   1. 坐标系全程物理像素，绕开 scale factor 导致的边界抖动
 *   2. setPosition 是同步的（非 async），rAF 不会被 IPC 延迟污染
 *   3. 像素级 dedup 避免 IPC 刷爆
 *   4. 不做任何垂直摆动（由 CSS walk-bob 负责）
 */
async function walkTo(ctx: BehaviorCtx, tx: number, ty: number): Promise<void> {
  const dx = tx - ctx.curX;
  const dy = ty - ctx.curY;
  const dist = Math.hypot(dx, dy);
  if (dist < 2) return;

  ctx.setFacing(dx < 0);
  const durationMs = Math.max(900, (dist / ctx.walkSpeed) * 1000);
  const start = performance.now();
  const sx = ctx.curX;
  const sy = ctx.curY;

  let lastX = Math.round(sx);
  let lastY = Math.round(sy);

  return new Promise<void>((resolve) => {
    const tick = () => {
      if (ctx.isPaused()) {
        resolve();
        return;
      }
      const now = performance.now();
      const t = Math.min(1, (now - start) / durationMs);
      // 二次 ease-in-out
      const eased = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;

      const nx = Math.round(sx + dx * eased);
      const ny = Math.round(sy + dy * eased);

      if (nx !== lastX || ny !== lastY) {
        lastX = nx;
        lastY = ny;
        ctx.setPosition(nx, ny);
      }

      if (t >= 1) {
        resolve();
      } else {
        requestAnimationFrame(tick);
      }
    };
    requestAnimationFrame(tick);
  });
}

/* ============================================================
 * 主 Hook
 * ============================================================ */
export function useWander(opts: UseWanderOptions) {
  const {
    bounds,
    windowWidth,
    windowHeight,
    paused,
    onState,
    topMargin = 36,
    bottomMargin = 80,
    walkSpeedPxPerSec = 260, // 物理像素/秒（= 130 逻辑 × 2x 缩放的典型值）
  } = opts;

  const [wanderState, setWanderState] = useState<WanderState>('idle');
  const [facingLeft, setFacingLeft] = useState(false);

  // 位置：物理像素
  const positionRef = useRef<{ x: number; y: number }>({
    x: bounds.monitorX + Math.round(bounds.width / 2),
    y: bounds.monitorY + Math.round(bounds.height / 2),
  });
  const pausedRef = useRef(paused);
  const stoppedRef = useRef(false);

  // Tauri API 缓存（避免每帧 import/getCurrentWindow）
  const tauriRef = useRef<TauriAPI | null>(null);

  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  // 一次性加载 Tauri API
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const [{ getCurrentWindow }, { PhysicalPosition }] = await Promise.all([
          import('@tauri-apps/api/window'),
          import('@tauri-apps/api/dpi'),
        ]);
        if (!mounted) return;
        const win = getCurrentWindow();
        tauriRef.current = {
          win: win as unknown as TauriAPI['win'],
          PhysicalPosition: PhysicalPosition as unknown as TauriAPI['PhysicalPosition'],
        };
      } catch {
        /* 非 Tauri 环境 */
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  /** 同步 fire-and-forget：不 await、不 async */
  const setPosition = useCallback((x: number, y: number) => {
    const rx = Math.round(x);
    const ry = Math.round(y);
    positionRef.current = { x: rx, y: ry };
    const t = tauriRef.current;
    if (!t) return;
    // 不 await，不阻塞调用方
    t.win.setPosition(new t.PhysicalPosition(rx, ry)).catch(() => {});
  }, []);

  /** 从 OS 同步当前物理位置（用户拖拽后） */
  const syncPosition = useCallback(async () => {
    const t = tauriRef.current;
    if (!t) return;
    try {
      const pos = await t.win.outerPosition();
      positionRef.current = { x: pos.x, y: pos.y };
    } catch {
      /* */
    }
  }, []);

  const getPosition = useCallback(() => positionRef.current, []);

  const setStateBoth = useCallback(
    (s: WanderState, fl: boolean) => {
      setWanderState(s);
      setFacingLeft(fl);
      onState?.(s, fl);
    },
    [onState],
  );

  const setFacing = useCallback(
    (left: boolean) => {
      setFacingLeft((prev) => {
        if (prev !== left) onState?.(wanderState, left);
        return left;
      });
    },
    [onState, wanderState],
  );

  // 主循环
  useEffect(() => {
    stoppedRef.current = false;

    // 等 tauriRef 就绪后再跑 —— 避免首帧无 API 空跑
    const bootDelay = 400;

    // 物理像素下的窗口尺寸和边距
    const scale = bounds.scaleFactor || 1;
    const physWindowW = Math.round(windowWidth * scale);
    const physWindowH = Math.round(windowHeight * scale);
    const physTopMargin = Math.round(topMargin * scale);
    const physBottomMargin = Math.round(bottomMargin * scale);

    // 初始化到屏幕中央
    const initX =
      bounds.monitorX + Math.round((bounds.width - physWindowW) / 2);
    const initY =
      bounds.monitorY + Math.round((bounds.height - physWindowH) / 2);
    positionRef.current = { x: initX, y: initY };

    const initTimer = setTimeout(() => {
      setPosition(initX, initY);
    }, bootDelay);

    const sleep = (ms: number) =>
      new Promise<void>((resolve) => {
        const t = setTimeout(resolve, ms);
        const checker = setInterval(() => {
          if (stoppedRef.current) {
            clearTimeout(t);
            clearInterval(checker);
            resolve();
          }
        }, 100);
      });

    const rand = (a: number, b: number) => a + Math.random() * (b - a);

    const randomTarget = () => {
      const tx = rand(
        bounds.monitorX,
        bounds.monitorX + bounds.width - physWindowW,
      );
      const ty = rand(
        bounds.monitorY + physTopMargin,
        bounds.monitorY + bounds.height - physWindowH - physBottomMargin,
      );
      return clampToBounds(
        tx,
        ty,
        bounds,
        physWindowW,
        physWindowH,
        physTopMargin,
        physBottomMargin,
      );
    };

    const ctxFor = (): BehaviorCtx => ({
      get curX() {
        return positionRef.current.x;
      },
      get curY() {
        return positionRef.current.y;
      },
      bounds,
      physWindowW,
      physWindowH,
      topMargin: physTopMargin,
      bottomMargin: physBottomMargin,
      walkSpeed: walkSpeedPxPerSec,
      setPosition,
      setFacing: (left) => {
        setFacing(left);
      },
      isPaused: () => pausedRef.current || stoppedRef.current,
      sleep,
      rand,
      randomTarget,
    });

    const loop = async () => {
      // 等 Tauri API 加载完成（最多等 3s）
      const waitStart = performance.now();
      while (!tauriRef.current && performance.now() - waitStart < 3000) {
        await sleep(100);
        if (stoppedRef.current) return;
      }

      while (!stoppedRef.current) {
        if (pausedRef.current) {
          await sleep(300);
          continue;
        }

        await syncPosition();

        const behavior = pickWeighted(BEHAVIORS);
        setStateBoth(behavior.state, facingLeft);

        try {
          await behavior.run(ctxFor());
        } catch (err) {
          console.warn('[useWander] behavior error', behavior.name, err);
        }

        if (stoppedRef.current) break;

        if (behavior.state !== 'idle') {
          setStateBoth('idle', facingLeft);
        }
        await sleep(rand(400, 1200));
      }
    };

    void loop();

    return () => {
      stoppedRef.current = true;
      clearTimeout(initTimer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bounds.width, bounds.height, bounds.monitorX, bounds.monitorY, bounds.scaleFactor]);

  return {
    wanderState,
    facingLeft,
    getPosition,
    setPosition,
  };
}

export default useWander;
