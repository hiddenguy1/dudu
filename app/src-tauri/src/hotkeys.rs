use log::info;
use tauri::{AppHandle, Emitter, Manager};

/// 注册全局快捷键
/// ⌘+Shift+D: toggle command palette
/// ⌘+Shift+H: toggle pet visibility
pub fn register_hotkeys(_app: &AppHandle) {
    // Tauri v2 的全局快捷键需要通过 tauri-plugin-global-shortcut
    // 这里用简化方案：前端监听键盘事件，Rust 侧提供 toggle 命令

    info!("Hotkeys module initialized (frontend-driven)");
}

#[tauri::command]
pub fn toggle_command_palette(app: AppHandle) -> Result<(), String> {
    app.emit("toggle-command-palette", ())
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub fn toggle_pet_visibility(app: AppHandle) -> Result<(), String> {
    let window = app.get_webview_window("pet")
        .ok_or("Pet window not found")?;

    if window.is_visible().unwrap_or(false) {
        window.hide().map_err(|e| e.to_string())?;
    } else {
        window.show().map_err(|e| e.to_string())?;
    }
    Ok(())
}
