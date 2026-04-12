'use client';

import { useState } from 'react';
import TextInput from '@/components/TextInput';
import ResultCard from '@/components/ResultCard';
import RewritePanel from '@/components/RewritePanel';
import DatabaseResultCard from '@/components/DatabaseResultCard';
import ThesisFormatter from '@/components/ThesisFormatter';
import { AnalyzeResult } from '@/lib/analyzer';
import { DatabaseCheckResult } from '@/lib/database-checker';

type TabType = 'check' | 'rewrite' | 'database' | 'format';

export default function Home() {
  const [activeTab, setActiveTab] = useState<TabType>('check');
  const [inputText, setInputText] = useState('');
  const [analyzeResult, setAnalyzeResult] = useState<AnalyzeResult | null>(null);
  const [databaseResult, setDatabaseResult] = useState<DatabaseCheckResult | null>(null);
  const [rewriteResult, setRewriteResult] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleAnalyze = async (text: string) => {
    setInputText(text);
    setIsLoading(true);
    setError(null);

    try {
      const response = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text }),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || '分析失败');
      }

      const result = await response.json();
      setAnalyzeResult(result);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleDatabaseCheck = async (text: string) => {
    setInputText(text);
    setIsLoading(true);
    setError(null);

    try {
      const response = await fetch('/api/database-check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text }),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || '数据库查重失败');
      }

      const result = await response.json();
      setDatabaseResult(result);
      setActiveTab('database');
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleRewrite = async (text: string, options?: any) => {
    setInputText(text);
    setIsLoading(true);
    setError(null);

    try {
      const response = await fetch('/api/rewrite', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, options }),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || '改写失败');
      }

      const result = await response.json();
      setRewriteResult(result);
      setActiveTab('rewrite');
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50">
      {/* 头部 */}
      <header className="bg-white shadow-sm border-b border-gray-100">
        <div className="max-w-6xl mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-purple-600 rounded-xl flex items-center justify-center text-white font-bold text-lg">
                P
              </div>
              <div>
                <h1 className="text-xl font-bold text-gray-800">论文查重降重工具</h1>
                <p className="text-sm text-gray-500">智能检测 · AI识别 · 数据库查重 · 一键降重</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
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
        </div>
      </header>

      {/* 标签页 */}
      <div className="max-w-6xl mx-auto px-4 py-4">
        <div className="flex gap-1 bg-gray-100 p-1 rounded-xl w-fit">
          <button
            onClick={() => setActiveTab('check')}
            className={`px-4 py-2 rounded-lg font-medium transition-all ${
              activeTab === 'check'
                ? 'bg-white shadow text-blue-600'
                : 'text-gray-600 hover:text-gray-800'
            }`}
          >
            🔍 全面检测
          </button>
          <button
            onClick={() => setActiveTab('database')}
            className={`px-4 py-2 rounded-lg font-medium transition-all ${
              activeTab === 'database'
                ? 'bg-white shadow text-blue-600'
                : 'text-gray-600 hover:text-gray-800'
            }`}
          >
            🗄️ 数据库查重
          </button>
          <button
            onClick={() => setActiveTab('rewrite')}
            className={`px-4 py-2 rounded-lg font-medium transition-all ${
              activeTab === 'rewrite'
                ? 'bg-white shadow text-blue-600'
                : 'text-gray-600 hover:text-gray-800'
            }`}
          >
            ✨ 智能降重
          </button>
          <button
            onClick={() => setActiveTab('format')}
            className={`px-4 py-2 rounded-lg font-medium transition-all ${
              activeTab === 'format'
                ? 'bg-white shadow text-blue-600'
                : 'text-gray-600 hover:text-gray-800'
            }`}
          >
            📑 论文格式化
          </button>
        </div>
      </div>

      {/* 主内容 */}
      <main className="max-w-6xl mx-auto px-4 py-6">
        {error && (
          <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-xl text-red-700">
            ⚠️ {error}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* 左侧：输入 */}
          <div className="space-y-6">
            <TextInput
              onAnalyze={handleAnalyze}
              onRewrite={handleRewrite}
              isLoading={isLoading}
            />
            
            {/* 数据库查重按钮 */}
            <div className="card">
              <h3 className="text-md font-semibold text-gray-800 mb-3">🗄️ 学术数据库查重</h3>
              <p className="text-sm text-gray-500 mb-4">
                接入 Semantic Scholar、arXiv、OpenAlex 等开放学术数据库，可检测论文与已发表文献的相似度。
              </p>
              <button
                onClick={() => handleDatabaseCheck(inputText)}
                disabled={isLoading || inputText.length < 100}
                className="w-full bg-gradient-to-r from-purple-500 to-indigo-500 hover:from-purple-600 hover:to-indigo-600 text-white font-medium py-2.5 px-6 rounded-lg transition-all duration-200 shadow-md hover:shadow-lg disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isLoading ? '搜索中...' : '🔍 开始数据库查重'}
              </button>
              {inputText.length > 0 && inputText.length < 100 && (
                <p className="text-xs text-amber-600 mt-2">至少需要100个字符</p>
              )}
            </div>
          </div>

          {/* 右侧：结果 */}
          <div className="space-y-6">
            {activeTab === 'check' && analyzeResult && (
              <ResultCard result={analyzeResult} />
            )}

            {activeTab === 'database' && databaseResult && (
              <DatabaseResultCard result={databaseResult} />
            )}

            {activeTab === 'rewrite' && (
              <RewritePanel
                originalText={inputText}
                onRewrite={handleRewrite}
                isLoading={isLoading}
                result={rewriteResult}
              />
            )}

            {activeTab === 'check' && !analyzeResult && !isLoading && (
              <div className="card">
                <div className="text-center py-12">
                  <div className="text-5xl mb-4">📄</div>
                  <h3 className="text-lg font-semibold text-gray-800 mb-2">
                    输入论文开始检测
                  </h3>
                  <p className="text-gray-500 max-w-md mx-auto">
                    支持直接粘贴文本或上传 Word 文件，系统将分析论文的重复率、AI 生成率，并可接入学术数据库查重。
                  </p>
                </div>
              </div>
            )}

            {activeTab === 'database' && !databaseResult && !isLoading && (
              <div className="card">
                <div className="text-center py-12">
                  <div className="text-5xl mb-4">🗄️</div>
                  <h3 className="text-lg font-semibold text-gray-800 mb-2">
                    学术数据库查重
                  </h3>
                  <p className="text-gray-500 max-w-md mx-auto">
                    接入 Semantic Scholar (2亿+论文)、arXiv (理工科预印本)、OpenAlex (2.5亿+文献) 等开放数据库。
                  </p>
                  <div className="mt-4 flex flex-wrap justify-center gap-2">
                    <span className="badge bg-blue-100 text-blue-700">Semantic Scholar</span>
                    <span className="badge bg-green-100 text-green-700">arXiv</span>
                    <span className="badge bg-purple-100 text-purple-700">OpenAlex</span>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'rewrite' && !rewriteResult && !isLoading && (
              <div className="card">
                <div className="text-center py-12">
                  <div className="text-5xl mb-4">✨</div>
                  <h3 className="text-lg font-semibold text-gray-800 mb-2">
                    智能降重改写
                  </h3>
                  <p className="text-gray-500 max-w-md mx-auto">
                    选择改写策略和强度，系统将自动对论文进行智能改写，有效降低重复率和AI检测率。
                  </p>
                </div>
              </div>
            )}

            {activeTab === 'format' && (
              <ThesisFormatter inputText={inputText} />
            )}

            {activeTab === 'format' && !inputText && (
              <div className="card">
                <div className="text-center py-12">
                  <div className="text-5xl mb-4">📑</div>
                  <h3 className="text-lg font-semibold text-gray-800 mb-2">
                    论文格式化工具
                  </h3>
                  <p className="text-gray-500 max-w-md mx-auto">
                    上传您的毕业论文，选择学校格式模板，一键生成格式完美的 Word 文档。
                    支持自动识别标题、摘要、正文、参考文献等结构。
                  </p>
                  <div className="mt-4 flex flex-wrap justify-center gap-2">
                    <span className="badge bg-purple-100 text-purple-700">通用格式</span>
                    <span className="badge bg-blue-100 text-blue-700">清华大学</span>
                    <span className="badge bg-green-100 text-green-700">北京大学</span>
                    <span className="badge bg-orange-100 text-orange-700">浙江大学</span>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* 底部说明 */}
        <div className="mt-12 text-center text-gray-400 text-sm">
          <p>⚠️ 本工具检测结果仅供参考，不构成学术建议</p>
          <p className="mt-1">
            基于文本特征分析引擎 · 接入开放学术数据库 · 本地处理保护隐私
          </p>
        </div>
      </main>
    </div>
  );
}
