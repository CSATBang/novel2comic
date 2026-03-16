// 服务层：封装与云端（Gemini）或本地 Go 后端的交互函数
// 这个文件导出两个主函数：generateStoryboard 与 generatePanelImage
// 前者将小说文本发送给 AI / 本地后端并返回拆分好的分镜数据
// 后者根据视觉提示（visualPrompt）生成图像（返回 data URI）
import { GoogleGenAI, Type } from "@google/genai";
import { StoryboardResponse, AppSettings } from "../types/types";
// --- Cloud (Gemini) Implementation ---

const getClient = () => {
  // 注意：在 Vite 的 TS 配置中，直接使用 import.meta.env 有时会触发类型错误。
  // 这里我们用 any 断言以避免类型检查阻拦运行时访问环境变量（便于小白上手）。
  const env: any = (import.meta as any).env;
  const apiKey = env.VITE_API_KEY;
  console.log('API Key from env:', env.VITE_API_KEY);
  console.log('All env vars:', env);
  if (!apiKey) {
    throw new Error("API Key is missing. Please check your environment configuration.");
  }
  return new GoogleGenAI({ apiKey });
};

const generateStoryboardCloud = async (novelText: string): Promise<StoryboardResponse> => {
  const ai = getClient();
  const prompt = `
    You are a professional Manga Editor and Art Director. 
    Analyze the following excerpt from a novel. 
    Break it down into 3 to 6 distinct sequential panels for a manga/comic adaptation.
    
    For each panel provide:
    1. 'description': A brief narrative description of what happens.
    2. 'visualPrompt': A highly detailed, English image generation prompt describing the visual scene, characters, setting, lighting, and camera angle. 
       Optimize this prompt for an anime-style image generator (like Counterfeit-V3.0 or Niji). 
       Include keywords like: "anime style, high quality, detailed, manga aesthetic".
    
    Novel Text:
    "${novelText}"
  `;

  const response = await ai.models.generateContent({
    model: "gemini-2.5-flash",
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          panels: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                description: { type: Type.STRING },
                visualPrompt: { type: Type.STRING },
              },
              required: ["description", "visualPrompt"],
            },
          },
        },
        required: ["panels"],
      },
    },
  });

  const jsonText = response.text;
  if (!jsonText) throw new Error("No response from AI");
  
  return JSON.parse(jsonText) as StoryboardResponse;
};

const generatePanelImageCloud = async (visualPrompt: string): Promise<string> => {
  const ai = getClient();
  const enhancedPrompt = `${visualPrompt}, anime style, masterpiece, best quality, manga illustration, 2D`;

  const response = await ai.models.generateContent({
    model: "gemini-2.5-flash-image",
    contents: { parts: [{ text: enhancedPrompt }] },
  });

  if (response.candidates && response.candidates.length > 0) {
    // 使用可选链防止类型错误（某些响应结构可能没有 content 或 parts）
    const parts = response.candidates[0].content?.parts || [];
    for (const part of parts) {
      if (part.inlineData && (part.inlineData as any).data) {
         return `data:${(part.inlineData as any).mimeType};base64,${(part.inlineData as any).data}`;
      }
    }
  }
  throw new Error("No image generated.");
};

// --- Local (Go Backend) Implementation ---

const generateStoryboardLocal = async (novelText: string, backendUrl: string): Promise<StoryboardResponse> => {
  // Expects Go backend: POST /api/storyboard { "novelText": "..." }
  // The Go backend should return the same JSON structure as StoryboardResponse
  try {
    const response = await fetch(`${backendUrl}/api/storyboard`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ novelText }),
    });

    if (!response.ok) {
      throw new Error(`Backend Error: ${response.status} ${response.statusText}`);
    }
    return await response.json();
  } catch (error) {
    console.error("Local Backend Error:", error);
    throw new Error(`Failed to connect to local backend at ${backendUrl}. Ensure the Go server is running.`);
  }
};

const generatePanelImageLocal = async (visualPrompt: string, backendUrl: string): Promise<string> => {
  // Expects Go backend: POST /api/image { "prompt": "..." }
  // Returns plain text Data URI (e.g., "data:image/png;base64,....")
  try {
    const response = await fetch(`${backendUrl}/api/image`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt: visualPrompt }),
    });

    if (!response.ok) {
      throw new Error(`Backend Error: ${response.status} ${response.statusText}`);
    }
    return await response.text(); 
  } catch (error) {
    console.error("Local Backend Error:", error);
    throw new Error(`Failed to connect to local backend at ${backendUrl}.`);
  }
};

// --- Public Interface ---

export const generateStoryboard = async (novelText: string, settings: AppSettings): Promise<StoryboardResponse> => {
  if (settings.useLocalBackend) {
    return generateStoryboardLocal(novelText, settings.backendUrl);
  }
  return generateStoryboardCloud(novelText);
};

export const generatePanelImage = async (visualPrompt: string, settings: AppSettings): Promise<string> => {
  if (settings.useLocalBackend) {
    return generatePanelImageLocal(visualPrompt, settings.backendUrl);
  }
  return generatePanelImageCloud(visualPrompt);
};


