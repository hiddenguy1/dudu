import { useCallback } from 'react';

/**
 * Tauri 窗口拖拽 Hook
 * - mousedown 时调用 Tauri 的 window.startDragging() 实现原生窗口拖拽
 * - 返回 { onMouseDown } 事件处理器，绑定到可拖拽元素
 */
export function useDrag() {
  const onMouseDown = useCallback(async (e: React.MouseEvent) => {
    // 仅左键触发拖拽
    if (e.button !== 0) return;

    try {
      // Tauri v2 API: @tauri-apps/api/window
      const { getCurrentWindow } = await import('@tauri-apps/api/window');
      const appWindow = getCurrentWindow();
      await appWindow.startDragging();
    } catch (err) {
      // Tauri v1 fallback
      try {
        const { appWindow } = await import('@tauri-apps/api/window');
        await (appWindow as any).startDragging();
      } catch {
        console.warn('[useDrag] Tauri window API not available:', err);
      }
    }
  }, []);

  return { onMouseDown };
}

export default useDrag;
