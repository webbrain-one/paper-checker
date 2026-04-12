'use client';

import { useState, useRef } from 'react';

export default function PlagiarismModule() {
  const [text, setText] = useState('');
  const [fileName, setFileName] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    setError('');
    setResult(null);
    const mammoth = await import('mammoth');
    const res = await mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() });
    setText(res.value);
  };

  const handleCheck = async () => {
    if (text.length < 50) { setError('至少需要50个字符'); return; }
    setIsLoading(true); setError(''); setResult(null);
    try {
      const res = await fetch('/api/plagiarism', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text }),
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
    if (fileRef.current) fileRef.current.value = '';
  };

  const getRateColor = (rate: number) => {
    if (rate < 15) return 'text-green-600';
    if (rate < 30) return 'text-yellow-600';
    return 'text-red-600';
  };

  const getRateBg = (rate: number) => {
    if (rate < 15) return 'bg-green-50 border-green-200';
    if (rate < 30) return 'bg-yellow-50 border-yellow-200';
    return 'bg-red-50 border-red-200';
  };

  return (
    <div className="space-y-6">
      {/* 输入区 */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-gray-800">📊 论文查重</h2>
          <div className="flex items-center gap-2">
            <button onClick={() => fileRef.current?.click()}
              className="px-3 py-1.5 text-sm bg-gray-100 hover:bg-gray-200 rounded-lg transition-colors">
              📎 上传 .docx
            </button>
            <input ref={fileRef} type="file" accept=".docx" onChange={handleFile} className="hidden" />
          </div>
        </div>
        {fileName && <p className="text-xs text-gray-500 mb-2">📄 {fileName}</p>}
        <textarea
          value={text} onChange={e => setText(e.target.value)}
          placeholder="粘贴论文文本或上传 .docx 文件..."
          className="w-full h-48 p-4 border border-gray-200 rounded-xl resize-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
        />
        <div className="flex items-center justify-between mt-3">
          <span className="text-xs text-gray-400">{text.length} 字符</span>
          <button onClick={handleCheck} disabled={isLoading || text.length < 50}
            className="px-6 py-2.5 bg-gradient-to-r from-blue-500 to-indigo-500 text-white rounded-xl font-medium text-sm shadow-md hover:shadow-lg transition-all disabled:opacity-50">
            {isLoading ? '检测中...' : '🔍 开始查重'}
          </button>
        </div>
        {error && <p className="text-red-500 text-sm mt-2">⚠️ {error}</p>}
      </div>

      {/* 结果 */}
      {result && (
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-gray-800">📊 查重结果</h2>
            <button onClick={handleReset} className="px-3 py-1.5 text-sm bg-gray-100 hover:bg-gray-200 rounded-lg transition-colors">
              🔄 重新检测
            </button>
          </div>
          {/* 总体重复率 */}
          <div className={`text-center p-6 rounded-xl border mb-6 ${getRateBg(result.overallRate)}`}>
            <p className="text-sm text-gray-500 mb-1">总体重复率</p>
            <p className={`text-5xl font-bold ${getRateColor(result.overallRate)}`}>{result.overallRate}%</p>
            <p className="text-sm text-gray-600 mt-2">{result.summary}</p>
          </div>

          {/* 疑似段落 */}
          {result.segments?.length > 0 && (
            <div>
              <h3 className="font-semibold text-gray-700 mb-3">🔴 疑似重复段落</h3>
              <div className="space-y-3">
                {result.segments.slice(0, 10).map((seg: any, i: number) => (
                  <div key={i} className="p-3 bg-red-50 rounded-lg border border-red-100">
                    <div className="flex items-center justify-between mb-1">
                      <span className={`text-xs px-2 py-0.5 rounded-full ${seg.type === 'database-match' ? 'bg-purple-100 text-purple-700' : 'bg-red-100 text-red-700'}`}>
                        {seg.type === 'database-match' ? '📚 数据库匹配' : '🔄 文内重复'}
                      </span>
                      <span className="text-sm font-medium text-red-600">相似度 {seg.similarity}%</span>
                    </div>
                    <p className="text-sm text-gray-700">{seg.text}</p>
                    {seg.source && <p className="text-xs text-gray-500 mt-1">来源：{seg.source}</p>}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 数据库匹配 */}
          {result.databaseMatches?.length > 0 && (
            <div className="mt-6">
              <h3 className="font-semibold text-gray-700 mb-3">📚 学术数据库匹配</h3>
              <div className="space-y-3">
                {result.databaseMatches.map((m: any, i: number) => (
                  <div key={i} className="p-3 bg-purple-50 rounded-lg border border-purple-100">
                    <p className="font-medium text-sm text-gray-800">{m.title}</p>
                    <p className="text-xs text-gray-500 mt-1">{m.authors?.join(', ')} {m.year && `(${m.year})`}</p>
                    <div className="flex items-center justify-between mt-2">
                      <span className="text-xs text-purple-600">{m.source}</span>
                      <span className="text-sm font-medium text-purple-700">相似度 {m.similarity}%</span>
                    </div>
                    {m.url && <a href={m.url} target="_blank" rel="noopener noreferrer" className="text-xs text-blue-500 hover:underline mt-1 block">查看原文 →</a>}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* 初始状态 */}
      {!result && !isLoading && (
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-12 text-center">
          <div className="text-5xl mb-4">📊</div>
          <h3 className="text-lg font-semibold text-gray-800 mb-2">论文查重检测</h3>
          <p className="text-gray-500 max-w-md mx-auto text-sm">
            基于本地文本相似度算法 + 开放学术数据库（Semantic Scholar、arXiv、OpenAlex），快速检测论文重复情况。
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            <span className="px-3 py-1 bg-blue-50 text-blue-600 rounded-full text-xs">N-gram 匹配</span>
            <span className="px-3 py-1 bg-green-50 text-green-600 rounded-full text-xs">Jaccard 相似度</span>
            <span className="px-3 py-1 bg-purple-50 text-purple-600 rounded-full text-xs">学术数据库</span>
          </div>
        </div>
      )}
    </div>
  );
}
