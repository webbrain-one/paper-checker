'use client';

import { AnalyzeResult } from '@/lib/analyzer';

interface ResultCardProps {
  result: AnalyzeResult;
}

export default function ResultCard({ result }: ResultCardProps) {
  const { plagiarism, aiDetection, summary, totalChars } = result;

  // 兼容新旧格式
  const aiRate = aiDetection.overallRate;
  const aiConfidence = (aiDetection as any).confidence || 'medium';
  const breakdown = (aiDetection as any).breakdown || null;
  const humanSignals: string[] = (aiDetection as any).humanSignals || [];
  const aiSignals: string[] = (aiDetection as any).aiSignals || [];

  const getRiskColor = (level: string) => {
    switch (level) {
      case 'high': return 'border-red-500 bg-red-50';
      case 'medium': return 'border-yellow-500 bg-yellow-50';
      default: return 'border-green-500 bg-green-50';
    }
  };

  const getRiskEmoji = (level: string) => {
    switch (level) {
      case 'high': return '🔴';
      case 'medium': return '🟡';
      default: return '🟢';
    }
  };

  const getBarColor = (rate: number) => {
    if (rate > 60) return 'bg-red-500';
    if (rate > 40) return 'bg-orange-500';
    if (rate > 25) return 'bg-yellow-500';
    return 'bg-green-500';
  };

  const getConfidenceBadge = (confidence: string) => {
    switch (confidence) {
      case 'high': return <span className="badge bg-red-100 text-red-700">高置信度</span>;
      case 'low': return <span className="badge bg-gray-100 text-gray-600">低置信度</span>;
      default: return <span className="badge bg-yellow-100 text-yellow-700">中等置信度</span>;
    }
  };

  return (
    <div className="space-y-6">
      {/* 总体风险 */}
      <div className={`card border-l-4 ${getRiskColor(summary.riskLevel)}`}>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-gray-800">📊 检测结果</h2>
          <span className={`badge ${summary.riskLevel === 'high' ? 'badge-high' : summary.riskLevel === 'medium' ? 'badge-medium' : 'badge-low'}`}>
            {getRiskEmoji(summary.riskLevel)} {summary.riskLevel === 'high' ? '高风险' : summary.riskLevel === 'medium' ? '中等风险' : '低风险'}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* 重复率 */}
          <div className="space-y-3">
            <div className="flex justify-between items-center">
              <span className="text-gray-600 font-medium">📝 重复率</span>
              <span className={`text-2xl font-bold ${plagiarism.overallRate > 30 ? 'text-red-600' : plagiarism.overallRate > 15 ? 'text-yellow-600' : 'text-green-600'}`}>
                {plagiarism.overallRate}%
              </span>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-3">
              <div
                className={`h-3 rounded-full transition-all duration-1000 ${getBarColor(plagiarism.overallRate)}`}
                style={{ width: `${Math.min(100, plagiarism.overallRate)}%` }}
              ></div>
            </div>
            <div className="flex justify-between text-sm text-gray-500">
              <span>检测到 {plagiarism.segments.length} 处重复</span>
              <span>{totalChars.toLocaleString()} 字</span>
            </div>
          </div>

          {/* AI 率 */}
          <div className="space-y-3">
            <div className="flex justify-between items-center">
              <span className="text-gray-600 font-medium">🤖 AI 生成率</span>
              <div className="flex items-center gap-2">
                <span className={`text-2xl font-bold ${aiRate > 60 ? 'text-red-600' : aiRate > 40 ? 'text-orange-600' : aiRate > 25 ? 'text-yellow-600' : 'text-green-600'}`}>
                  {aiRate}%
                </span>
                {getConfidenceBadge(aiConfidence)}
              </div>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-3">
              <div
                className={`h-3 rounded-full transition-all duration-1000 ${getBarColor(aiRate)}`}
                style={{ width: `${Math.min(100, aiRate)}%` }}
              ></div>
            </div>
            <div className="flex justify-between text-sm text-gray-500">
              <span>疑似 AI 句子 {aiDetection.sentences.length} 个</span>
              <span>六维度综合分析</span>
            </div>
          </div>
        </div>
      </div>

      {/* AI 检测六维度分析 */}
      {breakdown && (
        <div className="card">
          <h3 className="text-md font-semibold text-gray-800 mb-4">🔬 AI 检测六维度分析</h3>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            {[
              { key: 'perplexity', label: '困惑度', desc: '文本可预测性', icon: '🎯' },
              { key: 'burstiness', label: '突发性', desc: '句式变化程度', icon: '⚡' },
              { key: 'vocabulary', label: '词汇分析', desc: '词汇多样性', icon: '📚' },
              { key: 'syntactic', label: '句法分析', desc: '句式结构多样性', icon: '📐' },
              { key: 'patterns', label: '模式匹配', desc: 'AI 套话检测', icon: '🔍' },
              { key: 'coherence', label: '连贯性', desc: '语义连贯程度', icon: '🔗' },
            ].map(({ key, label, desc, icon }) => {
              const score = breakdown[key] || 0;
              return (
                <div key={key} className="p-3 bg-gray-50 rounded-xl">
                  <div className="flex items-center gap-2 mb-2">
                    <span className="text-lg">{icon}</span>
                    <span className="text-sm font-medium text-gray-700">{label}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="flex-1 bg-gray-200 rounded-full h-2">
                      <div
                        className={`h-2 rounded-full ${score > 60 ? 'bg-red-500' : score > 40 ? 'bg-orange-500' : 'bg-green-500'}`}
                        style={{ width: `${score}%` }}
                      ></div>
                    </div>
                    <span className={`text-sm font-bold ${score > 60 ? 'text-red-600' : score > 40 ? 'text-orange-600' : 'text-green-600'}`}>
                      {score}
                    </span>
                  </div>
                  <p className="text-xs text-gray-400 mt-1">{desc}</p>
                </div>
              );
            })}
          </div>
          <p className="text-xs text-gray-400 mt-3">
            每项 0-100 分，分数越高越可能是 AI 生成。综合六项得分得出最终 AI 率。
          </p>
        </div>
      )}

      {/* AI 特征 vs 人类特征 */}
      {(aiSignals.length > 0 || humanSignals.length > 0) && (
        <div className="card">
          <h3 className="text-md font-semibold text-gray-800 mb-4">📊 特征分析</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {aiSignals.length > 0 && (
              <div className="p-3 bg-red-50 rounded-xl">
                <h4 className="text-sm font-medium text-red-700 mb-2">🤖 AI 特征</h4>
                <ul className="space-y-1">
                  {aiSignals.map((signal, i) => (
                    <li key={i} className="text-xs text-red-600 flex items-start gap-1">
                      <span>•</span> {signal}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {humanSignals.length > 0 && (
              <div className="p-3 bg-green-50 rounded-xl">
                <h4 className="text-sm font-medium text-green-700 mb-2">👤 人类特征</h4>
                <ul className="space-y-1">
                  {humanSignals.map((signal, i) => (
                    <li key={i} className="text-xs text-green-600 flex items-start gap-1">
                      <span>•</span> {signal}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 建议 */}
      <div className="card">
        <h3 className="text-md font-semibold text-gray-800 mb-3">💡 优化建议</h3>
        <ul className="space-y-2">
          {summary.suggestions.map((suggestion, i) => (
            <li key={i} className="flex items-start gap-2 text-gray-600">
              <span className="text-blue-500 mt-0.5">•</span>
              {suggestion}
            </li>
          ))}
        </ul>
      </div>

      {/* 详细结果 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* 重复段落详情 */}
        {plagiarism.segments.length > 0 && (
          <div className="card">
            <h3 className="text-md font-semibold text-gray-800 mb-3">
              📋 重复内容详情 ({plagiarism.segments.length})
            </h3>
            <div className="space-y-3 max-h-80 overflow-y-auto">
              {plagiarism.segments.slice(0, 10).map((segment, i) => (
                <div key={i} className="p-3 bg-gray-50 rounded-lg border border-gray-100">
                  <div className="flex justify-between items-center mb-2">
                    <span className={`badge text-xs ${
                      segment.similarity > 60 ? 'badge-high' : 
                      segment.similarity > 30 ? 'badge-medium' : 'badge-low'
                    }`}>
                      相似度 {segment.similarity}%
                    </span>
                  </div>
                  <p className="text-sm text-gray-700 line-clamp-3">{segment.text}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* AI 句子详情 */}
        {aiDetection.sentences.length > 0 && (
          <div className="card">
            <h3 className="text-md font-semibold text-gray-800 mb-3">
              🤖 疑似 AI 句子 ({aiDetection.sentences.length})
            </h3>
            <div className="space-y-3 max-h-80 overflow-y-auto">
              {aiDetection.sentences.slice(0, 10).map((sentence, i) => (
                <div key={i} className="p-3 bg-orange-50 rounded-lg border border-orange-100">
                  <div className="flex justify-between items-center mb-2">
                    <span className={`badge text-xs ${
                      sentence.aiProbability > 60 ? 'badge-high' : 
                      sentence.aiProbability > 30 ? 'badge-medium' : 'badge-low'
                    }`}>
                      AI概率 {sentence.aiProbability}%
                    </span>
                  </div>
                  <p className="text-sm text-gray-700 line-clamp-3">{sentence.text}</p>
                  {sentence.reasons.length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-2">
                      {sentence.reasons.map((reason, j) => (
                        <span key={j} className="text-xs bg-orange-100 text-orange-700 px-2 py-0.5 rounded">
                          {reason}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 无问题时显示 */}
        {plagiarism.segments.length === 0 && aiDetection.sentences.length === 0 && (
          <div className="card lg:col-span-2">
            <div className="text-center py-8">
              <div className="text-5xl mb-4">✅</div>
              <h3 className="text-lg font-semibold text-gray-800 mb-2">检测完成</h3>
              <p className="text-gray-500">未发现明显的重复或 AI 生成内容问题</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
