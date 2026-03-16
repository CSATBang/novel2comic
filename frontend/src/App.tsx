import React, { useState, useCallback } from 'react';
import { GenerationStatus, MangaPanel, AppSettings } from './types/types';
import { generateStoryboard, generatePanelImage } from './services/geminiService';
import { PanelCard } from './components/PanelCard';
import { SparklesIcon, BookOpenIcon, BoltIcon, Cog6ToothIcon, XMarkIcon, ServerIcon, CloudIcon } from '@heroicons/react/24/solid';

// App.tsx: 主 React 组件（页面入口）
// 这个文件包含：
// - 文本输入（小说片段）
// - 调用后端/云 AI 生成分镜（storyboard）
// - 为每个分镜生成图片（data URI）并展示
// 注释尽量面向入门用户，解释 state 的含义与主要函数的用途。

// 默认示例文本，方便刚打开页面就能点击生成查看效果
const DEFAULT_NOVEL = `The wind howled through the broken windows of the abandoned clock tower. Kael tightened his grip on the rusted dagger, his knuckles turning white. Across the room, a pair of glowing red eyes emerged from the shadows. "I've been waiting for you, human," the beast growled, its voice like grinding stones. Kael stepped forward, the moonlight reflecting off his determined eyes. "And I'm here to end this."`;

