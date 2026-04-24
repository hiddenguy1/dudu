"""最小打包测试 - 验证 cx_Freeze 能否打包 websockets"""
import asyncio
import json
import websockets

async def main():
    print("Dudu Agent v0.1.0")
    print(f"Python websockets {websockets.__version__}")
    print("Agent ready - pack test successful!")

if __name__ == "__main__":
    asyncio.run(main())
