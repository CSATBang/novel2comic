# services/sd_webui_service.py
import requests
import base64

WEBUI_URL = "http://127.0.0.1:7860"  # 如果 WebUI 在其他机器，修改 IP

def generate_image_webui(
    prompt: str,
    negative_prompt: str = "nsfw, low quality, bad anatomy, ugly, blurry, text, watermark, extra fingers, missing fingers, poorly drawn, mutation, deformed",
    steps: int = 30,
    width: int = 576,
    height: int = 768,
    cfg_scale: float = 9.0,
    sampler_index: str = "DPM++ 2M Karras"
) -> str:
    payload = {
        "prompt": prompt,
        "negative_prompt": negative_prompt,
        "steps": steps,
        "width": width,
        "height": height,
        "cfg_scale": cfg_scale,
        "sampler_index": sampler_index,
        "batch_size": 1,
        "n_iter": 1,
    }
    print(f"[DEBUG] Sending to WebUI: {payload}")  # 可保留或删除
    response = requests.post(url=f"{WEBUI_URL}/sdapi/v1/txt2img", json=payload)
    if response.status_code != 200:
        raise Exception(f"SD WebUI error: {response.text}")
    result = response.json()
    return f"data:image/png;base64,{result['images'][0]}"