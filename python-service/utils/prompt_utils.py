# utils/prompt_utils.py
import re
from pathlib import Path


def truncate_action(action, max_words=12):
    """截断过长的动作描述"""
    words = action.split()
    if len(words) > max_words:
        return ' '.join(words[:max_words]) + '...'
    return action

def build_prompt_from_panel(panel: dict, style: str = None) -> str:
    """
    根据分镜字段生成 Stable Diffusion 提示词。
    如果未传入 style，则使用默认的漫画风格关键词。
    """
    if style is None:
        style = "anime style, masterpiece, best quality, monochrome, grayscale, sharp lines, cel shaded, high contrast, detailed lineart, manga panel"

    shot = panel.get("shot", "").strip()
    action = panel.get("action", "").strip()
    emotion = panel.get("emotion", "").strip()
    environment = panel.get("environment", "").strip()
    characters = panel.get("characters", "").strip()

    # 截断过长的动作
    action = truncate_action(action, max_words=12)

    # 根据镜头类型调整描述侧重点
    shot_lower = shot.lower()
    if "close up" in shot_lower or "close-up" in shot_lower:
        main_parts = [
            shot,
            f"{action}, {emotion} expression" if emotion else action,
            characters,
            environment
        ]
    elif "wide" in shot_lower or "establishing" in shot_lower:
        main_parts = [
            shot,
            environment,
            action,
            emotion + " expression" if emotion else "",
            characters
        ]
    else:
        main_parts = [
            shot,
            action,
            emotion + " expression" if emotion else "",
            characters,
            environment
        ]

    parts = [p for p in main_parts if p]
    prompt = ", ".join(parts)

    # 添加风格词
    prompt += f", {style}"

    # 清理多余空格和逗号
    prompt = re.sub(r'\s+', ' ', prompt).strip()
    prompt = re.sub(r',\s*,', ',', prompt)
    return prompt

def load_prompt(name: str):
    path = Path("prompts") / name
    return path.read_text(encoding="utf-8")