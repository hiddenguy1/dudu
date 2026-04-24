mod agent_bridge;
mod hotkeys;
mod sidecar;

use log::info;
use std::sync::Arc;
use tauri::Manager;
use tauri_nspanel::WebviewWindowExt as NspanelExt;
use tokio::sync::Mutex;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    env_logger::init();

    let sidecar = sidecar::SidecarManager::new();
    let bridge: agent_bridge::SharedBridge = Arc::new(Mutex::new(
        agent_bridge::AgentBridge::new(),
    ));

    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_nspanel::init())
        .manage(sidecar)
        .manage(bridge.clone())
        .setup(move |app| {
            // 将 pet 窗口转为 NSPanel
            let window = app.get_webview_window("pet").unwrap();
            let panel = window.to_panel().unwrap();

            use tauri_nspanel::cocoa::appkit::NSWindowCollectionBehavior;
            panel.set_collection_behaviour(
                NSWindowCollectionBehavior::NSWindowCollectionBehaviorCanJoinAllSpaces
                    | NSWindowCollectionBehavior::NSWindowCollectionBehaviorStationary
                    | NSWindowCollectionBehavior::NSWindowCollectionBehaviorFullScreenAuxiliary,
            );
            panel.set_becomes_key_only_if_needed(true);

            // macOS: 强制窗口 + WebView 背景透明
            panel.set_opaque(false);
            panel.set_has_shadow(false);

            // 注册快捷键
            hotkeys::register_hotkeys(app.handle());

            info!("Dudu setup complete");
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            agent_bridge::send_to_agent,
            agent_bridge::get_agent_status,
            sidecar::start_agent,
            sidecar::stop_agent,
            sidecar::restart_agent,
            hotkeys::toggle_command_palette,
            hotkeys::toggle_pet_visibility,
        ])
        .on_window_event(|window, event| {
            if let tauri::WindowEvent::Destroyed = event {
                let sidecar: tauri::State<sidecar::SidecarManager> = window.state();
                let _ = sidecar.kill_agent();
            }
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
