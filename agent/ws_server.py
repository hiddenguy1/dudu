"""Dudu Agent WebSocket Server - 通信层验证"""

import asyncio
import json
import uuid

import websockets


TOKEN = str(uuid.uuid4())


async def handler(websocket):
    """处理单个 WebSocket 连接"""
    authenticated = False

    # 第一条消息必须是认证
    try:
        raw = await asyncio.wait_for(websocket.recv(), timeout=10)
    except (asyncio.TimeoutError, websockets.ConnectionClosed):
        return

    try:
        msg = json.loads(raw)
    except json.JSONDecodeError:
        await websocket.close(1002, "invalid json")
        return

    if msg.get("type") != "auth" or msg.get("token") != TOKEN:
        await websocket.send(json.dumps({"type": "auth_result", "success": False}))
        await websocket.close(1008, "auth failed")
        return

    authenticated = True
    await websocket.send(json.dumps({"type": "auth_result", "success": True}))
    print(f"[server] 客户端已认证: {websocket.remote_address}")

    # 消息循环
    async for raw in websocket:
        try:
            msg = json.loads(raw)
        except json.JSONDecodeError:
            continue

        msg_type = msg.get("type")

        if msg_type == "ping":
            await websocket.send(json.dumps({"type": "pong"}))

        elif msg_type == "user_message":
            content = msg.get("content", "")
            print(f"[server] 收到消息: {content}")

            # 1) thinking 状态
            await websocket.send(json.dumps({
                "version": "v1", "type": "agent_status", "status": "thinking"
            }))

            # 2) 模拟思考
            await asyncio.sleep(0.5)

            # 3) 流式 delta
            await websocket.send(json.dumps({
                "version": "v1", "type": "agent_stream_delta", "content": "你好"
            }))
            await websocket.send(json.dumps({
                "version": "v1", "type": "agent_stream_delta", "content": "呀主人！"
            }))

            # 4) 完整响应
            await websocket.send(json.dumps({
                "version": "v1", "type": "agent_response", "content": "你好呀主人！"
            }))

            # 5) 情绪
            await websocket.send(json.dumps({
                "version": "v1", "type": "emotion", "emotion": "happy"
            }))


async def main():
    print(f"[server] TOKEN={TOKEN}")
    print("[server] 启动 ws://localhost:8765")
    async with websockets.serve(handler, "localhost", 8765):
        await asyncio.Future()  # 永久运行


if __name__ == "__main__":
    asyncio.run(main())
