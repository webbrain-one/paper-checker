'use client';

import { useState } from 'react';
import { RewriteStrategy } from '@/lib/rewriter';

interface RewritePanelProps {
  originalText: string;
  onRewrite: (text: string, options: RewriteOptions) => void;
  isLoading: boolean;
  result?: RewriteResult | null;
}

interface RewriteOptions {
  intensity: 'light' | 'medium' | 'heavy';
  strategies: RewriteStrategy[];
  preserveKeyTerms: boolean;
}

interface RewriteResult {
  original: string;
  rewritten: string;
  changes: Array<{
    type: string;
    description: string;
    before: string;
    after: string;
  }>;
  estimatedPlagiarismReduction: number;
  estimatedAIReduction: number;
}

export default function RewritePanel({ originalText, onRewrite, isLoading, result }: RewritePanelProps) {
  const [intensity, setIntensity] = useState<'light' | 'medium' | 'heavy'>('medium');
  const [selectedStrategies, setSelectedStrategies] = useState<RewriteStrategy[]>([
    'synonym',
    'restructure',
    'split',
    'voice',
  ]);
  const [copied, setCopied] = useState(false);

  const strategies: { value: RewriteStrategy; label: string; desc: string; icon: string }[] = [
    { value: 'synonym', label: '同义替换', desc: '替换为同义词/近义词', icon: '🔄' },
    { value: 'restructure', label: '句式重组', desc: '改变句子结构', icon: '🏗️' },
    { value: 'split', label: '长句拆分', desc: '将长句拆为短句', icon: '✂️' },
    { value: 'merge', label: '短句合并', desc: '将短句合成长句', icon: '🔗' },
    { value: 'voice', label: '主被动转换', desc: '主动↔被动语态', icon: '🔀' },
    { value: 'elaborate', label: '扩展论述', desc: '添加修饰与阐述', icon: '📝' },
    { value: 'simplify', label: '精简表达', desc: '简化冗余内容', icon: '🪄' },
  ];

  const toggleStrategy = (strategy: RewriteStrategy) => {
    setSelectedStrategies(prev =>
      prev.includes(strategy)
        ? prev.filter(s => s !== strategy)
        : [...prev, strategy]
    );
  };

  const handleRewrite = () => {
    onRewrite(originalText, {
      intensity,
      strategies: selectedStrategies,
      preserveKeyTerms: true,
    });
  };

  const handleCopy = async () => {
    if (result?.rewritten) {
      await navigator.clipboard.writeText(result.rewritten);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleDownload = () => {
    if (result?.rewritten) {
      const blob = new Blob([result.rewritten], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = '改写结果.txt';
      a.click();
      URL.revokeObjectURL(url);
    }
  };

  return (
    <div className="card">
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-lg font-semibold text-gray-800">✨ 智能降重</h2>
        {result && (
          <div className="flex gap-2">
            <span className="badge badge-low">
              预计降重复率 -{result.estimatedPlagiarismReduction}%
            </span>
            <span className="badge badge-low">
              预计降AI率 -{result.estimatedAIReduction}%
            </span>
          </div>
        )}
      </div>

      {/* 强度选择 */}
      <div className="mb-6">
        <label className="block text-sm font-medium text-gray-700 mb-3">
          改写强度
        </label>
        <div className="flex gap-2">
          {[
            { value: 'light', label: '轻度', desc: '保留原文风格', emoji: '🍃' },
            { value: 'medium', label: '中度', desc: '平衡效果与可读性', emoji: '⚖️' },
            { value: 'heavy', label: '深度', desc: '最大化降重效果', emoji: '🔥' },
          ].map(({ value, label, desc, emoji }) => (
            <button
              key={value}
              onClick={() => setIntensity(value as any)}
              className={`flex-1 p-3 rounded-xl border-2 transition-all ${
                intensity === value
                  ? 'border-blue-500 bg-blue-50'
                  : 'border-gray-200 hover:border-gray-300'
              }`}
            >
              <div className="text-xl mb-1">{emoji}</div>
              <div className="font-medium text-gray-800">{label}</div>
              <div className="text-xs text-gray-500">{desc}</div>
זה
            </button>
          ))}
        </div>
      </div>

      {/* 策略选择 */}
      <div className="mb-6">
        <label className="block text-sm font-medium text-gray-700 mb-3">
          改写策略 (可多选)
        </label>
        <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
          {strategies.map(({ value, label, desc, icon }) => (
            <button
              key={value}
              onClick={() => toggleStrategy(value)}
              className={`p-3 rounded-xl border-2 text-left transition-all ${
                selectedStrategies.includes(value)
                  ? 'border-blue-500 bg-blue-50'
                  : 'border-gray-200 hover:border-gray-300'
              }`}
            >
              <div className="flex items-center gap-2">
                <span className="text-lg">{icon}</span>
                <span className="font-medium text-gray-800 text-sm">{label}</span>
              </div>
              <div className="text-xs text-gray-500 mt-1">{desc}</div>
            </button>
          ))}
        </div>
      </div>

      {/* 开始改写按钮 */}
      <button
        onClick={handleRewrite}
        disabled={isLoading || !originalText || selectedStrategies.length === 0}
        className="w-full btn-primary flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed mb-6"
      >
        {isLoading ? (
          <>
            <svg className="animate-spin h-4 w-4" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
            </svg>
            改写中...
          </>
        ) : (
          <>
            🚀 开始降重改写
          </>
        )}
      </button>

      {/* 结果展示 */}
      {result && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-semibold text-gray-800">改写结果</h3>
            <div className="flex gap-2">
              <button
                onClick={handleCopy}
                className="btn-secondary text-sm py-1.5 px-3"
              >
                {copied ? '✅ 已复制' : '📋 复制'}
              </button>
              <button
                onClick={handleDownload}
                className="btn-secondary text-sm py-1.5 px-3"
              >
                💾 下载
              </button>
            </div>
          </div>

          {/* 对比视图 */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <div className="text-sm font-medium text-gray-500 mb-2">原文</div>
              <div className="p-4 bg-red-50 rounded-xl border border-red-100 text-sm text-gray-700 max-h-80 overflow-y-auto whitespace-pre-wrap">
                {result.original}
              </div>
            </div>
            <div>
              <div className="text-sm font-medium text-gray-500 mb-2">改写后</div>
              <div className="p-4 bg-green-50 rounded-xl border border-green-100 text-sm text-gray-700 max-h-80 overflow-y-auto whitespace-pre-wrap">
                {result.rewritten}
              </div>
            </div>
          </div>

          {/* 修改详情 */}
          {result.changes.length > 0 && (
            <div>
              <h4 className="font-medium text-gray-700 mb-2">
                修改详情 ({result.changes.length} 处)
              </h4>
              <div className="space-y-2 max-h-60 overflow-y-auto">
                {result.changes.slice(0, 20).map((change, i) => (
                  <div key={i} className="p-3 bg-gray-50 rounded-lg text-sm">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="badge text-xs bg-blue-100 text-blue-700">
                        {change.description}
                      </span>
                    </div>
                    <div className="flex flex-col gap-1">
                      <div className="text-red-600 line-through">
                        {change.before.substring(0, 50)}...
                      </div>
                      <div className="text-green-600">
                        {change.after.substring(0, 50)}...
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
