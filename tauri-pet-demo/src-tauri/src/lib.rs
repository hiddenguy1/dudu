use std::io::{BufRead, BufReader};
use std::process::{Child, Command, Stdio};
use std::sync::Mutex;
use tauri::{Manager, State};
use tauri_nspanel::WebviewWindowExt as NspanelExt;

struct AgentProcess(Mutex<Option<Child>>);

#[tauri::command]
fn start_agent(state: State<AgentProcess>) -> Result<String, String> {
    let mut guard = state.0.lock().map_err(|e| e.to_string())?;
    if guard.is_some() {
        return Err("Agent already running".into());
    }

    let agent_script = std::env::current_dir()
        .unwrap()
        .join("../agent/sidecar_test_server.py");

    let mut child = Command::new("python3")
        .arg(&agent_script)
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .spawn()
        .map_err(|e| format!("Failed to spawn agent: {e}"))?;

    // 读取 stdout 等待 AGENT_READY
    let stdout = child.stdout.take().ok_or("No stdout")?;
    let reader = BufReader::new(stdout);

    for line in reader.lines() {
        let line = line.map_err(|e| e.to_string())?;
        if line.contains("AGENT_READY") {
            // 就绪，把 stdout 放回去（实际上已经消费了，后续可用日志线程）
            *guard = Some(child);
            return Ok(format!("Agent started, pid: {}", guard.as_ref().unwrap().id()));
        }
    }

    Err("Agent process exited before AGENT_READY".into())
}

#[tauri::command]
fn stop_agent(state: State<AgentProcess>) -> Result<String, String> {
    let mut guard = state.0.lock().map_err(|e| e.to_string())?;
    match guard.take() {
        Some(mut child) => {
            // 发送 SIGTERM 优雅关闭
            #[cfg(unix)]
            {
                unsafe {
                    libc::kill(child.id() as i32, libc::SIGTERM);
                }
            }
            #[cfg(not(unix))]
            {
                let _ = child.kill();
            }

            // 等待退出（最多 5 秒）
            match child.wait() {
                Ok(status) => Ok(format!("Agent stopped: {status}")),
                Err(e) => Err(format!("Wait failed: {e}")),
            }
        }
        None => Err("No agent running".into()),
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_nspanel::init())
        .manage(AgentProcess(Mutex::new(None)))
        .setup(|app| {
            let window = app.get_webview_window("main").unwrap();
            let panel = window.to_panel().unwrap();

            use tauri_nspanel::cocoa::appkit::NSWindowCollectionBehavior;
            panel.set_collection_behaviour(
                NSWindowCollectionBehavior::NSWindowCollectionBehaviorCanJoinAllSpaces
                    | NSWindowCollectionBehavior::NSWindowCollectionBehaviorStationary
                    | NSWindowCollectionBehavior::NSWindowCollectionBehaviorFullScreenAuxiliary,
            );
            panel.set_becomes_key_only_if_needed(true);

            Ok(())
        })
        .invoke_handler(tauri::generate_handler![greet, start_agent, stop_agent])
        .on_window_event(|window, event| {
            if let tauri::WindowEvent::Destroyed = event {
                // 窗口关闭时自动 kill 子进程
                let state: State<AgentProcess> = window.state();
                if let Ok(mut guard) = state.0.lock() {
                    if let Some(mut child) = guard.take() {
                        #[cfg(unix)]
                        unsafe {
                            libc::kill(child.id() as i32, libc::SIGTERM);
                        }
                        let _ = child.wait();
                    }
                };
            }
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}

#[tauri::command]
fn greet(name: &str) -> String {
    format!("Hello, {}! You've been greeted from Rust!", name)
}
