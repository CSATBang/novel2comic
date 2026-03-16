# services/llm_service.py
import json
import os
import re
import json5
from llama_cpp import Llama
from utils.text_utils import split_text_by_paragraphs
from utils.prompt_utils import build_prompt_from_panel, load_prompt
from langdetect import detect, DetectorFactory


# 确保语言检测结果稳定
DetectorFactory.seed = 0

MODEL_PATH = os.path.join(os.path.dirname(__file__), '..', 'models', 'qwen', 'qwen2.5-3b-instruct-q6_k.gguf')  # 根据实际路径修改

_llm = None

def get_llm():
    global _llm
    if _llm is None:
        print(f"Loading model from {MODEL_PATH}...")
        _llm = Llama(
            model_path=MODEL_PATH,
            n_ctx=4096,
            n_threads=8,
            n_gpu_layers=-1,        # 使用所有 GPU 层，若无 GPU 改为 0
            verbose=False
        )
        print("Model loaded.")
    return _llm

def detect_language(text: str) -> str:
    """检测文本语言，返回 'zh-cn' 或 'en' 等"""
    try:
        lang = detect(text)
        if lang.startswith('zh'):
            return 'zh'
        else:
            return 'en'
    except:
        # 检测失败时默认英文
        return 'en'

def extract_json_panels(text):
    """
    从模型输出中提取 JSON 对象并返回 panels 列表。失败返回 None。
    使用 json5 解析以提高容错性。
    """

    start = text.find("{")
    end = text.rfind("}")

    if start == -1 or end == -1 or end <= start:
        return None

    json_str = text[start:end + 1]

    json_str = re.sub(r'^```json\s*', '', json_str, flags=re.IGNORECASE)
    json_str = re.sub(r'```$', '', json_str).strip()

    try:
        data = json5.loads(json_str)
    except Exception as e:
        print(f"JSON5 decode error: {e}")
        try:
            data = json.loads(json_str)
        except json.JSONDecodeError as e2:
            print(f"JSON decode error: {e2}")
            return None

    panels = data.get("panels", [])
    if not isinstance(panels, list):
        return None

    cleaned = []
    for p in panels:
        cleaned.append({
            "shot": p.get("shot", ""),
            "action": p.get("action", ""),
            "emotion": p.get("emotion", ""),
            "environment": p.get("environment", ""),
            "characters": p.get("characters", ""),
            "description_zh": p.get("description_zh", "")
        })

    scene = data.get("scene", "")
    return cleaned, scene

