'use client';

import { useState, useRef } from 'react';

type DetectionMode = 'rule' | 'llm' | 'both';
type RewriteEngine = 'rule' | 'llm';

export default function AIGCModule() {
  const [text, setText] = useState('');
  const [fileName, setFileName] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isRewriting, setIsRewriting] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [rewriteStats, setRewriteStats] = useState<any>(null);
  const [rewriteEngine, setRewriteEngine] = useState<RewriteEngine>('llm');
  const [error, setError] = useState('');
  const [intensity, setIntensity] = useState<'light' | 'medium' | 'heavy'>('medium');
  const [detectionMode, setDetectionMode] = useState<DetectionMode>('both');
  const fileRef = useRef<HTMLInputElement>(null);
  const rewriteFileRef = useRef<HTMLInputElement>(null);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    const mammoth = await import('mammoth');
    const res = await mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() });
    setText(res.value);
    setResult(null);
    setRewriteStats(null);
  };

  const handleDetect = async () => {
    if (text.length < 50) { setError('至少需要50个字符'); return; }
    setIsLoading(true); setError(''); setResult(null);
    try {
      const res = await fetch('/api/aigc', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, mode: detectionMode }),
      });
      if (!res.ok) { const d = await res.json(); throw new Error(d.error); }
      setResult(await res.json());
    } catch (e: any) { setError(e.message); }
    finally { setIsLoading(false); if (fileRef.current) fileRef.current.value = ''; }
  };

  const handleReset = () => {
    setText('');
    setFileName('');
    setResult(null);
    setError('');
    setRewriteStats(null);
    if (fileRef.current) fileRef.current.value = '';
    if (rewriteFileRef.current) rewriteFileRef.current.value = '';
  };

  const handleRewriteDocx = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsRewriting(true); setError(''); setRewriteStats(null);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('intensity', intensity);
      fd.append('strategies', 'synonym,restructure,voice');
      fd.append('engine', rewriteEngine);
      const res = await fetch('/api/rewrite', { method: 'POST', body: fd });
      if (!res.ok) { const d = await res.json(); throw new Error(d.error); }
      const statsHeader = res.headers.get('X-Rewrite-Stats');
      if (statsHeader) {
        const stats = JSON.parse(statsHeader);
        stats.engine = res.headers.get('X-Rewrite-Engine') || 'rule';
        setRewriteStats(stats);
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = file.name.replace('.docx', '') + '_降AI率.docx';
      a.click();
      URL.revokeObjectURL(url);
    } catch (e: any) { setError(e.message); }
    finally { setIsRewriting(false); if (rewriteFileRef.current) rewriteFileRef.current.value = ''; }
  };

  const getScoreColor = (score: number) => {
    if (score < 25) return 'text-green-600';
    if (score < 50) return 'text-yellow-600';
    if (score < 75) return 'text-orange-600';
    return 'text-red-600';
  };

  const getScoreBg = (score: number) => {
    if (score < 25) return 'from-green-50 to-emerald-50 border-green-200';
    if (score < 50) return 'from-yellow-50 to-amber-50 border-yellow-200';
    if (score < 75) return 'from-orange-50 to-red-50 border-orange-200';
    return 'from-red-50 to-pink-50 border-red-200';
  };

  const getScoreLabel = (score: number) => {
    if (score < 25) return '很可能是人类撰写';
    if (score < 50) return '可能含少量AI内容';
    if (score < 75) return '较高概率含AI内容';
    return '很可能是AI生成';
  };

  return (
    <div className="space-y-6">
      {/* 检测区域 */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-gray-800">🤖 AIGC 深度检测</h2>
          <button onClick={() => fileRef.current?.click()}
            className="px-3 py-1.5 text-sm bg-gray-100 hover:bg-gray-200 rounded-lg transition-colors">
            📎 上传 .docx
          </button>
          <input ref={fileRef} type="file" accept=".docx" onChange={handleFile} className="hidden" />
        </div>
        {fileName && <p className="text-xs text-gray-500 mb-2">📄 {fileName}</p>}
        <textarea
          value={text} onChange={e => { setText(e.target.value); setResult(null); }}
          placeholder="粘贴论文文本或上传 .docx 文件进行 AIGC 深度检测..."
          className="w-full h-48 p-4 border border-gray-200 rounded-xl resize-none focus:ring-2 focus:ring-purple-500 focus:border-transparent text-sm"
        />
        <div className="flex items-center justify-between mt-3 flex-wrap gap-3">
          <div className="flex items-center gap-2">
            <span className="text-xs text-gray-500">检测模式：</span>
            {([
              { value: 'rule' as DetectionMode, label: '⚡ 快速检测', desc: '规则分析，秒出结果' },
              { value: 'llm' as DetectionMode, label: '🧠 深度检测', desc: 'LLM 分析，更精准' },
              { value: 'both' as DetectionMode, label: '🔬 双引擎', desc: '规则+LLM，最佳效果' },
            ]).map(opt => (
              <button key={opt.value} onClick={() => setDetectionMode(opt.value)}
                className={`px-3 py-1.5 rounded-lg text-xs transition-all ${
                  detectionMode === opt.value
                    ? 'bg-purple-500 text-white shadow-md'
                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                }`}
                title={opt.desc}>
                {opt.label}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-3">
            <span className="text-xs text-gray-400">{text.length} 字符</span>
            <button onClick={handleDetect} disabled={isLoading || text.length < 50}
              className="px-6 py-2.5 bg-gradient-to-r from-purple-500 to-pink-500 text-white rounded-xl font-medium text-sm shadow-md hover:shadow-lg transition-all disabled:opacity-50">
              {isLoading
                ? (detectionMode === 'llm' || detectionMode === 'both' ? '🧠 深度分析中...' : '分析中...')
                : '🔍 开始AIGC检测'}
            </button>
          </div>
        </div>
        {error && <p className="text-red-500 text-sm mt-2">⚠️ {error}</p>}
      </div>

      {/* 检测结果 */}
      {result && (
        <div className="space-y-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-lg font-semibold text-gray-800">🤖 AIGC 检测结果</h2>
              <p className="text-xs text-gray-400 mt-1">
                检测模式: {result.detectionMode === 'both' ? '🔬 双引擎' : result.detectionMode === 'llm' ? '🧠 深度检测' : '⚡ 快速检测'}
              </p>
            </div>
            <button onClick={handleReset} className="px-3 py-1.5 text-sm bg-gray-100 hover:bg-gray-200 rounded-lg transition-colors">
              🔄 重新检测
            </button>
          </div>
          {/* 总分 */}
          <div className={`bg-gradient-to-br ${getScoreBg(result.overallScore)} border rounded-2xl p-8 text-center`}>
            <p className="text-sm text-gray-500 mb-2">AI 生成概率</p>
            <p className={`text-6xl font-bold ${getScoreColor(result.overallScore)}`}>{result.overallScore}%</p>
            <p className="text-sm text-gray-600 mt-2">{getScoreLabel(result.overallScore)}</p>
            <p className="text-xs text-gray-400 mt-1">
              置信度：{result.confidence === 'high' ? '高' : result.confidence === 'medium' ? '中' : '低'}
              {result.detectionMode === 'both' && ' | 规则+LLM 双重验证'}
            </p>
          </div>

          {/* 6维度分析（规则） */}
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
            <h3 className="font-semibold text-gray-700 mb-4">📊 规则分析维度</h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
              {[
                { key: 'perplexity', label: '困惑度', icon: '🎲', desc: '用词可预测性' },
                { key: 'burstiness', label: '突发性', icon: '⚡', desc: '句长变化幅度' },
                { key: 'vocabulary', label: '词汇多样性', icon: '📖', desc: '用词丰富程度' },
                { key: 'syntactic', label: '句式分析', icon: '📝', desc: '模板化句式' },
                { key: 'patterns', label: 'AI痕迹', icon: '🔍', desc: '常见AI模式' },
                { key: 'coherence', label: '连贯性', icon: '🔗', desc: '语义连贯度' },
              ].filter(({ key }) => result.breakdown?.[key] !== undefined).map(({ key, label, icon, desc }) => (
                <div key={key} className="p-3 bg-gray-50 rounded-xl">
                  <div className="flex items-center gap-2 mb-2">
                    <span>{icon}</span>
                    <span className="text-sm font-medium text-gray-700">{label}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="flex-1 h-2 bg-gray-200 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${
                          result.breakdown[key] > 60 ? 'bg-red-400' :
                          result.breakdown[key] > 40 ? 'bg-yellow-400' : 'bg-green-400'
                        }`}
                        style={{ width: `${result.breakdown[key]}%` }}
                      />
                    </div>
                    <span className={`text-sm font-medium ${getScoreColor(result.breakdown[key])}`}>
                      {result.breakdown[key]}%
                    </span>
                  </div>
                  <p className="text-xs text-gray-400 mt-1">{desc}</p>
                </div>
              ))}
            </div>
          </div>

          {/* LLM 深度分析维度（如果有） */}
          {result.breakdown?.styleConsistency !== undefined && (
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
              <h3 className="font-semibold text-gray-700 mb-4">🧠 深度分析维度</h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                {[
                  { key: 'styleConsistency', label: '风格一致性', icon: '✍️', desc: '段落间风格是否统一（低=可能拼凑）' },
                  { key: 'logicCoherence', label: '逻辑连贯', icon: '🧩', desc: '论证逻辑是否自然' },
                  { key: 'personalVoice', label: '个人化', icon: '🗣️', desc: '是否有作者个人表达（低=像AI）' },
                  { key: 'patternDensity', label: '模式化密度', icon: '📋', desc: '套路化语言的使用程度' },
                ].map(({ key, label, icon, desc }) => (
                  <div key={key} className="p-3 bg-purple-50 rounded-xl">
                    <div className="flex items-center gap-2 mb-2">
                      <span>{icon}</span>
                      <span className="text-sm font-medium text-gray-700">{label}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="flex-1 h-2 bg-purple-200 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${
                            result.breakdown[key] > 60 ? 'bg-red-400' :
                            result.breakdown[key] > 40 ? 'bg-yellow-400' : 'bg-green-400'
                          }`}
                          style={{ width: `${result.breakdown[key]}%` }}
                        />
                      </div>
                      <span className={`text-sm font-medium ${getScoreColor(result.breakdown[key])}`}>
                        {result.breakdown[key]}%
                      </span>
                    </div>
                    <p className="text-xs text-gray-400 mt-1">{desc}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* LLM 分析详情 */}
          {result.llmDetails && (
            <div className="bg-purple-50 rounded-2xl border border-purple-100 p-6">
              <h3 className="font-semibold text-purple-700 mb-3">🧠 深度分析详情</h3>
              <div className="text-sm text-gray-700 whitespace-pre-line">{result.llmDetails}</div>
            </div>
          )}

          {/* AI / 人类信号 */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {result.aiSignals?.length > 0 && (
              <div className="bg-red-50 rounded-xl border border-red-100 p-4">
                <h4 className="font-medium text-red-700 mb-2">🔴 AI 信号</h4>
                <ul className="space-y-1">
                  {result.aiSignals.map((s: string, i: number) => (
                    <li key={i} className="text-sm text-red-600">• {s}</li>
                  ))}
                </ul>
              </div>
            )}
            {result.humanSignals?.length > 0 && (
              <div className="bg-green-50 rounded-xl border border-green-100 p-4">
                <h4 className="font-medium text-green-700 mb-2">🟢 人类信号</h4>
                <ul className="space-y-1">
                  {result.humanSignals.map((s: string, i: number) => (
                    <li key={i} className="text-sm text-green-600">• {s}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {/* 可疑句子 */}
          {result.suspiciousSentences?.length > 0 && (
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
              <h3 className="font-semibold text-gray-700 mb-3">
                ⚠️ 疑似AI段落
                <span className="text-xs text-gray-400 font-normal ml-2">
                  (包含 {result.suspiciousSentences.filter((s: any) => s.source === 'llm').length} 条深度分析)
                </span>
              </h3>
              <div className="space-y-3">
                {result.suspiciousSentences.slice(0, 10).map((s: any, i: number) => (
                  <div key={i} className={`p-3 rounded-lg border ${
                    s.source === 'llm' ? 'bg-purple-50 border-purple-100' : 'bg-orange-50 border-orange-100'
                  }`}>
                    <div className="flex items-center justify-between mb-1">
                      <span className={`text-xs ${s.source === 'llm' ? 'text-purple-600' : 'text-orange-600'}`}>
                        {s.source === 'llm' ? '🧠 深度分析' : '⚡ 规则检测'}
                        {s.paragraphIndex > 0 && ` | 第 ${s.paragraphIndex + 1} 段`}
                      </span>
                      <span className={`text-sm font-medium ${s.source === 'llm' ? 'text-purple-700' : 'text-orange-700'}`}>
                        AI概率 {s.score}%
                      </span>
                    </div>
                    <p className="text-sm text-gray-700">{s.text}</p>
                    <div className="flex flex-wrap gap-1 mt-2">
                      {s.reasons?.map((r: string, j: number) => (
                        <span key={j} className={`text-xs px-2 py-0.5 rounded-full ${
                          s.source === 'llm' ? 'bg-purple-100 text-purple-600' : 'bg-orange-100 text-orange-600'
                        }`}>{r}</span>
                      ))}
                    </div>
                    {s.suggestion && (
                      <p className="text-xs text-purple-600 mt-2">💡 改写建议: {s.suggestion}</p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 降AI率按钮 */}
          <div className="bg-gradient-to-r from-purple-50 to-pink-50 rounded-2xl border border-purple-100 p-6">
            <h3 className="font-semibold text-gray-800 mb-2">✨ 降低 AI 率</h3>
            <p className="text-sm text-gray-600 mb-4">上传 DOCX 文件，系统将在完全保留原始格式的前提下，通过智能改写降低 AI 率。</p>

            <div className="flex items-center gap-4 mb-4 flex-wrap">
              <span className="text-sm text-gray-600">改写强度：</span>
              {(['light', 'medium', 'heavy'] as const).map(v => (
                <button key={v} onClick={() => setIntensity(v)}
                  className={`px-4 py-1.5 rounded-lg text-sm transition-all ${
                    intensity === v
                      ? 'bg-purple-500 text-white shadow-md'
                      : 'bg-white text-gray-600 hover:bg-purple-50 border border-gray-200'
                  }`}>
                  {v === 'light' ? '轻度' : v === 'medium' ? '中度' : '重度'}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-4 mb-4 flex-wrap">
              <span className="text-sm text-gray-600">改写引擎：</span>
              <button onClick={() => setRewriteEngine('rule')}
                className={`px-4 py-1.5 rounded-lg text-sm transition-all ${
                  rewriteEngine === 'rule'
                    ? 'bg-blue-500 text-white shadow-md'
                    : 'bg-white text-gray-600 hover:bg-blue-50 border border-gray-200'
                }`}>
                ⚡ 规则改写（快速）
              </button>
              <button onClick={() => setRewriteEngine('llm')}
                className={`px-4 py-1.5 rounded-lg text-sm transition-all ${
                  rewriteEngine === 'llm'
                    ? 'bg-purple-500 text-white shadow-md'
                    : 'bg-white text-gray-600 hover:bg-purple-50 border border-gray-200'
                }`}>
                🧠 AI 深度改写（推荐）
              </button>
            </div>

            <button onClick={() => rewriteFileRef.current?.click()} disabled={isRewriting}
              className="w-full py-3 bg-gradient-to-r from-purple-500 to-pink-500 text-white rounded-xl font-medium shadow-md hover:shadow-lg transition-all disabled:opacity-50">
              {isRewriting
                ? (rewriteEngine === 'llm' ? '🧠 AI 深度改写中，请稍候...' : '⚡ 处理中，请稍候...')
                : `📎 上传 DOCX 并降AI率（${rewriteEngine === 'llm' ? 'AI 深度改写' : '规则改写'}）`}
            </button>
            <input ref={rewriteFileRef} type="file" accept=".docx" onChange={handleRewriteDocx} className="hidden" />
            <p className="text-xs text-gray-400 mt-2 text-center">
              {rewriteEngine === 'llm'
                ? '🧠 大模型语义级改写：理解原文意思，重新组织表达，增加"人味"'
                : '⚡ 同义替换 + 句式调整 + 主被动转换，100% 保留原格式'}
            </p>
          </div>

          {/* 改写统计 */}
          {rewriteStats && (
            <div className="bg-green-50 rounded-2xl border border-green-100 p-6">
              <h3 className="font-semibold text-green-700 mb-3">
                ✅ 改写完成
                <span className="text-xs text-green-600 font-normal ml-2">
                  ({rewriteStats.engine === 'llm' ? '🧠 AI 深度改写' : '⚡ 规则改写'})
                </span>
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div className="text-center">
                  <p className="text-2xl font-bold text-green-600">{rewriteStats.totalParagraphs}</p>
                  <p className="text-xs text-gray-500">总段落数</p>
                </div>
                <div className="text-center">
                  <p className="text-2xl font-bold text-green-600">{rewriteStats.rewrittenParagraphs}</p>
                  <p className="text-xs text-gray-500">改写段落</p>
                </div>
                <div className="text-center">
                  <p className="text-2xl font-bold text-green-600">{rewriteStats.originalChars}</p>
                  <p className="text-xs text-gray-500">原始字符</p>
                </div>
                <div className="text-center">
                  <p className="text-2xl font-bold text-green-600">
                    {rewriteStats.originalChars > 0
                      ? Math.round(Math.abs(rewriteStats.rewrittenChars - rewriteStats.originalChars) / rewriteStats.originalChars * 100)
                      : 0}%
                  </p>
                  <p className="text-xs text-gray-500">改动比例</p>
                </div>
              </div>

              {rewriteStats.llmCalls !== undefined && (
                <p className="text-xs text-gray-400 mt-3 text-center">
                  🧠 本次使用了 {rewriteStats.llmCalls} 次 AI 深度改写
                </p>
              )}

              {/* 改写对比 */}
              {rewriteStats.changes?.length > 0 && (
                <div className="mt-4">
                  <h4 className="text-sm font-medium text-gray-700 mb-2">📋 部分改写对比</h4>
                  <div className="space-y-2 max-h-64 overflow-y-auto">
                    {rewriteStats.changes.slice(0, 10).map((c: any, i: number) => (
                      <div key={i} className="text-xs bg-white rounded-lg p-3 border border-green-100">
                        <div className="flex gap-2">
                          <div className="flex-1">
                            <p className="text-red-500 font-medium mb-1">原文：</p>
                            <p className="text-gray-600">{c.before}</p>
                          </div>
                          <div className="w-px bg-gray-200" />
                          <div className="flex-1">
                            <p className="text-green-500 font-medium mb-1">改写后：</p>
                            <p className="text-gray-600">{c.after}</p>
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
      )}

      {/* 初始状态 */}
      {!result && !isLoading && (
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-12 text-center">
          <div className="text-5xl mb-4">🤖</div>
          <h3 className="text-lg font-semibold text-gray-800 mb-2">AIGC 深度检测与降重</h3>
          <p className="text-gray-500 max-w-md mx-auto text-sm">
            规则引擎 + 大模型双引擎检测，从表面统计到深层语义全面分析 AI 生成特征。
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            <span className="px-3 py-1 bg-purple-50 text-purple-600 rounded-full text-xs">🧠 LLM 深度分析</span>
            <span className="px-3 py-1 bg-blue-50 text-blue-600 rounded-full text-xs">📊 6维度规则检测</span>
            <span className="px-3 py-1 bg-pink-50 text-pink-600 rounded-full text-xs">✨ AI 语义改写</span>
            <span className="px-3 py-1 bg-green-50 text-green-600 rounded-full text-xs">📄 100% 格式保留</span>
          </div>
        </div>
      )}
    </div>
  );
}
