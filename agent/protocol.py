"""Dudu Agent 消息协议 v1 — 构造标准化 WebSocket 消息"""

from __future__ import annotations

import time
from typing import Any

PROTOCOL_VERSION = "v1"


def _base(msg_type: str, **kwargs: Any) -> dict:
    """所有消息的公共字段"""
    return {"version": PROTOCOL_VERSION, "type": msg_type, "ts": time.time(), **kwargs}


def make_message(msg_type: str, **kwargs: Any) -> dict:
    """通用消息构造"""
    return _base(msg_type, **kwargs)


def make_status(status: str, detail: str = "") -> dict:
    """agent_status: thinking / responding / idle"""
    payload = _base("agent_status", status=status)
    if detail:
        payload["detail"] = detail
    return payload


def make_stream_delta(content: str) -> dict:
    """agent_stream_delta: 流式文本片段"""
    return _base("agent_stream_delta", content=content)


def make_response(content: str) -> dict:
    """agent_response: 完整响应（流结束后发送）"""
    return _base("agent_response", content=content)


def make_emotion(emotion: str) -> dict:
    """emotion: happy / thinking / confused / sleepy / speaking"""
    return _base("emotion", emotion=emotion)


def make_error(message: str) -> dict:
    """error: 错误消息"""
    return _base("error", message=message)


def make_auth_result(success: bool) -> dict:
    """auth_result: 认证结果"""
    return {"type": "auth_result", "success": success}


def make_pong() -> dict:
    """pong: 心跳响应"""
    return {"type": "pong"}
