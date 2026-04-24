import { useEffect, useState } from 'react';

/**
 * 屏幕边界 —— 全部使用物理像素，避免 scale factor 导致的边界抖动。
 *
 * 所有下游使用者（useWander）都应该以物理像素计算位置，最终通过
 * PhysicalPosition 直接下发，绕开 logical ↔ physical 的舍入漏洞。
 */
export interface ScreenBounds {
  /** 显示器宽度（物理像素） */
  width: number;
  /** 显示器高度（物理像素） */
  height: number;
  /** 显示器原点 X（物理像素，多屏时副屏可能非 0） */
  monitorX: number;
  /** 显示器原点 Y（物理像素） */
  monitorY: number;
  /** DPI 缩放 */
  scaleFactor: number;
}

const DEFAULT_BOUNDS: ScreenBounds = {
  width: 1440,
  height: 900,
  monitorX: 0,
  monitorY: 0,
  scaleFactor: 1,
};

export function useScreenSize(): ScreenBounds {
  const [bounds, setBounds] = useState<ScreenBounds>(DEFAULT_BOUNDS);

  useEffect(() => {
    let mounted = true;

    const load = async () => {
      try {
        const { getCurrentWindow } = await import('@tauri-apps/api/window');
        const win = getCurrentWindow();
        const monitor = await win.currentMonitor();
        if (mounted && monitor) {
          setBounds({
            width: monitor.size.width,
            height: monitor.size.height,
            monitorX: monitor.position.x,
            monitorY: monitor.position.y,
            scaleFactor: monitor.scaleFactor || 1,
          });
        }
      } catch {
        if (mounted) {
          const scale = window.devicePixelRatio || 1;
          setBounds({
            width: window.innerWidth * scale,
            height: window.innerHeight * scale,
            monitorX: 0,
            monitorY: 0,
            scaleFactor: scale,
          });
        }
      }
    };

    load();
    return () => {
      mounted = false;
    };
  }, []);

  return bounds;
}

export default useScreenSize;
