'use client';

import { useState } from 'react';
import PlagiarismModule from '@/components/PlagiarismModule';
import AIGCModule from '@/components/AIGCModule';
import ModularFormatter from '@/components/ModularFormatter';
import GradeModule from '@/components/GradeModule';

type TabType = 'plagiarism' | 'aigc' | 'format' | 'grade';

export default function Home() {
  const [activeTab, setActiveTab] = useState<TabType>('grade');

  const tabs = [
    { key: 'grade' as TabType, label: '格式评分', icon: '🏆', color: 'amber' },
    { key: 'aigc' as TabType, label: 'AIGC检测', icon: '🤖', color: 'purple' },
    { key: 'format' as TabType, label: '论文格式化', icon: '📑', color: 'emerald' },
    { key: 'plagiarism' as TabType, label: '论文查重', icon: '📊', color: 'blue' },
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-50">
      {/* 头部 */}
      <header className="bg-white/80 backdrop-blur-md shadow-sm border-b border-gray-100 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 sm:py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-gradient-to-br from-blue-500 via-purple-500 to-pink-500 rounded-xl flex items-center justify-center text-white font-bold text-lg shadow-lg">
                P
              </div>
              <div>
                <h1 className="text-lg sm:text-xl font-bold text-gray-800">论文工具箱</h1>
                <p className="text-xs sm:text-sm text-gray-500 hidden sm:block">格式评分 · AIGC检测 · 智能降重 · 论文查重</p>
              </div>
            </div>
            <a
              href="https://github.com/yuyuu521/paper-checker"
              target="_blank"
              rel="noopener noreferrer"
              className="text-gray-400 hover:text-gray-600 transition-colors"
            >
              <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 24 24">
                <path fillRule="evenodd" d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.531 1.032 1.531 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z" clipRule="evenodd" />
              </svg>
            </a>
          </div>
        </div>
      </header>

      {/* 导航标签 */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4">
        <div className="flex flex-wrap gap-2 sm:gap-1 bg-white/60 backdrop-blur-sm p-1.5 rounded-2xl shadow-sm w-fit border border-gray-100">
          {tabs.map(tab => (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={`px-4 sm:px-6 py-2.5 rounded-xl font-medium text-sm transition-all duration-200 ${
                activeTab === tab.key
                  ? `bg-white shadow-md text-${tab.color}-600 ring-1 ring-${tab.color}-100`
                  : 'text-gray-500 hover:text-gray-700 hover:bg-white/50'
              }`}
            >
              {tab.icon} {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* 主内容 */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 pb-12">
        {activeTab === 'grade' && <GradeModule />}
        {activeTab === 'aigc' && <AIGCModule />}
        {activeTab === 'format' && <ModularFormatter />}
        {activeTab === 'plagiarism' && <PlagiarismModule />}
      </main>

      {/* 底部 */}
      <footer className="text-center text-gray-400 text-xs py-8 px-4">
        <p>⚠️ 检测结果仅供参考，不构成学术建议</p>
        <p className="mt-1">10维度深度分析 · 格式评分排名 · 专业解剖报告</p>
      </footer>
    </div>
  );
}
