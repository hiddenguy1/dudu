"""Dudu 性格系统 — 加载 SOUL.md 并推断情绪"""

from __future__ import annotations

import re
from pathlib import Path

# SOUL.md 与本文件同目录
_SOUL_PATH = Path(__file__).parent / "SOUL.md"

# ---------- 情绪规则 ----------

_EMOTION_RULES: list[tuple[re.Pattern, str]] = [
    # happy
    (re.compile(r"谢谢|好棒|太好了|厉害|爱你|喜欢|开心|哈哈|棒|赞|可爱|❤|😊|🎉"), "happy"),
    # sleepy
    (re.compile(r"晚安|困了|睡了|休息|累了|打哈欠|早点睡"), "sleepy"),
    # thinking (问号结尾 / 疑问词)
    (re.compile(r"[？?]|为什么|怎么|什么|如何|能不能|可以吗|是不是|吗$"), "thinking"),
    # confused
    (re.compile(r"不懂|不明白|不理解|看不懂|啥意思|什么意思"), "confused"),
]

_DEFAULT_EMOTION = "speaking"


def load_soul() -> str:
    """读取 SOUL.md 内容作为 system prompt"""
    try:
        return _SOUL_PATH.read_text(encoding="utf-8")
    except FileNotFoundError:
        return "你是 Dudu，一只可爱的桌面皮卡丘宠物。"


def infer_emotion(text: str) -> str:
    """根据用户消息推断情绪（简单规则，MVP 阶段）"""
    for pattern, emotion in _EMOTION_RULES:
        if pattern.search(text):
            return emotion
    return _DEFAULT_EMOTION


def build_system_prompt() -> str:
    """构建完整的 system prompt"""
    soul = load_soul()
    return soul
