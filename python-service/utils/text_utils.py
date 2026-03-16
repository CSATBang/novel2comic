# utils/text_utils.py
import re

def split_text_by_paragraphs(text: str, max_paragraphs: int = 3) -> list:
    """
    将文本按段落分组，每组最多包含 max_paragraphs 个段落。
    段落由空行（\n\n）分隔，如果没有空行，则按句子分割降级。
    """
    # 尝试按空行分割
    paragraphs = [p.strip() for p in text.split('\n\n') if p.strip()]
    if not paragraphs:
        # 如果没有空行，按句子分割（简单版本：按句号、感叹号、问号分割）
        sentences = re.split(r'(?<=[。！？.!?])\s*', text)
        paragraphs = [s.strip() for s in sentences if s.strip()]
    
    chunks = []
    for i in range(0, len(paragraphs), max_paragraphs):
        chunk = '\n\n'.join(paragraphs[i:i+max_paragraphs])
        chunks.append(chunk)
    return chunks