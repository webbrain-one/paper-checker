'use client';

import { useState, useEffect, useRef } from 'react';

interface ScoreItem {
  name: string;
  score: number;
  maxScore: number;
  status: 'pass' | 'warn' | 'fail' | 'info';
  message: string;
}

interface CategoryScore {
  name: string;
  icon: string;
  score: number;
  maxScore: number;
  items: ScoreItem[];
}

interface GradeResult {
  totalScore: number;
  maxScore: number;
  grade: string;
  rank: string;
  userId: string;
  filename: string;
  timestamp: string;
  categories: CategoryScore[];
  warnings: string[];
  highlights: string[];
  leaderboardPosition?: number;
}

interface LeaderboardEntry {
  userId: string;
  score: number;
  grade: string;
  timestamp: string;
}

export default function GradeModule() {
  const [userId, setUserId] = useState('');
  const [isGrading, setIsGrading] = useState(false);
  const [result, setResult] = useState<GradeResult | null>(null);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [error, setError] = useState('');
  const [showLeaderboard, setShowLeaderboard] = useState(true);
  const fileRef = useRef<HTMLInputElement>(null);

  // 加载排行榜
  useEffect(() => {
    fetch('/api/grade').then(r => r.json()).then(d => {
      if (d.leaderboard) setLeaderboard(d.leaderboard);
    }).catch(() => {});
  }, []);

  const handleGrade = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!userId.trim()) { setError('请先输入学号/昵称'); return; }

    setIsGrading(true); setError(''); setResult(null);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('userId', userId.trim());
      const res = await fetch('/api/grade', { method: 'POST', body: fd });
      if (!res.ok) { const d = await res.json(); throw new Error(d.error); }
      const data = await res.json();
      setResult(data);
      // 刷新排行榜
      const lbRes = await fetch('/api/grade');
      const lbData = await lbRes.json();
      if (lbData.leaderboard) setLeaderboard(lbData.leaderboard);
    } catch (e: any) { setError(e.message); }
    finally { setIsGrading(false); if (fileRef.current) fileRef.current.value = ''; }
  };

  const handleReset = () => {
    setUserId('');
    setResult(null);
    setError('');
    if (fileRef.current) fileRef.current.value = '';
  };

  const getGradeColor = (grade: string) => {
    if (grade === 'S') return 'from-yellow-400 to-orange-500';
    if (grade.startsWith('A')) return 'from-green-400 to-emerald-500';
    if (grade.startsWith('B')) return 'from-blue-400 to-cyan-500';
    if (grade.startsWith('C')) return 'from-orange-400 to-red-400';
    return 'from-red-400 to-red-600';
  };

  const getScoreColor = (score: number, max: number) => {
    const rate = score / max;
    if (rate >= 0.9) return 'text-green-600';
    if (rate >= 0.7) return 'text-blue-600';
    if (rate >= 0.5) return 'text-yellow-600';
    return 'text-red-600';
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'pass': return '✅';
      case 'warn': return '⚠️';
      case 'fail': return '❌';
      default: return 'ℹ️';
    }
  };

  return (
    <div className="space-y-6">
      {/* 输入区 */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
        <h2 className="text-lg font-semibold text-gray-800 mb-2">🏆 论文格式评分</h2>
        <p className="text-sm text-gray-500 mb-4">
          上传论文，系统将从10个维度深度分析格式，给出专业评分和排名。
        </p>
        <div className="flex gap-3 items-end">
          <div className="flex-1">
            <label className="block text-sm text-gray-600 mb-1">学号/昵称（用于排名）</label>
            <input type="text" value={userId} onChange={e => setUserId(e.target.value)}
              placeholder="输入你的学号或昵称"
              className="w-full px-4 py-2.5 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-amber-500" />
          </div>
          <button onClick={() => fileRef.current?.click()} disabled={isGrading || !userId.trim()}
            className="px-6 py-2.5 bg-gradient-to-r from-amber-500 to-orange-500 text-white rounded-xl font-medium shadow-md hover:shadow-lg transition-all disabled:opacity-50 whitespace-nowrap">
            {isGrading ? '评分中...' : '📄 上传评分'}
          </button>
          <input ref={fileRef} type="file" accept=".docx" onChange={handleGrade} className="hidden" />
        </div>
        {error && <p className="text-red-500 text-sm mt-2">⚠️ {error}</p>}
      </div>

      {/* 评分结果 */}
      {result && (
        <div className="space-y-6 animate-fade-in">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-gray-800">🏆 评分结果</h2>
            <button onClick={handleReset} className="px-3 py-1.5 text-sm bg-gray-100 hover:bg-gray-200 rounded-lg transition-colors">
              🔄 重新评分
            </button>
          </div>
          {/* 总分卡 */}
          <div className={`bg-gradient-to-r ${getGradeColor(result.grade)} rounded-2xl p-8 text-center text-white shadow-lg`}>
            <div className="flex items-center justify-center gap-6">
              <div>
                <p className="text-6xl font-bold">{result.totalScore}</p>
                <p className="text-sm opacity-80">/ {result.maxScore} 分</p>
              </div>
              <div className="text-left">
                <p className="text-4xl font-bold">{result.grade}</p>
                <p className="text-sm opacity-90 mt-1">{result.rank}</p>
              </div>
            </div>
            {result.leaderboardPosition && (
              <p className="mt-4 text-sm opacity-80">
                🏅 当前排名第 {result.leaderboardPosition} 名
              </p>
            )}
          </div>

          {/* 各维度得分 */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {result.categories.map(cat => (
              <div key={cat.name} className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
                <div className="px-4 py-3 bg-gray-50 border-b border-gray-100 flex items-center justify-between">
                  <span className="font-medium text-sm text-gray-700">{cat.icon} {cat.name}</span>
                  <span className={`font-bold text-sm ${getScoreColor(cat.score, cat.maxScore)}`}>
                    {cat.score}/{cat.maxScore}
                  </span>
                </div>
                <div className="p-3 space-y-1.5">
                  {cat.items.map(item => (
                    <div key={item.name} className="flex items-center justify-between text-xs">
                      <span className="flex items-center gap-1">
                        <span>{getStatusIcon(item.status)}</span>
                        <span className="text-gray-600">{item.name}</span>
                      </span>
                      <span className={item.score === item.maxScore ? 'text-green-600' : 'text-gray-500'}>
                        {item.score}/{item.maxScore}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>

          {/* 详细报告 */}
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
            <h3 className="font-semibold text-gray-700 mb-4">📋 详细评分报告</h3>
            <div className="space-y-6">
              {result.categories.map(cat => (
                <div key={cat.name}>
                  <h4 className="font-medium text-sm text-gray-700 mb-2">{cat.icon} {cat.name} ({cat.score}/{cat.maxScore})</h4>
                  <div className="space-y-1">
                    {cat.items.map(item => (
                      <div key={item.name} className={`flex items-start gap-2 p-2 rounded-lg text-sm ${
                        item.status === 'fail' ? 'bg-red-50' :
                        item.status === 'warn' ? 'bg-yellow-50' :
                        item.status === 'pass' ? 'bg-green-50' : 'bg-gray-50'
                      }`}>
                        <span className="shrink-0">{getStatusIcon(item.status)}</span>
                        <div className="flex-1">
                          <span className="font-medium">{item.name}：</span>
                          <span className="text-gray-600">{item.message}</span>
                        </div>
                        <span className="shrink-0 font-medium text-gray-500">{item.score}/{item.maxScore}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* 警告/亮点 */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {result.warnings.length > 0 && (
              <div className="bg-red-50 rounded-xl border border-red-100 p-4">
                <h4 className="font-medium text-red-700 text-sm mb-2">❌ 扣分项 ({result.warnings.length})</h4>
                <ul className="space-y-1">
                  {result.warnings.slice(0, 8).map((w, i) => (
                    <li key={i} className="text-xs text-red-600">• {w}</li>
                  ))}
                </ul>
              </div>
            )}
            {result.highlights.length > 0 && (
              <div className="bg-green-50 rounded-xl border border-green-100 p-4">
                <h4 className="font-medium text-green-700 text-sm mb-2">✅ 满分项 ({result.highlights.length})</h4>
                <ul className="space-y-1">
                  {result.highlights.slice(0, 8).map((h, i) => (
                    <li key={i} className="text-xs text-green-600">• {h}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 排行榜 */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
        <button onClick={() => setShowLeaderboard(!showLeaderboard)}
          className="flex items-center justify-between w-full">
          <h3 className="font-semibold text-gray-700">🏅 格式排行榜</h3>
          <span className="text-gray-400">{showLeaderboard ? '▲' : '▼'}</span>
        </button>
        {showLeaderboard && (
          <div className="mt-4">
            {leaderboard.length === 0 ? (
              <p className="text-center text-gray-400 py-8 text-sm">还没有人提交过，快来做第一个吧！</p>
            ) : (
              <div className="space-y-2">
                {leaderboard.map((entry, i) => (
                  <div key={entry.userId} className={`flex items-center gap-3 p-3 rounded-xl ${
                    i === 0 ? 'bg-yellow-50 border border-yellow-200' :
                    i === 1 ? 'bg-gray-50 border border-gray-200' :
                    i === 2 ? 'bg-orange-50 border border-orange-200' :
                    'bg-gray-50'
                  }`}>
                    <span className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold ${
                      i === 0 ? 'bg-yellow-400 text-white' :
                      i === 1 ? 'bg-gray-400 text-white' :
                      i === 2 ? 'bg-orange-400 text-white' :
                      'bg-gray-200 text-gray-600'
                    }`}>
                      {i < 3 ? ['🥇', '🥈', '🥉'][i] : i + 1}
                    </span>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-sm text-gray-800 truncate">{entry.userId}</p>
                      <p className="text-xs text-gray-400">{new Date(entry.timestamp).toLocaleDateString('zh-CN')}</p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className={`font-bold ${getGradeColor(entry.grade).includes('yellow') ? 'text-yellow-600' : 'text-gray-700'}`}>
                        {entry.score}分
                      </p>
                      <span className={`text-xs px-2 py-0.5 rounded-full bg-gradient-to-r ${getGradeColor(entry.grade)} text-white`}>
                        {entry.grade}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* 评分维度说明 */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
        <h3 className="font-semibold text-gray-700 mb-4">📊 评分维度（满分100分）</h3>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          {[
            { icon: '📐', name: '页面设置', score: 10 },
            { icon: '📕', name: '封面格式', score: 15 },
            { icon: '📝', name: '摘要格式', score: 10 },
            { icon: '📚', name: '章节标题', score: 15 },
            { icon: '📄', name: '正文格式', score: 15 },
            { icon: '🖼️', name: '图表格式', score: 10 },
            { icon: '📖', name: '参考文献', score: 10 },
            { icon: '📑', name: '致谢/目录', score: 5 },
            { icon: '🔗', name: '交叉引用', score: 5 },
            { icon: '✅', name: '格式一致性', score: 5 },
          ].map(({ icon, name, score }) => (
            <div key={name} className="text-center p-2 bg-gray-50 rounded-lg">
              <div className="text-xl">{icon}</div>
              <p className="text-xs font-medium text-gray-700 mt-1">{name}</p>
              <p className="text-xs text-gray-400">{score}分</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