def generate_storyboard_for_chunk(model, chunk: str, chunk_index: int, total_chunks: int, previous_scene: str = "", lang: str = "zh"):
    """
    对单个文本块生成结构化分镜 JSON，再通过模板构建最终提示词。
    previous_scene: 前一个块生成的 scene 摘要（英文），用于保持连续性。
    lang: 输入文本的语言（仅用于日志，不强制输出语言，因为我们已经指定了字段语言规则）。
    """
    lang_instruction = (
        "Output language rules:\n"
        "- 'description_zh' must be a short Chinese description of the panel (one sentence).\n"
        "- All other fields ('shot', 'action', 'emotion', 'environment', 'characters', 'scene') MUST contain ONLY English words. Absolutely NO Chinese characters allowed in these fields.\n"
        "- 'action' must be a short English verb phrase (3-8 words), present tense.\n"
        "- 'environment' must be specific in English: include location, time, lighting (e.g., 'dark bedroom, moonlight through window').\n"
        "- 'characters' must describe physical traits in English, e.g., 'Zhou Mingrui, a young man with black hair, wearing a long-sleeved shirt'. First appearance detailed, later use 'same man'.\n"
        "- If you are unsure how to describe something in English, use simple English words, do NOT fall back to Chinese."
    )

    system_prompt = load_prompt("storyboard_prompt.txt")
    system_prompt = system_prompt.replace("{{LANG_RULES}}", lang_instruction)
    
    context = f"Previous scene summary: {previous_scene}\n\n" if previous_scene else ""
    user_prompt = (
        context +
        f"Novel Segment ({chunk_index + 1}/{total_chunks}):\n{chunk}\n\n"
        "Example output format (for Chinese input with bedroom setting):\n"
        "{\n"
        '  "scene": "Zhou Mingrui wakes up in a strange bedroom",\n'
        '  "panels": [\n'
        '    { "panel_id": 1, "shot": "close up", "action": "opens eyes", "emotion": "painful", "environment": "dark bedroom, moonlight through window", "characters": "Zhou Mingrui, a young man with black hair, wearing linen shirt", "description_zh": "睁开眼睛" },\n'
        '    { "panel_id": 2, "shot": "wide shot", "action": "struggles to sit up", "emotion": "confused", "environment": "bedroom with desk and wardrobe visible", "characters": "same man", "description_zh": "挣扎着坐起" },\n'
        '    { "panel_id": 3, "shot": "medium shot", "action": "looks around the room", "emotion": "astonished", "environment": "bedroom, books and revolver on desk", "characters": "same man", "description_zh": "环顾房间" }\n'
        "  ]\n"
        "}\n\n"
        "Now generate the JSON:"
    )

    prompt = f"<|im_start|>system\n{system_prompt}<|im_end|>\n<|im_start|>user\n{user_prompt}<|im_end|>\n<|im_start|>assistant\n"

    response = model(prompt, max_tokens=2048, stop=["<|end|>"], echo=False)
    text = response["choices"][0]["text"]

    # 提取并解析 JSON
    panels_data, scene = extract_json_panels(text)
    if panels_data is None:
        print(f"JSON Parse Error in chunk {chunk_index}. Raw Text: {text[:500]}...")
        return [], ""
    
    print(f"Chunk {chunk_index} generated {len(panels_data)} raw panels")  # 调试日志

    # 通过模板构建最终提示词，并生成前端需要的格式
    formatted_panels = []
    for p in panels_data:
        visual_prompt = build_prompt_from_panel(p)  # 使用英文的 action, environment 等
        description_zh = p.get("description_zh", "").strip()
        if not description_zh:
            # 如果模型没输出 description_zh，降级使用 action（但 action 是英文，所以不理想）
            description_zh = p.get("action", "")
        formatted_panels.append({
            "description": description_zh,  # 中文描述
            "visualPrompt": visual_prompt,   # 英文提示词
            "structured": {
                "shot": p.get("shot", ""),
                "action": p.get("action", ""),
                "emotion": p.get("emotion", ""),
                "environment": p.get("environment", ""),
                "characters": p.get("characters", "")
            }
        })

    return formatted_panels, scene

def deduplicate_panels(panels):
    """基于 description 去重（简单版本）"""
    seen = set()
    unique = []
    for p in panels:
        key = p['description']
        if key not in seen:
            seen.add(key)
            unique.append(p)
    return unique

def generate_storyboard(novel_text: str):
    """
    主入口函数，将长文本按段落分组处理，合并所有分镜，并传递上下文摘要。
    """
    model = get_llm()

    # 检测输入语言（仅用于日志，不强制输出语言）
    lang = detect_language(novel_text)
    print(f"Detected input language: {lang}")

    # 按段落分组，每组最多 3 个段落
    chunks = split_text_by_paragraphs(novel_text, max_paragraphs=3)
    print(f"Split into {len(chunks)} chunks.")

    all_panels = []
    previous_scene = ""

    for i, chunk in enumerate(chunks):
        print(f"Processing chunk {i+1}/{len(chunks)}...")
        panels, scene = generate_storyboard_for_chunk(
            model, chunk, i, len(chunks),
            previous_scene=previous_scene,
            lang=lang
        )
        all_panels.extend(panels)
        if scene:
            previous_scene = scene
        else:
            previous_scene = ""

    # 去重
    all_panels = deduplicate_panels(all_panels)
    return all_panels