import { useCallback } from 'react';

/**
 * Tauri 窗口拖拽 + 点击穿透 Hook
 * - 透明区域鼠标穿透到桌面
 * - 皮卡丘身上可以拖拽
 */
export function useDrag() {
  const onMouseDown = useCallback(async (e: React.MouseEvent) => {
    if (e.button !== 0) return;
    try {
      const { getCurrentWindow } = await import('@tauri-apps/api/window');
      const win = getCurrentWindow();
      await win.startDragging();
    } catch (err) {
      console.warn('[useDrag] Tauri window API not available:', err);
    }
  }, []);

  /** 鼠标进入角色区域 → 取消穿透 */
  const onMouseEnterPet = useCallback(async () => {
    try {
      const { getCurrentWindow } = await import('@tauri-apps/api/window');
      await getCurrentWindow().setIgnoreCursorEvents(false);
    } catch {}
  }, []);

  /** 鼠标离开角色区域 → 恢复穿透 */
  const onMouseLeavePet = useCallback(async () => {
    try {
      const { getCurrentWindow } = await import('@tauri-apps/api/window');
      await getCurrentWindow().setIgnoreCursorEvents(true);
    } catch {}
  }, []);

  return { onMouseDown, onMouseEnterPet, onMouseLeavePet };
}

export default useDrag;
