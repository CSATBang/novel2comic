import React from 'react';
import { MangaPanel, GenerationStatus } from '../types/types';
import { PhotoIcon, ArrowPathIcon, ExclamationCircleIcon } from '@heroicons/react/24/solid';

// PanelCard: 单个分镜卡片组件
// 说明（面向小白）:
// - 接收一个 MangaPanel 对象并展示描述、视觉提示与生成的图像（若已生成）
// - 提供一个按钮触发图片生成（通过父组件传入的 onGenerate）
// - 根据 panel.imageStatus 显示加载、错误或结果状态

interface PanelCardProps {
  panel: MangaPanel;
  onGenerate: (id: string) => void;
}

export const PanelCard: React.FC<PanelCardProps> = ({ panel, onGenerate }) => {
  const isGenerating = panel.imageStatus === GenerationStatus.LOADING;
  const hasImage = panel.imageStatus === GenerationStatus.SUCCESS && panel.imageUrl;
  const hasError = panel.imageStatus === GenerationStatus.ERROR;

  return (
    <div className="bg-gray-800 border border-gray-700 rounded-xl overflow-hidden shadow-lg flex flex-col md:flex-row h-auto md:h-80 transition-all hover:border-gray-600">
      {/* Left: Text Description */}
      <div className="p-6 md:w-1/3 flex flex-col justify-between border-b md:border-b-0 md:border-r border-gray-700">
        <div>
          <div className="flex items-center gap-2 mb-3">
            <span className="bg-indigo-600 text-white text-xs font-bold px-2 py-1 rounded uppercase tracking-wide">
              Panel {panel.sceneNumber}
            </span>
          </div>
          
          {/* 可滚动的场景描述 */}
          <div className="mb-4 max-h-24 overflow-y-auto">
            <h3 className="text-gray-300 text-sm font-medium mb-2 uppercase tracking-wider">Scene Description</h3>
            <p className="text-gray-100 text-base leading-relaxed">
              {panel.description}
            </p>
          </div>
          
          {/* 可滚动的视觉提示 */}
          <div className="mb-4 max-h-20 overflow-y-auto">
            <h4 className="text-gray-500 text-xs font-bold uppercase mb-1">Visual Prompt</h4>
            <p className="text-gray-400 text-xs italic">
              {panel.visualPrompt}
            </p>
          </div>
        </div>

        <button
          onClick={() => onGenerate(panel.id)}
          disabled={isGenerating}
          className={`
            w-full flex items-center justify-center gap-2 py-2 px-4 rounded-lg font-medium transition-colors
            ${isGenerating 
              ? 'bg-gray-700 text-gray-400 cursor-not-allowed' 
              : 'bg-indigo-600 hover:bg-indigo-500 text-white'}
          `}
        >
          {isGenerating ? (
            <>
              <ArrowPathIcon className="w-5 h-5 animate-spin" />
              Generating...
            </>
          ) : (
            <>
              <PhotoIcon className="w-5 h-5" />
              {hasImage ? 'Regenerate Image' : 'Generate Image'}
            </>
          )}
        </button>
      </div>

      {/* Right: Image Display */}
      <div className="md:w-2/3 bg-gray-900 relative flex items-center justify-center min-h-[300px]">
        {hasImage ? (
          <img 
            src={panel.imageUrl} 
            alt={`Panel ${panel.sceneNumber}`} 
            className="w-full h-full object-contain"
          />
        ) : (
          <div className="text-center p-8">
            {isGenerating ? (
               <div className="flex flex-col items-center gap-3">
                 <div className="w-12 h-12 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin"></div>
                 <p className="text-indigo-400 animate-pulse">Creating masterpiece...</p>
               </div>
            ) : hasError ? (
                <div className="flex flex-col items-center gap-2 text-red-400">
                    <ExclamationCircleIcon className="w-10 h-10" />
                    <p>Generation Failed</p>
                    <p className="text-xs text-red-500 max-w-xs">{panel.error}</p>
                </div>
            ) : (
              <div className="flex flex-col items-center gap-3 opacity-30">
                <PhotoIcon className="w-16 h-16" />
                <p>Waiting for generation</p>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};