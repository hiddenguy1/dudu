use futures_util::{SinkExt, StreamExt};
use log::{error, info, warn};
use serde::{Deserialize, Serialize};
use std::sync::Arc;
use tauri::{AppHandle, Emitter};
use tokio::sync::{mpsc, Mutex};
use tokio_tungstenite::{connect_async, tungstenite::Message};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AgentMessage {
    pub r#type: String,
    pub payload: serde_json::Value,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AgentStatus {
    pub connected: bool,
    pub reconnect_attempts: u32,
}

pub struct AgentBridge {
    pub status: AgentStatus,
    pub tx: Option<mpsc::Sender<String>>,
}

impl AgentBridge {
    pub fn new() -> Self {
        Self {
            status: AgentStatus { connected: false, reconnect_attempts: 0 },
            tx: None,
        }
    }
}

pub type SharedBridge = Arc<Mutex<AgentBridge>>;

const WS_URL: &str = "ws://localhost:8765";
const MAX_RECONNECT: u32 = 3;
const BASE_DELAY_SECS: u64 = 2;

/// Spawn WebSocket client with auto-reconnect
pub fn spawn_ws_client(app: AppHandle, bridge: SharedBridge, auth_token: String) {
    tauri::async_runtime::spawn(async move {
        ws_connect_loop(app, bridge, auth_token).await;
    });
}

async fn ws_connect_loop(app: AppHandle, bridge: SharedBridge, auth_token: String) {
    let mut attempt: u32 = 0;
    loop {
        if attempt >= MAX_RECONNECT {
            error!("Max reconnect attempts reached");
            break;
        }
        info!("WS connecting to {} (attempt {})", WS_URL, attempt + 1);

        match connect_async(WS_URL).await {
            Ok((ws_stream, _)) => {
                info!("WS connected");
                attempt = 0;
                handle_connection(ws_stream, &app, &bridge, &auth_token).await;
            }
            Err(e) => {
                error!("WS connect failed: {e}");
            }
        }

        // 断线后更新状态
        {
            let mut b = bridge.lock().await;
            b.status.connected = false;
            b.tx = None;
        }

        attempt += 1;
        let delay = BASE_DELAY_SECS * 2u64.pow(attempt - 1);
        warn!("Reconnecting in {delay}s...");
        tokio::time::sleep(std::time::Duration::from_secs(delay)).await;
    }
}

async fn handle_connection(
    ws_stream: tokio_tungstenite::WebSocketStream<tokio_tungstenite::MaybeTlsStream<tokio::net::TcpStream>>,
    app: &AppHandle,
    bridge: &SharedBridge,
    auth_token: &str,
) {
    let (mut write, mut read) = ws_stream.split();

    // 发送 auth
    let auth_msg = serde_json::json!({
        "type": "auth",
        "payload": { "token": auth_token }
    });
    if let Err(e) = write.send(Message::Text(auth_msg.to_string().into())).await {
        error!("Failed to send auth: {e}");
        return;
    }

    // 创建发送通道
    let (tx, mut rx) = mpsc::channel::<String>(32);
    {
        let mut b = bridge.lock().await;
        b.status.connected = true;
        b.status.reconnect_attempts = 0;
        b.tx = Some(tx);
    }

    let write = Arc::new(Mutex::new(write));
    let write_clone = write.clone();
    let send_task = tauri::async_runtime::spawn(async move {
        while let Some(msg) = rx.recv().await {
            let mut w = write_clone.lock().await;
            if let Err(e) = w.send(Message::Text(msg.into())).await {
                error!("WS send error: {e}");
                break;
            }
        }
    });

    // 接收消息转发到前端
    while let Some(msg) = read.next().await {
        match msg {
            Ok(Message::Text(text)) => {
                let _ = app.emit("agent-message", text.to_string());
            }
            Ok(Message::Close(_)) => {
                info!("WS closed by server");
                break;
            }
            Err(e) => {
                error!("WS read error: {e}");
                break;
            }
            _ => {}
        }
    }

    send_task.abort();
}

#[tauri::command]
pub async fn send_to_agent(
    bridge: tauri::State<'_, SharedBridge>,
    message: String,
) -> Result<(), String> {
    let b = bridge.lock().await;
    match &b.tx {
        Some(tx) => tx.send(message).await.map_err(|e| e.to_string()),
        None => Err("Not connected to agent".into()),
    }
}

#[tauri::command]
pub async fn get_agent_status(
    bridge: tauri::State<'_, SharedBridge>,
) -> Result<AgentStatus, String> {
    let b = bridge.lock().await;
    Ok(b.status.clone())
}
