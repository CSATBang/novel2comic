# services/llm_service.py
from llama_cpp import Llama
import os
import re
import json  # 新增导入

MODEL_PATH = os.path.join(os.path.dirname(__file__), '..', 'models', 'llama-model', 'Llama-3.2-3B-Instruct-Q6_K_L.gguf')

_llm = None

def get_llm():
    global _llm
    if _llm is None:
        print(f"Loading model from {MODEL_PATH}...")
        _llm = Llama(
            model_path=MODEL_PATH,
            n_ctx=2048,
            n_threads=4,
            n_gpu_layers=0,       # 如果有 GPU 可以调整
            verbose=False
        )
        print("Model loaded.")
    return _llm

def generate_storyboard(novel_text):
    """生成分镜数据（返回结构化列表）"""
    llm = get_llm()
    
    # prompt 模板（固定部分）
    prompt_template = """你是一个专业的漫画分镜师。请将以下小说片段分解成若干个连续的漫画分镜（通常3-6个）。
对于每个分镜，请提供：
1. description：用中文简要描述该分镜的画面内容和情节。
2. visualPrompt：用英文生成一个详细、高质量的图像生成提示词，描述画面风格、构图、光线、角色表情等，适合anime/manga风格。

请严格按照以下JSON格式输出，不要添加任何额外文本、注释或说明：

{{
  "panels": [
    {{ "description": "分镜1的描述", "visualPrompt": "分镜1的视觉提示" }},
    {{ "description": "分镜2的描述", "visualPrompt": "分镜2的视觉提示" }}
  ]
}}

小说片段：
"""
    prompt_suffix = "\n\nJSON输出："
    
    # 计算固定部分的 token 数
    fixed_prompt = prompt_template + prompt_suffix
    fixed_tokens = len(llm.tokenize(fixed_prompt.encode('utf-8')))
    
    # 计算小说文本的 token 数
    novel_bytes = novel_text.encode('utf-8')
    novel_tokens = len(llm.tokenize(novel_bytes))
    
    # 设定输出预留 token 数
    output_tokens = 500
    
    # 计算可用给小说文本的最大 token 数
    max_novel_tokens = llm.n_ctx() - fixed_tokens - output_tokens
    
    # 如果小说 token 数超过限制，截断文本
    if novel_tokens > max_novel_tokens:
        print(f"小说文本 token 数 {novel_tokens} 超过限制 {max_novel_tokens}，将进行截断")
        # 按比例截断
        ratio = max_novel_tokens / novel_tokens
        new_len = int(len(novel_text) * ratio)
        novel_text = novel_text[:new_len]
        # 重新计算并微调
        novel_tokens = len(llm.tokenize(novel_text.encode('utf-8')))
        while novel_tokens > max_novel_tokens:
            new_len = int(len(novel_text) * 0.9)
            novel_text = novel_text[:new_len]
            novel_tokens = len(llm.tokenize(novel_text.encode('utf-8')))
        print(f"截断后 token 数: {novel_tokens}")
    
    # 构建最终 prompt
    prompt = prompt_template + novel_text + prompt_suffix
    
    output = llm(
        prompt,
        max_tokens=output_tokens,
        temperature=0.8,
        stop=None,
        echo=False
    )
    
    text = output["choices"][0]["text"].strip()
    
    print("\n========== 模型原始输出 ==========")
    print(text)
    print("===================================\n")
    
    return _parse_storyboard_json(text)

def _parse_storyboard_json(text):
    """使用 json.JSONDecoder 精确提取第一个 JSON 对象"""
    import json
    text = text.strip()
    start = text.find('{')
    if start == -1:
        print("未找到JSON起始符号，回退到标签解析")
        return _parse_storyboard_fallback(text)
    
    decoder = json.JSONDecoder()
    try:
        # 从起始位置解析
        obj, idx = decoder.raw_decode(text[start:])
        panels = obj.get("panels", [])
        result = []
        for p in panels:
            result.append({
                "description": p.get("description", "未提取到描述"),
                "visualPrompt": p.get("visualPrompt", "未提取到视觉提示")
            })
        return result
    except json.JSONDecodeError as e:
        print(f"JSON解析失败: {e}")
        # 打印出错附近内容以便调试
        print("出错位置附近:", text[start:start+200])
        return _parse_storyboard_fallback(text)

def _parse_storyboard_fallback(text):
    """原有的解析逻辑（按“分镜X”标签解析）"""
    panels = []
    parts = re.split(r'(分镜\d+)', text)
    if parts[0].strip():
        first_part = parts[0].strip()
        prompt_match = re.search(r'视觉提示[：:]\s*(.*?)(?=\n|$)', first_part, re.DOTALL)
        if prompt_match:
            description = first_part[:prompt_match.start()].strip()
            visual_prompt = prompt_match.group(1).strip()
        else:
            description = first_part
            visual_prompt = ""
        panels.append({"description": description, "visualPrompt": visual_prompt})
        start_i = 1
    else:
        start_i = 1
    
    for i in range(start_i, len(parts), 2):
        content = parts[i+1].strip()
        desc_match = re.search(r'描述[：:]\s*(.*?)(?=\n\s*视觉提示[：:]|$)', content, re.DOTALL)
        prompt_match = re.search(r'视觉提示[：:]\s*(.*?)(?=\n\s*分镜|$)', content, re.DOTALL)
        description = desc_match.group(1).strip() if desc_match else "未提取到描述"
        visual_prompt = prompt_match.group(1).strip() if prompt_match else ""
        visual_prompt = re.sub(r'^[-•]\s*', '', visual_prompt, flags=re.MULTILINE)
        visual_prompt = visual_prompt.replace('\n', ' ')
        panels.append({"description": description, "visualPrompt": visual_prompt})
    
    if not panels:
        panels.append({"description": text[:200], "visualPrompt": "default prompt"})
    return panels