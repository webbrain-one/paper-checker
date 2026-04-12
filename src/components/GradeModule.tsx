'use client';

import { useState, useEffect, useRef } from 'react';
import html2canvas from 'html2canvas';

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
  const resultCardRef = useRef<HTMLDivElement>(null);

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

  const generateImage = async () => {
    if (!resultCardRef.current || !result) return;
    
    try {
      const canvas = await html2canvas(resultCardRef.current, {
        backgroundColor: '#ffffff',
        scale: 2,
        useCORS: true,
      });
      
      const link = document.createElement('a');
      link.download = `论文评分_${result.userId}_${result.totalScore}分_${new Date().toLocaleDateString('zh-CN')}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
    } catch (error) {
      console.error('生成图片失败:', error);
      alert('生成图片失败，请稍后重试');
    }
  };

  const getFunnyComment = (totalScore: number, categories: any[]) => {
    const comments = {
      excellent: [
        "哇！这格式规范得让我怀疑你是教务处派来的间谍！🕵️",
        "论文格式完美得像是用尺子量过一样！建议直接出版！📚",
        "连标点符号都在正确的位置上，你是处女座吗？♍",
        "格式如此完美，查重系统都要失业了！😎",
      ],
      good: [
        "格式基本OK，但还有提升空间，就像我的发型一样！💇",
        "论文格式不错，但离完美还差一个'Ctrl+S'的距离！💾",
        "格式良好，但老师可能会说：'同学，你的参考文献格式...' 📖",
        "整体不错，但有些细节需要打磨，就像未完成的雕塑！🗿",
      ],
      average: [
        "格式中规中矩，就像食堂的饭菜——能吃但不够惊艳！🍱",
        "论文格式像我的房间——需要整理但还能住！🏠",
        "格式一般，但至少没有把学校名字写错！🏫",
        "格式得分中等，就像我的期末成绩——及格万岁！🎉",
      ],
      poor: [
        "格式问题有点多，就像我的熬夜次数一样数不清！😴",
        "论文格式需要急救，建议拨打120格式救援电话！🚑",
        "格式得分惨不忍睹，但至少比我的情书强！💌",
        "格式问题太多，老师可能会说：'同学，你这是论文还是草稿？' 📝",
      ],
      fail: [
        "格式问题严重，建议重新学习《论文写作入门》📖",
        "格式得分太低，连查重系统都看不下去了！😱",
        "论文格式需要推倒重来，就像我的人生规划一样！🔄",
        "格式问题多到可以写一篇《论论文格式的100个错误》📚",
      ],
    };

    let category: keyof typeof comments;
    if (totalScore >= 90) category = 'excellent';
    else if (totalScore >= 80) category = 'good';
    else if (totalScore >= 70) category = 'average';
    else if (totalScore >= 60) category = 'poor';
    else category = 'fail';

    const randomIndex = Math.floor(Math.random() * comments[category].length);
    return comments[category][randomIndex];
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
        <div className="space-y-6 animate-fade-in" ref={resultCardRef}>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-gray-800">🏆 评分结果</h2>
            <div className="flex gap-2">
              <button onClick={generateImage} className="px-3 py-1.5 text-sm bg-blue-500 hover:bg-blue-600 text-white rounded-lg transition-colors">
                📸 生成图片
              </button>
              <button onClick={handleReset} className="px-3 py-1.5 text-sm bg-gray-100 hover:bg-gray-200 rounded-lg transition-colors">
                🔄 重新评分
              </button>
            </div>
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

          {/* 幽默评语 */}
          <div className="bg-gradient-to-r from-purple-50 to-pink-50 rounded-2xl border border-purple-100 p-6 text-center">
            <h3 className="text-lg font-semibold text-purple-800 mb-2">💬 闹闹的评语</h3>
            <p className="text-purple-700 text-lg italic">
              "{getFunnyComment(result.totalScore, result.categories)}"
            </p>
            <p className="text-sm text-purple-500 mt-2">
              论文格式就像谈恋爱，细节决定成败！💕
            </p>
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
