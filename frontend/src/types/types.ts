// 生成/请求状态枚举：指示各项（分镜、图片等）的当前状态
export enum GenerationStatus {
  IDLE = 'IDLE',
  LOADING = 'LOADING',
  SUCCESS = 'SUCCESS',
  ERROR = 'ERROR',
}

// 单个分镜的数据结构（前端使用）
export interface MangaPanel {
  id: string; // 唯一 id（用于 React key）
  sceneNumber: number; // 场景/镜头编号（从 1 开始）
  description: string; // 场景的文字描述（用于展示）
  visualPrompt: string; // 传给图像生成器的详细视觉提示语
  imageStatus: GenerationStatus; // 当前图片生成状态
  imageUrl?: string; // 如果已生成，保存 data URI（data:image/...;base64,...）
  error?: string; // 若生成失败，保存错误信息以展示
}

// 后端 / AI 返回的分镜结构（简单形式）
export interface StoryboardResponse {
  panels: {
    description: string;
    visualPrompt: string;
  }[];
}

export type AspectRatio = "16:9" | "1:1" | "9:16";

export interface AppSettings {
  useLocalBackend: boolean;
  backendUrl: string;
}

export interface AppState {
  novelText: string;
  storyboardStatus: GenerationStatus;
  panels: MangaPanel[];
  selectedStyle: string;
  settings: AppSettings;
}