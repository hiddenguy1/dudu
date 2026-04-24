import asyncio
import subprocess
import time

async def execute_applescript(script: str, timeout: float = 5.0):
    """执行 AppleScript，超时自动降级"""
    try:
        proc = await asyncio.create_subprocess_exec(
            'osascript', '-e', script,
            stdout=asyncio.subprocess.PIPE,
            stderr=asyncio.subprocess.PIPE
        )
        stdout, stderr = await asyncio.wait_for(
            proc.communicate(), timeout=timeout
        )
        if proc.returncode == 0:
            return True, stdout.decode().strip()
        else:
            return False, stderr.decode().strip()
    except asyncio.TimeoutError:
        proc.kill()
        return False, "TIMEOUT"

async def main():
    tests = [
        # 测试 1：简单命令（应该成功）
        ('tell application "Finder" to get name of startup disk', "获取启动盘名称"),
        # 测试 2：获取当前日期（应该成功）
        ('return (current date) as string', "获取当前日期"),
        # 测试 3：打开 Finder（应该成功）
        ('tell application "Finder" to activate', "激活 Finder"),
        # 测试 4：获取桌面文件列表（应该成功）
        ('tell application "Finder" to get name of every file of desktop', "桌面文件列表"),
        # 测试 5：模拟超时（delay 10 秒，5 秒超时应该触发）
        ('delay 10', "模拟超时（应该在 5 秒后被 kill）"),
    ]
    
    for script, desc in tests:
        print(f"\n--- 测试: {desc} ---")
        start = time.time()
        success, result = await execute_applescript(script)
        elapsed = time.time() - start
        status = "✅" if success else ("⏰ TIMEOUT" if result == "TIMEOUT" else "❌")
        print(f"  {status} ({elapsed:.1f}s): {result[:100]}")

asyncio.run(main())
