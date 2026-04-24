"""Dudu Agent 入口 — WebSocket Server + 认证 + 消息循环 + 心跳"""

from __future__ import annotations

import argparse
import asyncio
import json
import signal
import sys

import websockets

from protocol import (
    make_auth_result,
    make_emotion,
    make_error,
    make_pong,
    make_response,
    make_status,
    make_stream_delta,
)
from soul import build_system_prompt, infer_emotion
from mock_llm import stream_reply

# ---------- 全局状态 ----------
_shutdown_event: asyncio.Event | None = None
_system_prompt: str = ""

HEARTBEAT_INTERVAL = 30  # 秒


async def _heartbeat(ws: websockets.ServerConnection):
    """服务端主动 ping，保持连接活跃"""
    try:
        while True:
            await asyncio.sleep(HEARTBEAT_INTERVAL)
            pong = await ws.ping()
            await asyncio.wait_for(pong, timeout=10)
    except (asyncio.TimeoutError, websockets.ConnectionClosed):
        pass


async def _authenticate(ws: websockets.ServerConnection, token: str) -> bool:
    """等待客户端第一条 auth 消息，验证 token"""
    try:
        raw = await asyncio.wait_for(ws.recv(), timeout=10)
    except (asyncio.TimeoutError, websockets.ConnectionClosed):
        return False
    try:
        msg = json.loads(raw)
    except json.JSONDecodeError:
        await ws.close(1002, "invalid json")
        return False
    if msg.get("type") != "auth" or msg.get("token") != token:
        await ws.send(json.dumps(make_auth_result(False)))
        await ws.close(1008, "auth failed")
        return False
    await ws.send(json.dumps(make_auth_result(True)))
    return True


async def _handle_user_message(ws: websockets.ServerConnection, content: str):
    """处理一条 user_message：推断情绪 → 流式回复 → 完整响应"""
    print(f"[agent] 收到: {content}")
    # 1) thinking
    await ws.send(json.dumps(make_status("thinking")))
    await asyncio.sleep(0.3)
    # 2) 流式 delta
    full_text = ""
    async for chunk in stream_reply(content):
        full_text += chunk
        await ws.send(json.dumps(make_stream_delta(chunk)))
    # 3) 完整响应
    await ws.send(json.dumps(make_response(full_text)))
    # 4) 情绪
    emotion = infer_emotion(content)
    await ws.send(json.dumps(make_emotion(emotion)))


async def handler(ws: websockets.ServerConnection, token: str):
    """单个连接的完整生命周期"""
    addr = ws.remote_address
    if not await _authenticate(ws, token):
        print(f"[agent] 认证失败: {addr}")
        return
    print(f"[agent] 客户端已认证: {addr}")
    # 启动心跳
    hb_task = asyncio.create_task(_heartbeat(ws))
    try:
        async for raw in ws:
            try:
                msg = json.loads(raw)
            except json.JSONDecodeError:
                await ws.send(json.dumps(make_error("invalid json")))
                continue
            msg_type = msg.get("type")
            if msg_type == "ping":
                await ws.send(json.dumps(make_pong()))
            elif msg_type == "user_message":
                content = msg.get("content", "")
                await _handle_user_message(ws, content)
            else:
                await ws.send(json.dumps(make_error(f"unknown type: {msg_type}")))
    except websockets.ConnectionClosed:
        print(f"[agent] 连接关闭: {addr}")
    finally:
        hb_task.cancel()


async def run_server(port: int, token: str):
    """启动 WebSocket Server"""
    global _shutdown_event, _system_prompt
    _shutdown_event = asyncio.Event()
    _system_prompt = build_system_prompt()
    loop = asyncio.get_running_loop()
    for sig in (signal.SIGTERM, signal.SIGINT):
        loop.add_signal_handler(sig, _shutdown_event.set)
    bound_handler = lambda ws: handler(ws, token)
    print(f"[agent] 启动 ws://localhost:{port}")
    print(f"[agent] TOKEN={token}")
    async with websockets.serve(bound_handler, "localhost", port):
        print("AGENT_READY", flush=True)
        await _shutdown_event.wait()
    print("[agent] 已关闭")


def main():
    parser = argparse.ArgumentParser(description="Dudu Agent")
    parser.add_argument("--port", type=int, default=8765)
    parser.add_argument("--auth-token", required=True)
    args = parser.parse_args()
    asyncio.run(run_server(args.port, args.auth_token))


if __name__ == "__main__":
    main()
