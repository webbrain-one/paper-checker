'use client';

import { useState, useRef } from 'react';

type DetectionMode = 'rule' | 'llm' | 'both';
type RewriteEngine = 'v2' | 'llm';

export default function AIGCModule() {
  const [text, setText] = useState('');
  const [fileName, setFileName] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isRewriting, setIsRewriting] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [rewriteStats, setRewriteStats] = useState<any>(null);
  const [error, setError] = useState('');
  const [intensity, setIntensity] = useState<'light' | 'medium' | 'heavy'>('medium');
  const [detectionMode, setDetectionMode] = useState<DetectionMode>('rule');
  const [rewriteEngine, setRewriteEngine] = useState<RewriteEngine>('v2');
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
    setText(''); setFileName(''); setResult(null); setError(''); setRewriteStats(null);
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
      fd.append('engine', rewriteEngine);
      const res = await fetch('/api/rewrite', { method: 'POST', body: fd });
      if (!res.ok) { const d = await res.json(); throw new Error(d.error); }
      const statsHeader = res.headers.get('X-Rewrite-Stats');
      if (statsHeader) {
        const stats = JSON.parse(statsHeader);
        stats.engine = res.headers.get('X-Rewrite-Engine') || 'v2';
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
    if (score < 20) return 'text-green-600';
    if (score < 40) return 'text-yellow-600';
    if (score < 60) return 'text-orange-600';
    return 'text-red-600';
  };

  const getScoreBg = (score: number) => {
    if (score < 20) return 'from-green-50 to-emerald-50 border-green-200';
    if (score < 40) return 'from-yellow-50 to-amber-50 border-yellow-200';
    if (score < 60) return 'from-orange-50 to-red-50 border-orange-200';
    return 'from-red-50 to-pink-50 border-red-200';
  };

  const getScoreLabel = (score: number) => {
    if (score < 20) return '很可能是人类撰写';
    if (score < 40) return '可能含少量AI辅助内容';
    if (score < 60) return '有较高概率含AI内容';
    return '很可能是AI生成';
  };

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case 'critical': return 'bg-red-100 text-red-700 border-red-200';
      case 'high': return 'bg-orange-100 text-orange-700 border-orange-200';
      case 'medium': return 'bg-yellow-100 text-yellow-700 border-yellow-200';
      default: return 'bg-gray-100 text-gray-700 border-gray-200';
    }
  };

  const getSeverityLabel = (severity: string) => {
    switch (severity) {
      case 'critical': return '🔴 致命';
      case 'high': return '🟠 强信号';
      case 'medium': return '🟡 中等';
      case 'style': return '⚪ 风格';
      default: return severity;
    }
  };

  return (
    <div className="space-y-6">
      {/* 检测区域 */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-gray-800">🤖 AIGC 深度检测 v2</h2>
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
              { value: 'rule' as DetectionMode, label: '⚡ 规则检测', desc: '20+维度，秒出结果' },
              { value: 'llm' as DetectionMode, label: '🧠 深度检测', desc: 'LLM分析，更精准' },
              { value: 'both' as DetectionMode, label: '🔬 双引擎', desc: '规则+LLM' },
            ]).map(opt => (
              <button key={opt.value} onClick={() => setDetectionMode(opt.value)}
                className={`px-3 py-1.5 rounded-lg text-xs transition-all ${
                  detectionMode === opt.value
                    ? 'bg-purple-500 text-white shadow-md'
                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                }`} title={opt.desc}>
                {opt.label}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-3">
            <span className="text-xs text-gray-400">{text.length} 字符</span>
            <button onClick={handleDetect} disabled={isLoading || text.length < 50}
              className="px-6 py-2.5 bg-gradient-to-r from-purple-500 to-pink-500 text-white rounded-xl font-medium text-sm shadow-md hover:shadow-lg transition-all disabled:opacity-50">
              {isLoading ? '分析中...' : '🔍 开始AIGC检测'}
            </button>
          </div>
        </div>
        {error && <p className="text-red-500 text-sm mt-2">⚠️ {error}</p>}
      </div>

      {/* 检测结果 */}
      {result && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-semibold text-gray-800">🤖 检测结果</h2>
              <p className="text-xs text-gray-400 mt-1">
                引擎 v2 | {result.detectionMode === 'both' ? '🔬 双引擎' : result.detectionMode === 'llm' ? '🧠 深度' : '⚡ 规则'}
              </p>
            </div>
            <button onClick={handleReset} className="px-3 py-1.5 text-sm bg-gray-100 hover:bg-gray-200 rounded-lg">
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
            </p>
          </div>

          {/* 检测维度 */}
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
            <h3 className="font-semibold text-gray-700 mb-4">📊 检测维度</h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {result.breakdown && [
                { key: 'criticalPatterns', label: '致命AI痕迹', icon: '🔴', desc: '机械连接词、空洞宏大词' },
                { key: 'highSignalPatterns', label: '强AI信号', icon: '🟠', desc: '模板句式、套话' },
                { key: 'mediumSignalPatterns', label: '中等信号', icon: '🟡', desc: '学术套话、被动句' },
                { key: 'styleSignals', label: '风格信号', icon: '⚪', desc: '句长均匀、重复句首' },
              ].map(({ key, label, icon, desc }) => {
                const val = result.breakdown[key] ?? 0;
                return (
                  <div key={key} className="p-3 bg-gray-50 rounded-xl">
                    <div className="flex items-center gap-2 mb-1">
                      <span>{icon}</span>
                      <span className="text-sm font-medium text-gray-700">{label}</span>
                    </div>
                    <p className="text-2xl font-bold text-gray-800">{val}</p>
                    <p className="text-xs text-gray-400 mt-1">{desc}</p>
                  </div>
                );
              })}
            </div>
            {/* 统计指标 */}
            {result.breakdown?.entropy !== undefined && (
              <div className="grid grid-cols-3 gap-3 mt-3">
                <div className="p-3 bg-purple-50 rounded-xl text-center">
                  <p className="text-xs text-gray-500">字符熵</p>
                  <p className="text-lg font-bold text-purple-700">{result.breakdown.entropy?.toFixed(2)}</p>
                  <p className="text-xs text-gray-400">{'< 5.5 可疑'}</p>
                </div>
                <div className="p-3 bg-purple-50 rounded-xl text-center">
                  <p className="text-xs text-gray-500">突发性</p>
                  <p className="text-lg font-bold text-purple-700">{result.breakdown.burstiness}%</p>
                  <p className="text-xs text-gray-400">{'< 30 人类'}</p>
                </div>
                <div className="p-3 bg-purple-50 rounded-xl text-center">
                  <p className="text-xs text-gray-500">段落均匀度</p>
                  <p className="text-lg font-bold text-purple-700">{result.breakdown.uniformity}%</p>
                  <p className="text-xs text-gray-400">{'< 80 正常'}</p>
                </div>
              </div>
            )}
          </div>

          {/* LLM 维度（如果有） */}
          {result.breakdown?.styleConsistency !== undefined && (
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
              <h3 className="font-semibold text-gray-700 mb-4">🧠 LLM 深度维度</h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[
                  { key: 'styleConsistency', label: '风格一致性', icon: '✍️' },
                  { key: 'logicCoherence', label: '逻辑连贯', icon: '🧩' },
                  { key: 'personalVoice', label: '个人化', icon: '🗣️' },
                  { key: 'patternDensity', label: '模式化', icon: '📋' },
                ].map(({ key, label, icon }) => {
                  const val = result.breakdown[key] ?? 50;
                  return (
                    <div key={key} className="p-3 bg-purple-50 rounded-xl text-center">
                      <span className="text-lg">{icon}</span>
                      <p className="text-sm font-medium text-gray-700 mt-1">{label}</p>
                      <p className={`text-xl font-bold ${getScoreColor(val)}`}>{val}%</p>
                    </div>
                  );
                })}
              </div>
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

          {/* 检出问题列表 */}
          {result.issues?.length > 0 && (
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
              <h3 className="font-semibold text-gray-700 mb-3">⚠️ 检出问题 ({result.issues.length} 项)</h3>
              <div className="space-y-2 max-h-64 overflow-y-auto">
                {result.issues.slice(0, 20).map((issue: any, i: number) => (
                  <div key={i} className={`p-2 rounded-lg border text-sm ${getSeverityColor(issue.severity)}`}>
                    <span className="font-medium">{getSeverityLabel(issue.severity)}</span>
                    {' | '}
                    <span>{issue.text}</span>
                    {issue.count && issue.count > 1 && <span className="ml-1 opacity-70">×{issue.count}</span>}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 可疑句子 */}
          {result.suspiciousSentences?.length > 0 && (
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
              <h3 className="font-semibold text-gray-700 mb-3">🔍 疑似AI段落</h3>
              <div className="space-y-3">
                {result.suspiciousSentences.slice(0, 8).map((s: any, i: number) => (
                  <div key={i} className={`p-3 rounded-lg border ${s.source === 'llm' ? 'bg-purple-50 border-purple-100' : 'bg-orange-50 border-orange-100'}`}>
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs text-gray-500">
                        {s.source === 'llm' ? '🧠 深度分析' : '⚡ 规则检测'}
                        {s.paragraphIndex > 0 && ` | 第${s.paragraphIndex + 1}段`}
                      </span>
                      <span className="text-sm font-medium text-orange-700">AI概率 {s.score}%</span>
                    </div>
                    <p className="text-sm text-gray-700">{s.text}</p>
                    <div className="flex flex-wrap gap-1 mt-2">
                      {s.reasons?.map((r: string, j: number) => (
                        <span key={j} className="text-xs bg-orange-100 text-orange-600 px-2 py-0.5 rounded-full">{r}</span>
                      ))}
                    </div>
                    {s.suggestion && (
                      <p className="text-xs text-purple-600 mt-2">💡 {s.suggestion}</p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 降AI率 */}
          <div className="bg-gradient-to-r from-purple-50 to-pink-50 rounded-2xl border border-purple-100 p-6">
            <h3 className="font-semibold text-gray-800 mb-2">✨ 降低 AI 率</h3>
            <p className="text-sm text-gray-600 mb-4">
              V2 引擎：低频词替换 + 句长随机化 + 套话删除 + 噪声注入，100% 保留原格式。
            </p>

            <div className="flex items-center gap-4 mb-4 flex-wrap">
              <span className="text-sm text-gray-600">改写强度：</span>
              {(['light', 'medium', 'heavy'] as const).map(v => (
                <button key={v} onClick={() => setIntensity(v)}
                  className={`px-4 py-1.5 rounded-lg text-sm transition-all ${
                    intensity === v ? 'bg-purple-500 text-white shadow-md' : 'bg-white text-gray-600 hover:bg-purple-50 border border-gray-200'
                  }`}>
                  {v === 'light' ? '轻度' : v === 'medium' ? '中度' : '重度'}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-4 mb-4 flex-wrap">
              <span className="text-sm text-gray-600">改写引擎：</span>
              <button onClick={() => setRewriteEngine('v2')}
                className={`px-4 py-1.5 rounded-lg text-sm transition-all ${
                  rewriteEngine === 'v2' ? 'bg-blue-500 text-white shadow-md' : 'bg-white text-gray-600 hover:bg-blue-50 border border-gray-200'
                }`}>
                ⚡ V2 增强（推荐）
              </button>
              <button onClick={() => setRewriteEngine('llm')}
                className={`px-4 py-1.5 rounded-lg text-sm transition-all ${
                  rewriteEngine === 'llm' ? 'bg-purple-500 text-white shadow-md' : 'bg-white text-gray-600 hover:bg-purple-50 border border-gray-200'
                }`}>
                🧠 LLM 深度改写
              </button>
            </div>

            <button onClick={() => rewriteFileRef.current?.click()} disabled={isRewriting}
              className="w-full py-3 bg-gradient-to-r from-purple-500 to-pink-500 text-white rounded-xl font-medium shadow-md hover:shadow-lg transition-all disabled:opacity-50">
              {isRewriting ? '处理中，请稍候...' : '📎 上传 DOCX 并降AI率'}
            </button>
            <input ref={rewriteFileRef} type="file" accept=".docx" onChange={handleRewriteDocx} className="hidden" />
            <p className="text-xs text-gray-400 mt-2 text-center">
              {rewriteEngine === 'v2'
                ? '⚡ 四步改写：删除AI套话 → 低频词替换 → 句长随机化 → 噪声注入'
                : '🧠 大模型语义级改写：理解原文意思，重新组织表达'}
            </p>
          </div>

          {/* 改写统计 */}
          {rewriteStats && (
            <div className="bg-green-50 rounded-2xl border border-green-100 p-6">
              <h3 className="font-semibold text-green-700 mb-3">
                ✅ 改写完成 ({rewriteStats.engine === 'llm' ? '🧠 LLM' : '⚡ V2 增强'})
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
          <h3 className="text-lg font-semibold text-gray-800 mb-2">AIGC 深度检测 v2</h3>
          <p className="text-gray-500 max-w-md mx-auto text-sm">
            20+维度规则检测 + 统计分析 + LLM深度分析，精准识别AI生成内容。改写后可显著降低AI检测率。
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            <span className="px-3 py-1 bg-purple-50 text-purple-600 rounded-full text-xs">📊 20+维度检测</span>
            <span className="px-3 py-1 bg-pink-50 text-pink-600 rounded-full text-xs">✨ 四步智能改写</span>
            <span className="px-3 py-1 bg-blue-50 text-blue-600 rounded-full text-xs">📄 100% 格式保留</span>
          </div>
        </div>
      )}
    </div>
  );
}
