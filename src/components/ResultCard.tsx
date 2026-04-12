'use client';

import { AnalyzeResult } from '@/lib/analyzer';

interface ResultCardProps {
  result: AnalyzeResult;
}

export default function ResultCard({ result }: ResultCardProps) {
  const { plagiarism, aiDetection, summary, totalChars } = result;

  const getRiskColor = (level: string) => {
    switch (level) {
      case 'high': return 'text-red-600 bg-red-50 border-red-200';
      case 'medium': return 'text-yellow-600 bg-yellow-50 border-yellow-200';
      default: return 'text-green-600 bg-green-50 border-green-200';
    }
  };

  const getRiskEmoji = (level: string) => {
    switch (level) {
      case 'high': return '🔴';
      case 'medium': return '🟡';
      default: return '🟢';
    }
  };

  const getRiskText = (level: string) => {
    switch (level) {
      case 'high': return '高风险';
      case 'medium': return '中等风险';
      default: return '低风险';
    }
  };

  const getBarColor = (rate: number) => {
    if (rate > 50) return 'bg-red-500';
    if (rate > 30) return 'bg-yellow-500';
    return 'bg-green-500';
  };

  return (
    <div className="space-y-6">
      {/* 总体风险 */}
      <div className={`card border-l-4 ${getRiskColor(summary.riskLevel)}`}>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-gray-800">📊 检测结果</h2>
          <span className={`badge ${summary.riskLevel === 'high' ? 'badge-high' : summary.riskLevel === 'medium' ? 'badge-medium' : 'badge-low'}`}>
            {getRiskEmoji(summary.riskLevel)} {getRiskText(summary.riskLevel)}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* 重复率 */}
          <div className="space-y-3">
            <div className="flex justify-between items-center">
              <span className="text-gray-600 font-medium">重复率</span>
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
              <span className="text-gray-600 font-medium">AI 生成率</span>
              <span className={`text-2xl font-bold ${aiDetection.overallRate > 50 ? 'text-red-600' : aiDetection.overallRate > 30 ? 'text-yellow-600' : 'text-green-600'}`}>
                {aiDetection.overallRate}%
              </span>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-3">
              <div
                className={`h-3 rounded-full transition-all duration-1000 ${getBarColor(aiDetection.overallRate)}`}
                style={{ width: `${Math.min(100, aiDetection.overallRate)}%` }}
              ></div>
            </div>
            <div className="flex justify-between text-sm text-gray-500">
              <span>疑似AI句子 {aiDetection.sentences.length} 个</span>
              <span>基于多维度分析</span>
            </div>
          </div>
        </div>
      </div>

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
                  {segment.matchedWith && (
                    <p className="text-xs text-gray-400 mt-1">
                      匹配: {segment.matchedWith}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* AI 句子详情 */}
        {aiDetection.sentences.length > 0 && (
          <div className="card">
            <h3 className="text-md font-semibold text-gray-800 mb-3">
              🤖 疑似AI句子 ({aiDetection.sentences.length})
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
              <p className="text-gray-500">未发现明显的重复或AI生成内容问题</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
