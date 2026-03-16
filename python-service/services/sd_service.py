# services/sd_service.py
import torch
from diffusers import StableDiffusionPipeline
from PIL import Image
import io
import base64
import os

# 全局变量，避免重复加载模型
_pipe = None

def get_sd_pipeline():
    global _pipe
    if _pipe is None:
        print("Loading Stable Diffusion model...")
        # 使用轻量级模型，可根据需要更换
        model_id = "runwayml/stable-diffusion-v1-5"
        # 如果 GPU 可用，使用 GPU，否则用 CPU
        device = "cuda" if torch.cuda.is_available() else "cpu"
        dtype = torch.float16 if device == "cuda" else torch.float32
        _pipe = StableDiffusionPipeline.from_pretrained(
            model_id,
            torch_dtype=dtype,
            safety_checker=None,  # 可禁用安全检查加快速度
            requires_safety_checker=False
        )
        _pipe = _pipe.to(device)
        # 启用内存优化（可选）
        _pipe.enable_attention_slicing()
        print("Model loaded.")
    return _pipe

def generate_image(prompt: str, negative_prompt: str = "", steps: int = 20, width: int = 512, height: int = 512) -> str:
    """
    生成图片，返回 data URI (base64)
    """
    pipe = get_sd_pipeline()
    # 生成图像
    with torch.no_grad():
        image = pipe(
            prompt,
            negative_prompt=negative_prompt,
            num_inference_steps=steps,
            width=width,
            height=height
        ).images[0]
    
    # 转换为 base64
    buffered = io.BytesIO()
    image.save(buffered, format="PNG")
    img_base64 = base64.b64encode(buffered.getvalue()).decode()
    return f"data:image/png;base64,{img_base64}"