const App: React.FC = () => {
  // 页面状态说明（小白注释）:
  // novelText: 文本输入区域的内容（小说片段）
  // storyboardStatus: 生成分镜的状态（空闲/加载中/成功/失败）
  // panels: 生成后的分镜数组，每个分镜包含描述、视觉提示与图片状态
  // error: 全局错误信息（例如生成失败的原因）
  const [novelText, setNovelText] = useState(DEFAULT_NOVEL);
  const [storyboardStatus, setStoryboardStatus] = useState<GenerationStatus>(GenerationStatus.IDLE);
  const [panels, setPanels] = useState<MangaPanel[]>([]);
  const [error, setError] = useState<string | null>(null);
  
  // Settings State
  // 设置面板开关与配置信息
  const [showSettings, setShowSettings] = useState(false);
  const [settings, setSettings] = useState<AppSettings>({
    useLocalBackend: false,
    backendUrl: 'http://localhost:8080'
  });

  // 当用户点击「Generate Storyboard」时调用
  // 作用：将小说文本发送给后台（本地或云），得到分镜（panels）并写入 state
  const handleCreateStoryboard = async () => {
    if (!novelText.trim()) return;
    
    setStoryboardStatus(GenerationStatus.LOADING);
    setError(null);
    setPanels([]); // Clear previous

    try {
      const response = await generateStoryboard(novelText, settings);
      
      // 把 AI 返回的 panels 转换成前端使用的 MangaPanel 结构
      const newPanels: MangaPanel[] = response.panels.map((p, index) => ({
        id: crypto.randomUUID(),
        sceneNumber: index + 1,
        description: p.description,
        visualPrompt: p.visualPrompt,
        imageStatus: GenerationStatus.IDLE,
      }));

      setPanels(newPanels);
      setStoryboardStatus(GenerationStatus.SUCCESS);
    } catch (err) {
      console.error(err);
      setError(err instanceof Error ? err.message : "Failed to generate storyboard");
      setStoryboardStatus(GenerationStatus.ERROR);
    }
  };

  // 为单个 panel 生成图片（会调用本地或云的图生成功能）
  // 注意：这里使用 useCallback 并依赖 panels/settings
  const handleGenerateImage = useCallback(async (panelId: string) => {
    setPanels(prev => prev.map(p => 
      p.id === panelId ? { ...p, imageStatus: GenerationStatus.LOADING, error: undefined } : p
    ));

    try {
      // 从当前 panels 中找到目标 panel
      const panel = panels.find(p => p.id === panelId);
      if (!panel) return;

      // 调用服务层（geminiService）生成图像，返回的是 data URI（data:image/png;base64,...）
      const base64Image = await generatePanelImage(panel.visualPrompt, settings);

      // 更新对应 panel 的状态与图片链接
      setPanels(prev => prev.map(p => 
        p.id === panelId ? { ...p, imageStatus: GenerationStatus.SUCCESS, imageUrl: base64Image } : p
      ));
    } catch (err) {
      console.error(err);
      setPanels(prev => prev.map(p => 
        p.id === panelId ? { ...p, imageStatus: GenerationStatus.ERROR, error: "Failed to generate image. Please try again." } : p
      ));
    }
  }, [panels, settings]);

  const handleGenerateAll = async () => {
    // Generate all images sequentially to avoid rate limits (pseudo-queue)
    for (const panel of panels) {
      if (panel.imageStatus === GenerationStatus.IDLE || panel.imageStatus === GenerationStatus.ERROR) {
        await handleGenerateImage(panel.id);
      }
    }
  };

  return (
    <div className="min-h-screen bg-gray-900 text-white selection:bg-indigo-500 selection:text-white pb-20 relative">
      
      {/* Settings Modal */}
      {showSettings && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-fade-in">
          <div className="bg-gray-800 border border-gray-700 rounded-2xl p-6 w-full max-w-md shadow-2xl">
             <div className="flex justify-between items-center mb-6">
                <h3 className="text-xl font-bold flex items-center gap-2">
                  <Cog6ToothIcon className="w-6 h-6 text-gray-400" />
                  Configuration
                </h3>
                <button onClick={() => setShowSettings(false)} className="text-gray-400 hover:text-white">
                  <XMarkIcon className="w-6 h-6" />
                </button>
             </div>

             <div className="space-y-6">
                <div className="p-4 bg-gray-900/50 rounded-xl border border-gray-700">
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      {settings.useLocalBackend ? <ServerIcon className="w-5 h-5 text-green-400"/> : <CloudIcon className="w-5 h-5 text-blue-400"/>}
                      <span className="font-medium text-white">Backend Mode</span>
                    </div>
                    <button 
                      onClick={() => setSettings(s => ({ ...s, useLocalBackend: !s.useLocalBackend }))}
                      className={`relative inline-flex h-6 w-12 items-center rounded-full transition-colors duration-300 ${settings.useLocalBackend ? 'bg-green-600' : 'bg-blue-600'}`}
                    >
                      <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform duration-300 shadow ${settings.useLocalBackend ? 'translate-x-7' : 'translate-x-1'}`} />
                    </button>
                  </div>
                  <div className="text-xs text-gray-400 mt-1">
                    {settings.useLocalBackend 
                      ? "Using your local Go service (localhost). Good for showcasing your architecture."
                      : "Using Serverless Gemini API. Good for quick demos."}
                  </div>
                </div>

                {settings.useLocalBackend && (
                  <div className="animate-fade-in-up">
                    <label className="block text-sm font-medium text-gray-300 mb-2">Local Server URL</label>
                    <input 
                      type="text" 
                      value={settings.backendUrl}
                      onChange={(e) => setSettings(s => ({ ...s, backendUrl: e.target.value }))}
                      className="w-full bg-gray-900 border border-gray-600 rounded-lg px-4 py-2 text-white focus:ring-2 focus:ring-green-500 outline-none placeholder-gray-600"
                      placeholder="http://localhost:8080"
                    />
                    <p className="mt-2 text-xs text-yellow-500/80 flex items-center gap-1">
                      ⚠️ Ensure your Go server is running and CORS is allowed.
                    </p>
                  </div>
                )}
             </div>

             <div className="mt-8 flex justify-end">
               <button 
                onClick={() => setShowSettings(false)}
                className="bg-gray-700 hover:bg-gray-600 text-white px-6 py-2 rounded-lg font-medium transition-colors"
               >
                 Close
               </button>
             </div>
          </div>
        </div>
      )}

      {/* Header */}
      <header className="sticky top-0 z-50 bg-gray-900/90 backdrop-blur-md border-b border-gray-800 shadow-md">
        <div className="max-w-6xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className={`p-2 rounded-lg transition-all duration-500 ${settings.useLocalBackend ? 'bg-green-600 shadow-[0_0_15px_rgba(22,163,74,0.5)]' : 'bg-indigo-600 shadow-[0_0_15px_rgba(79,70,229,0.5)]'}`}>
              <BookOpenIcon className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight">Novel2Comic</h1>
              <div className="flex items-center gap-2">
                 <span className={`w-2 h-2 rounded-full animate-pulse ${settings.useLocalBackend ? 'bg-green-500' : 'bg-blue-500'}`}></span>
                 <span className="text-xs text-gray-400 font-medium">
                    {settings.useLocalBackend ? 'Local Architecture' : 'Cloud Serverless'}
                 </span>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <button 
              onClick={() => setShowSettings(true)}
              className="p-2 text-gray-400 hover:text-white hover:bg-gray-800 rounded-lg transition-colors group"
              title="Settings"
            >
              <Cog6ToothIcon className="w-6 h-6 transition-transform group-hover:rotate-45" />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 py-8">
        
        {/* Input Section */}
        <section className="mb-12">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-2xl font-semibold flex items-center gap-2">
              <span className="text-indigo-400">1.</span> Input Scene
            </h2>
            {settings.useLocalBackend && (
              <div className="flex items-center gap-2 text-xs font-mono text-green-400 px-3 py-1 border border-green-900/50 rounded-full bg-green-900/20">
                <span className="w-2 h-2 bg-green-500 rounded-full"></span>
                {settings.backendUrl}
              </div>
            )}
          </div>
          
          <div className="bg-gray-800 rounded-2xl p-1 shadow-2xl border border-gray-700 focus-within:border-indigo-500 transition-colors">
            <textarea
              value={novelText}
              onChange={(e) => setNovelText(e.target.value)}
              className="w-full h-40 bg-gray-900 rounded-xl p-4 text-gray-300 resize-none focus:outline-none text-lg leading-relaxed placeholder-gray-600"
              placeholder="Paste a scene from your novel here... (e.g., 'He drew his sword, facing the dragon...')"
            />
          </div>

          <div className="mt-6 flex justify-end">
            <button
              onClick={handleCreateStoryboard}
              disabled={storyboardStatus === GenerationStatus.LOADING || !novelText.trim()}
              className={`
                flex items-center gap-2 px-8 py-3 rounded-full font-bold text-lg shadow-lg transform hover:-translate-y-0.5 transition-all
                ${storyboardStatus === GenerationStatus.LOADING || !novelText.trim()
                  ? 'bg-gray-800 text-gray-500 cursor-not-allowed shadow-none'
                  : 'bg-gradient-to-r from-indigo-600 to-purple-600 text-white hover:from-indigo-500 hover:to-purple-500 shadow-indigo-900/20'}
              `}
            >
              {storyboardStatus === GenerationStatus.LOADING ? (
                <>
                  <SparklesIcon className="w-5 h-5 animate-spin" />
                  Processing Logic...
                </>
              ) : (
                <>
                  <SparklesIcon className="w-5 h-5" />
                  Generate Storyboard
                </>
              )}
            </button>
          </div>
          
          {error && (
            <div className="mt-4 p-4 bg-red-900/20 border border-red-800 text-red-300 rounded-lg text-sm flex items-start gap-3">
              <XMarkIcon className="w-5 h-5 flex-shrink-0 text-red-400" />
              <div>
                <span className="font-bold block mb-1">Error</span>
                {error}
              </div>
            </div>
          )}
        </section>

        {/* Results Section */}
        {panels.length > 0 && (
          <section className="animate-fade-in-up">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-2xl font-semibold flex items-center gap-2">
                <span className="text-indigo-400">2.</span> Visual Storyboard
              </h2>
              <button
                onClick={handleGenerateAll}
                className="flex items-center gap-2 text-sm bg-gray-800 hover:bg-gray-700 text-gray-300 px-4 py-2 rounded-lg transition-colors border border-gray-700"
              >
                <BoltIcon className="w-4 h-4 text-yellow-500" />
                Generate All Panels
              </button>
            </div>

            <div className="grid gap-8">
              {panels.map((panel) => (
                <PanelCard 
                  key={panel.id} 
                  panel={panel} 
                  onGenerate={handleGenerateImage} 
                />
              ))}
            </div>
          </section>
        )}
      </main>
    </div>
  );
};

export default App;