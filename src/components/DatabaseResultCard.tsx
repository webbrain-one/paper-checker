'use client';

import { DatabaseCheckResult, DatabaseMatch } from '@/lib/database-checker';

interface DatabaseResultCardProps {
  result: DatabaseCheckResult;
}

export default function DatabaseResultCard({ result }: DatabaseResultCardProps) {
  const { totalMatches, matches, searchedDatabases, errors } = result;

  const getSourceIcon = (source: string) => {
    switch (source) {
      case 'semantic-scholar': return '📚';
      case 'arxiv': return '📄';
      case 'openalex': return '🔬';
      default: return '📑';
    }
  };

  const getSourceName = (source: string) => {
    switch (source) {
      case 'semantic-scholar': return 'Semantic Scholar';
      case 'arxiv': return 'arXiv';
      case 'openalex': return 'OpenAlex';
      default: return source;
    }
  };

  const getSimilarityColor = (similarity: number) => {
    if (similarity > 50) return 'text-red-600 bg-red-50';
    if (similarity > 30) return 'text-orange-600 bg-orange-50';
    if (similarity > 15) return 'text-yellow-600 bg-yellow-50';
    return 'text-green-600 bg-green-50';
  };

  return (
    <div className="space-y-6">
      {/* 总体结果 */}
      <div className="card">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-gray-800">🗄️ 数据库查重结果</h2>
          <span className={`badge ${totalMatches > 0 ? 'badge-high' : 'badge-low'}`}>
            {totalMatches > 0 ? `发现 ${totalMatches} 条相关文献` : '未发现明显重复'}
          </span>
        </div>

        {/* 搜索的数据库 */}
        <div className="flex flex-wrap gap-2 mb-4">
          <span className="text-sm text-gray-500">已搜索：</span>
          {searchedDatabases.map((db, i) => (
            <span key={i} className="badge bg-blue-100 text-blue-700 text-xs">
              {getSourceIcon(db)} {getSourceName(db)}
            </span>
          ))}
        </div>

        {/* 错误信息 */}
        {errors.length > 0 && (
          <div className="mb-4 p-3 bg-yellow-50 rounded-lg border border-yellow-200">
            <p className="text-sm text-yellow-700">
              ⚠️ 部分数据库搜索失败：
            </p>
            <ul className="text-xs text-yellow-600 mt-1 list-disc list-inside">
              {errors.map((err, i) => (
                <li key={i}>{err}</li>
              ))}
            </ul>
          </div>
        )}

        {/* 概要 */}
        {totalMatches === 0 ? (
          <div className="text-center py-8">
            <div className="text-4xl mb-3">✅</div>
            <p className="text-gray-600">在已搜索的开放数据库中未发现明显相似的文献</p>
            <p className="text-sm text-gray-400 mt-2">
              注意：开放数据库覆盖面有限，不包含知网、维普等中文数据库
            </p>
          </div>
        ) : (
          <div className="text-sm text-gray-600">
            <p>发现 {totalMatches} 条可能相关的学术文献，请逐条检查是否有重复内容。</p>
            <p className="text-xs text-gray-400 mt-1">
              相似度仅供参考，不代表完全相同的文字
            </p>
          </div>
        )}
      </div>

      {/* 匹配结果列表 */}
      {matches.length > 0 && (
        <div className="card">
          <h3 className="text-md font-semibold text-gray-800 mb-4">
            📋 相关文献 ({matches.length})
          </h3>
          <div className="space-y-4">
            {matches.map((match, i) => (
              <MatchCard key={i} match={match} />
            ))}
          </div>
        </div>
      )}

      {/* 说明 */}
      <div className="card bg-gray-50">
        <h4 className="text-sm font-medium text-gray-700 mb-2">📖 数据库说明</h4>
        <div className="text-xs text-gray-500 space-y-1">
          <p>
            <strong>Semantic Scholar</strong>：AI 驱动的学术搜索引擎，覆盖 2 亿+ 篇论文
          </p>
          <p>
            <strong>arXiv</strong>：物理、数学、计算机科学等领域的预印本平台
          </p>
          <p>
            <strong>OpenAlex</strong>：开放的学术文献元数据库，覆盖 2.5 亿+ 篇文献
          </p>
        </div>
        <p className="text-xs text-gray-400 mt-3">
          ⚠️ 这些数据库不包含知网、维普等中文核心数据库，中文论文覆盖有限。
          正式查重请使用学校提供的知网/维普服务。
        </p>
      </div>
    </div>
  );
}

function MatchCard({ match }: { match: DatabaseMatch }) {
  const getSimilarityColor = (similarity: number) => {
    if (similarity > 50) return 'badge-high';
    if (similarity > 30) return 'badge-medium';
    return 'badge-low';
  };

  const getSourceIcon = (source: string) => {
    switch (source) {
      case 'semantic-scholar': return '📚';
      case 'arxiv': return '📄';
      case 'openalex': return '🔬';
      default: return '📑';
    }
  };

  return (
    <div className="p-4 bg-gray-50 rounded-xl border border-gray-100 hover:border-gray-200 transition-colors">
      {/* 标题和相似度 */}
      <div className="flex items-start justify-between gap-3 mb-2">
        <h4 className="font-medium text-gray-800 flex-1 line-clamp-2">
          {match.title}
        </h4>
        <span className={`badge ${getSimilarityColor(match.similarity)} shrink-0`}>
          相似度 {match.similarity}%
        </span>
      </div>

      {/* 来源和年份 */}
      <div className="flex flex-wrap items-center gap-2 text-xs text-gray-500 mb-2">
        <span>{getSourceIcon(match.source)} {match.source}</span>
        {match.year && <span>📅 {match.year}</span>}
        {match.authors.length > 0 && (
          <span>👤 {match.authors.slice(0, 3).join(', ')}{match.authors.length > 3 ? ' 等' : ''}</span>
        )}
      </div>

      {/* 摘要预览 */}
      {match.abstract && (
        <p className="text-sm text-gray-600 line-clamp-3 mb-2">
          {match.abstract}...
        </p>
      )}

      {/* 匹配的句子 */}
      {match.matchedSentences.length > 0 && (
        <div className="mt-2">
          <p className="text-xs text-gray-500 mb-1">可能相似的句子：</p>
          <div className="space-y-1">
            {match.matchedSentences.slice(0, 2).map((sentence, j) => (
              <p key={j} className="text-xs text-orange-600 bg-orange-50 px-2 py-1 rounded">
                "{sentence.substring(0, 80)}..."
              </p>
            ))}
          </div>
        </div>
      )}

      {/* 链接 */}
      {match.url && (
        <a
          href={match.url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-block mt-2 text-xs text-blue-600 hover:text-blue-700 hover:underline"
        >
          查看原文 →
        </a>
      )}
    </div>
  );
}
