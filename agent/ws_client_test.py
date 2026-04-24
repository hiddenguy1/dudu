"""Dudu Agent WebSocket Client Test - 验证通信协议"""

import asyncio
import json
import sys

import websockets


EXPECTED_SEQUENCE = [
    ("auth_result", lambda m: m["success"] is True),
    ("agent_status", lambda m: m["status"] == "thinking"),
    ("agent_stream_delta", lambda m: m["content"] == "你好"),
    ("agent_stream_delta", lambda m: m["content"] == "呀主人！"),
    ("agent_response", lambda m: m["content"] == "你好呀主人！"),
    ("emotion", lambda m: m["emotion"] == "happy"),
]


async def run_test(token: str):
    uri = "ws://localhost:8765"
    print(f"[client] 连接 {uri}")

    async with websockets.connect(uri, proxy=None) as ws:
        # 1) 认证
        await ws.send(json.dumps({"type": "auth", "token": token}))
        print("[client] 已发送认证")

        # 收认证结果
        auth_resp = json.loads(await ws.recv())
        print(f"[client] <- {auth_resp}")
        assert auth_resp == {"type": "auth_result", "success": True}, \
            f"认证失败: {auth_resp}"

        # 2) 心跳测试
        await ws.send(json.dumps({"type": "ping"}))
        pong = json.loads(await ws.recv())
        print(f"[client] <- {pong}")
        assert pong == {"type": "pong"}, f"心跳失败: {pong}"
        print("[client] ✓ 心跳正常")

        # 3) 发送用户消息
        await ws.send(json.dumps({
            "type": "user_message", "content": "你好"
        }))
        print("[client] 已发送 user_message")

        # 4) 按顺序收取响应（跳过 auth_result，已收过）
        received = []
        for _ in range(5):  # agent_status + 2 delta + response + emotion
            raw = await asyncio.wait_for(ws.recv(), timeout=5)
            msg = json.loads(raw)
            received.append(msg)
            print(f"[client] <- {msg}")

    # 5) 验证消息顺序
    print("\n===== 验证消息序列 =====")
    expected_after_auth = EXPECTED_SEQUENCE[1:]  # 跳过 auth_result
    all_pass = True
    for i, (msg, (exp_type, validator)) in enumerate(
        zip(received, expected_after_auth)
    ):
        ok = msg.get("type") == exp_type and validator(msg)
        status = "✓" if ok else "✗"
        print(f"  [{status}] #{i+1} type={exp_type}")
        if not ok:
            all_pass = False

    if all_pass:
        print("\n✅ 所有消息验证通过！协议符合预期。")
    else:
        print("\n❌ 部分消息验证失败！")
        sys.exit(1)


def main():
    if len(sys.argv) < 2:
        print("用法: uv run python ws_client_test.py <TOKEN>")
        sys.exit(1)
    token = sys.argv[1]
    asyncio.run(run_test(token))


if __name__ == "__main__":
    main()
