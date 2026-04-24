"""Mock LLM — MVP 阶段模拟流式 AI 响应（不需要真 API Key）"""

from __future__ import annotations

import asyncio
import random

# ---------- 预设回复表 ----------

_PRESET: list[tuple[list[str], str]] = [
    (["你好", "嗨", "hi", "hello", "哈喽"],
     "你好呀主人！今天想聊什么？皮卡！"),
    (["帮我打开", "打开", "启动", "运行"],
     "好的，马上帮你打开！ヾ(≧▽≦*)o"),
    (["晚安", "睡了", "困了"],
     "晚安主人，早点休息哦～明天见！(◕ᴗ◕✿)"),
    (["谢谢", "感谢", "多谢"],
     "不客气呀～帮到主人就开心！皮卡！"),
    (["你是谁", "你叫什么"],
     "我是 Dudu 呀！主人的桌面小皮卡丘～(◕ᴗ◕✿)"),
    (["天气", "下雨", "晴天"],
     "主人要出门吗？记得看天气预报哦～"),
]

_RANDOM_REPLIES = [
    "皮卡～主人说的我记住啦！",
    "嗯嗯，Dudu 在听呢！(◕ᴗ◕✿)",
    "主人有什么需要帮忙的吗？皮卡？",
    "哇，好有趣！再跟 Dudu 说说嘛～",
    "Dudu 觉得主人说得对！ヾ(≧▽≦*)o",
]


def _match_reply(user_input: str) -> str:
    """匹配预设回复"""
    text = user_input.strip().lower()
    for keywords, reply in _PRESET:
        for kw in keywords:
            if kw in text:
                return reply
    return random.choice(_RANDOM_REPLIES)


async def stream_reply(user_input: str):
    """异步生成器：逐字流式输出回复

    Yields:
        str: 每次一个或几个字符
    """
    full_reply = _match_reply(user_input)

    # 模拟逐字输出，每次 1-3 个字符
    i = 0
    while i < len(full_reply):
        chunk_size = random.randint(1, 3)
        chunk = full_reply[i : i + chunk_size]
        yield chunk
        i += chunk_size
        # 模拟打字延迟 30-80ms
        await asyncio.sleep(random.uniform(0.03, 0.08))


def get_full_reply(user_input: str) -> str:
    """同步获取完整回复（用于非流式场景）"""
    return _match_reply(user_input)
