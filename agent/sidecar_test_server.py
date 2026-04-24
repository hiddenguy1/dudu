import asyncio
import signal
import sys

async def main():
    print("AGENT_READY", flush=True)  # 告诉 Rust 进程已就绪
    
    # 优雅关闭
    loop = asyncio.get_event_loop()
    stop = asyncio.Event()
    
    def handle_signal():
        print("AGENT_STOPPING", flush=True)
        stop.set()
    
    for sig in (signal.SIGTERM, signal.SIGINT):
        loop.add_signal_handler(sig, handle_signal)
    
    # 模拟运行
    try:
        while not stop.is_set():
            await asyncio.sleep(1)
            print("AGENT_HEARTBEAT", flush=True)
    except asyncio.CancelledError:
        pass
    
    print("AGENT_STOPPED", flush=True)

asyncio.run(main())
