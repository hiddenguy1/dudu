import asyncio
import json
import websockets

async def test():
    # 注意 proxy=None（系统有 SOCKS 代理）
    async with websockets.connect("ws://localhost:8765", proxy=None) as ws:
        # 认证
        await ws.send(json.dumps({"type": "auth", "token": "test-token-123"}))
        auth_resp = await ws.recv()
        print(f"Auth: {auth_resp}")
        
        # 发消息
        await ws.send(json.dumps({
            "version": "v1",
            "type": "user_message",
            "content": "你好呀"
        }))
        
        # 收集所有响应
        messages = []
        for _ in range(30):
            try:
                msg = await asyncio.wait_for(ws.recv(), timeout=5)
                data = json.loads(msg)
                messages.append(data)
                print(f"  [{data.get('type')}] {data.get('content', data.get('status', data.get('emotion', '')))}")
                if data.get("type") == "emotion":
                    break
            except asyncio.TimeoutError:
                break
        
        # 验证消息顺序
        types = [m["type"] for m in messages]
        print(f"\n消息顺序: {' → '.join(types)}")
        
        assert "agent_status" in types, "缺少 agent_status"
        assert "agent_response" in types, "缺少 agent_response"
        assert "emotion" in types, "缺少 emotion"
        print("\n✅ 全部通过！")

asyncio.run(test())
