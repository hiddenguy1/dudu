use log::{error, info, warn};
use std::io::{BufRead, BufReader};
use std::process::{Child, Command, Stdio};
use std::sync::Mutex;

const MAX_RESTART: u32 = 3;

pub struct SidecarManager {
    child: Mutex<Option<Child>>,
    auth_token: Mutex<Option<String>>,
    restart_count: Mutex<u32>,
}

impl SidecarManager {
    pub fn new() -> Self {
        Self {
            child: Mutex::new(None),
            auth_token: Mutex::new(None),
            restart_count: Mutex::new(0),
        }
    }

    pub fn get_auth_token(&self) -> Option<String> {
        self.auth_token.lock().ok()?.clone()
    }

    pub fn spawn_agent(&self) -> Result<String, String> {
        let mut guard = self.child.lock().map_err(|e| e.to_string())?;
        if guard.is_some() {
            return Err("Agent already running".into());
        }

        let token = uuid::Uuid::new_v4().to_string();
        let agent_script = std::env::current_dir()
            .unwrap()
            .join("../agent/main.py");

        info!("Starting agent: {:?}", agent_script);
        let mut child = Command::new("python3")
            .arg(&agent_script)
            .arg("--auth-token")
            .arg(&token)
            .stdout(Stdio::piped())
            .stderr(Stdio::piped())
            .spawn()
            .map_err(|e| format!("Spawn failed: {e}"))?;

        // 等待 AGENT_READY
        let stdout = child.stdout.take().ok_or("No stdout")?;
        let reader = BufReader::new(stdout);
        for line in reader.lines() {
            let line = line.map_err(|e| e.to_string())?;
            if line.contains("AGENT_READY") {
                *guard = Some(child);
                *self.auth_token.lock().unwrap() = Some(token.clone());
                *self.restart_count.lock().unwrap() = 0;
                info!("Agent ready, pid={}", guard.as_ref().unwrap().id());
                return Ok(token);
            }
        }
        Err("Agent exited before AGENT_READY".into())
    }

    pub fn kill_agent(&self) -> Result<String, String> {
        let mut guard = self.child.lock().map_err(|e| e.to_string())?;
        match guard.take() {
            Some(mut child) => {
                #[cfg(unix)]
                {
                    unsafe { libc::kill(child.id() as i32, libc::SIGTERM); }
                }
                #[cfg(not(unix))]
                {
                    let _ = child.kill();
                }
                match child.wait() {
                    Ok(s) => Ok(format!("Agent stopped: {s}")),
                    Err(e) => Err(format!("Wait failed: {e}")),
                }
            }
            None => Err("No agent running".into()),
        }
    }

    pub fn is_running(&self) -> bool {
        self.child.lock().map(|g| g.is_some()).unwrap_or(false)
    }

    /// 检测崩溃并自动重启
    pub fn check_and_restart(&self) -> Result<Option<String>, String> {
        let mut guard = self.child.lock().map_err(|e| e.to_string())?;
        if let Some(ref mut child) = *guard {
            match child.try_wait() {
                Ok(Some(status)) => {
                    warn!("Agent crashed: {status}");
                    *guard = None;
                    drop(guard);

                    let mut count = self.restart_count.lock().unwrap();
                    if *count >= MAX_RESTART {
                        return Err("Max restart attempts reached".into());
                    }
                    *count += 1;
                    drop(count);

                    return self.spawn_agent().map(Some);
                }
                Ok(None) => {} // still running
                Err(e) => error!("try_wait error: {e}"),
            }
        }
        Ok(None)
    }
}

#[tauri::command]
pub fn start_agent(
    sidecar: tauri::State<'_, SidecarManager>,
) -> Result<String, String> {
    sidecar.spawn_agent()
}

#[tauri::command]
pub fn stop_agent(
    sidecar: tauri::State<'_, SidecarManager>,
) -> Result<String, String> {
    sidecar.kill_agent()
}

#[tauri::command]
pub fn restart_agent(
    sidecar: tauri::State<'_, SidecarManager>,
) -> Result<String, String> {
    let _ = sidecar.kill_agent(); // ignore if not running
    sidecar.spawn_agent()
}