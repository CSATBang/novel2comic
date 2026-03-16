# main.py
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
import uvicorn
from services.llm_service import generate_storyboard
from services.sd_webui_service import generate_image_webui
from services.sd_service import generate_image  # 新增导入

app = FastAPI()

class StoryboardRequest(BaseModel):
    novelText: str

class Panel(BaseModel):
    description: str
    visualPrompt: str

class StoryboardResponse(BaseModel):
    panels: list[Panel]

class ImageRequest(BaseModel):
    prompt: str
    negative_prompt: str = ""
    steps: int = 30
    width: int = 512
    height: int = 512

@app.get("/")
def root():
    return {"message": "Python service is running"}

@app.post("/generate-storyboard", response_model=StoryboardResponse)
async def generate_storyboard_api(req: StoryboardRequest):
    panels = generate_storyboard(req.novelText)
    return {"panels": panels}

@app.post("/generate-image")
async def generate_image_api(req: ImageRequest):
    try:
        data_uri = generate_image_webui(
            prompt=req.prompt,
            negative_prompt=req.negative_prompt,
            steps=req.steps,
            width=req.width,
            height=req.height
        )
        return {"image": data_uri}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=5000)