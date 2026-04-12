/**
 * 查重引擎 - 本地文本相似度 + 开放学术数据库
 * 
 * 功能：
 * 1. 本地文本相似度检测（N-gram + Jaccard + LCS）
 * 2. 开放学术数据库搜索（Semantic Scholar, arXiv, OpenAlex）
 */

// ========== 类型定义 ==========

export interface PlagiarismResult {
  overallRate: number;
  localSimilarity: LocalSimilarityResult;
  databaseMatches: DatabaseMatch[];
  segments: PlagiarismSegment[];
  summary: string;
}

export interface LocalSimilarityResult {
  selfSimilarity: number;
  suspiciousSegments: PlagiarismSegment[];
}

export interface PlagiarismSegment {
  text: string;
  startIndex: number;
  endIndex: number;
  similarity: number;
  type: 'self-duplicate' | 'database-match';
  source?: string;
  sourceUrl?: string;
}

export interface DatabaseMatch {
  source: 'semantic-scholar' | 'arxiv' | 'openalex';
  title: string;
  authors: string[];
  year?: number;
  url: string;
  similarity: number;
  matchedText: string;
  abstract?: string;
}

// ========== 文本预处理 ==========

function normalizeText(text: string): string {
  return text
    .replace(/\s+/g, '')
    .replace(/[，。！？；：、""''（）《》【】\.,!\?;:"'()\[\]{}<>]/g, '')
    .toLowerCase();
}

function splitSentences(text: string): string[] {
  const sentences = text
    .replace(/([。！？.!?])\s*/g, '$1\n')
    .split('\n')
    .map(s => s.trim())
    .filter(s => s.length > 5);
  return sentences;
}

function splitParagraphs(text: string): string[] {
  return text
    .split(/\n\s*\n/)
    .map(p => p.trim())
    .filter(p => p.length > 10);
}

// ========== N-gram 相似度 ==========

function getNgrams(text: string, n: number): Set<string> {
  const normalized = normalizeText(text);
  const ngrams = new Set<string>();
  for (let i = 0; i <= normalized.length - n; i++) {
    ngrams.add(normalized.substring(i, i + n));
  }
  return ngrams;
}

function jaccardSimilarity(set1: Set<string>, set2: Set<string>): number {
  const intersection = new Set(Array.from(set1).filter(x => set2.has(x)));
  const union = new Set([...Array.from(set1), ...Array.from(set2)]);
  if (union.size === 0) return 0;
  return intersection.size / union.size;
}

// ========== LCS 最长公共子序列 ==========

function lcsLength(s1: string, s2: string): number {
  const norm1 = normalizeText(s1);
  const norm2 = normalizeText(s2);
  const m = norm1.length;
  const n = norm2.length;

  if (m === 0 || n === 0) return 0;
  if (m > 1000 || n > 1000) {
    // 对长文本使用采样
    return lcsLengthSampled(norm1, norm2);
  }

  const dp: number[][] = Array(m + 1).fill(null).map(() => Array(n + 1).fill(0));

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      if (norm1[i - 1] === norm2[j - 1]) {
        dp[i][j] = dp[i - 1][j - 1] + 1;
      } else {
        dp[i][j] = Math.max(dp[i - 1][j], dp[i][j - 1]);
      }
    }
  }

  return dp[m][n];
}

function lcsLengthSampled(s1: string, s2: string): number {
  // 采样策略：每10个字符取1个
  const sample1 = s1.split('').filter((_, i) => i % 10 === 0).join('');
  const sample2 = s2.split('').filter((_, i) => i % 10 === 0).join('');
  return lcsLength(sample1, sample2) * 10;
}

// ========== 本地重复检测 ==========

export function detectLocalPlagiarism(text: string): LocalSimilarityResult {
  const paragraphs = splitParagraphs(text);
  const segments: PlagiarismSegment[] = [];
  let totalSimilarity = 0;
  let comparisons = 0;

  // 段落间两两比较
  for (let i = 0; i < paragraphs.length; i++) {
    for (let j = i + 1; j < paragraphs.length; j++) {
      const ngrams1 = getNgrams(paragraphs[i], 3);
      const ngrams2 = getNgrams(paragraphs[j], 3);
      const similarity = jaccardSimilarity(ngrams1, ngrams2);

      if (similarity > 0.3) {
        const startIdx = text.indexOf(paragraphs[i]);
        segments.push({
          text: paragraphs[i].substring(0, 100) + (paragraphs[i].length > 100 ? '...' : ''),
          startIndex: startIdx >= 0 ? startIdx : 0,
          endIndex: startIdx >= 0 ? startIdx + paragraphs[i].length : paragraphs[i].length,
          similarity: Math.round(similarity * 100),
          type: 'self-duplicate',
        });
      }

      totalSimilarity += similarity;
      comparisons++;
    }
  }

  // 句子级检测（段落内部）
  const sentences = splitSentences(text);
  for (let i = 0; i < sentences.length; i++) {
    for (let j = i + 1; j < sentences.length; j++) {
      if (sentences[i].length < 15 || sentences[j].length < 15) continue;

      const ngrams1 = getNgrams(sentences[i], 2);
      const ngrams2 = getNgrams(sentences[j], 2);
      const similarity = jaccardSimilarity(ngrams1, ngrams2);

      if (similarity > 0.5) {
        const startIdx = text.indexOf(sentences[i]);
        segments.push({
          text: sentences[i],
          startIndex: startIdx >= 0 ? startIdx : 0,
          endIndex: startIdx >= 0 ? startIdx + sentences[i].length : sentences[i].length,
          similarity: Math.round(similarity * 100),
          type: 'self-duplicate',
        });
      }
    }
  }

  // 去重
  const uniqueSegments = deduplicateSegments(segments);
  const avgSimilarity = comparisons > 0 ? totalSimilarity / comparisons : 0;

  return {
    selfSimilarity: Math.round(avgSimilarity * 100),
    suspiciousSegments: uniqueSegments.sort((a, b) => b.similarity - a.similarity).slice(0, 20),
  };
}

function deduplicateSegments(segments: PlagiarismSegment[]): PlagiarismSegment[] {
  const seen = new Set<string>();
  return segments.filter(seg => {
    const key = seg.text.substring(0, 50);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

// ========== 学术数据库搜索 ==========

async function searchSemanticScholar(text: string): Promise<DatabaseMatch[]> {
  const matches: DatabaseMatch[] = [];
  const sentences = splitSentences(text).filter(s => s.length > 20);

  // 取3个最长的句子搜索
  const searchSentences = sentences
    .sort((a, b) => b.length - a.length)
    .slice(0, 3);

  for (const sentence of searchSentences) {
    try {
      const query = sentence.substring(0, 100);
      const response = await fetch(
        `https://api.semanticscholar.org/graph/v1/paper/search?query=${encodeURIComponent(query)}&limit=3&fields=title,authors,year,url,abstract`,
        { signal: AbortSignal.timeout(8000) }
      );

      if (!response.ok) continue;
      const data = await response.json();

      for (const paper of (data.data || [])) {
        if (!paper.abstract) continue;

        const abstractNgrams = getNgrams(paper.abstract, 3);
        const sentenceNgrams = getNgrams(sentence, 3);
        const similarity = jaccardSimilarity(abstractNgrams, sentenceNgrams);

        if (similarity > 0.15) {
          matches.push({
            source: 'semantic-scholar',
            title: paper.title || 'Unknown',
            authors: (paper.authors || []).map((a: any) => a.name),
            year: paper.year,
            url: paper.url || `https://www.semanticscholar.org/paper/${paper.paperId}`,
            similarity: Math.round(similarity * 100),
            matchedText: sentence.substring(0, 150),
            abstract: paper.abstract?.substring(0, 200),
          });
        }
      }
    } catch (e) {
      // 超时或错误，跳过
    }
  }

  return matches;
}

async function searchArxiv(text: string): Promise<DatabaseMatch[]> {
  const matches: DatabaseMatch[] = [];
  const sentences = splitSentences(text).filter(s => s.length > 20);
  const searchSentence = sentences.sort((a, b) => b.length - a.length)[0];
  if (!searchSentence) return matches;

  try {
    const query = searchSentence.substring(0, 80);
    const response = await fetch(
      `http://export.arxiv.org/api/query?search_query=all:${encodeURIComponent(query)}&max_results=3`,
      { signal: AbortSignal.timeout(8000) }
    );

    if (!response.ok) return matches;
    const xml = await response.text();

    // 简单解析 XML
    const entries = xml.split('<entry>').slice(1);
    for (const entry of entries) {
      const title = entry.match(/<title>([\s\S]*?)<\/title>/)?.[1]?.trim() || '';
      const abstract = entry.match(/<summary>([\s\S]*?)<\/summary>/)?.[1]?.trim() || '';
      const link = entry.match(/<id>(.*?)<\/id>/)?.[1]?.trim() || '';
      const authors = Array.from(entry.matchAll(/<name>(.*?)<\/name>/g)).map(m => m[1]);

      if (abstract) {
        const abstractNgrams = getNgrams(abstract, 3);
        const sentenceNgrams = getNgrams(searchSentence, 3);
        const similarity = jaccardSimilarity(abstractNgrams, sentenceNgrams);

        if (similarity > 0.15) {
          matches.push({
            source: 'arxiv',
            title,
            authors,
            url: link,
            similarity: Math.round(similarity * 100),
            matchedText: searchSentence.substring(0, 150),
            abstract: abstract.substring(0, 200),
          });
        }
      }
    }
  } catch (e) {
    // 超时或错误
  }

  return matches;
}

async function searchOpenAlex(text: string): Promise<DatabaseMatch[]> {
  const matches: DatabaseMatch[] = [];
  const sentences = splitSentences(text).filter(s => s.length > 20);
  const searchSentence = sentences.sort((a, b) => b.length - a.length)[0];
  if (!searchSentence) return matches;

  try {
    const query = searchSentence.substring(0, 80);
    const response = await fetch(
      `https://api.openalex.org/works?search=${encodeURIComponent(query)}&per_page=3`,
      { signal: AbortSignal.timeout(8000) }
    );

    if (!response.ok) return matches;
    const data = await response.json();

    for (const work of (data.results || [])) {
      const title = work.title || '';
      const abstract = work.abstract_inverted_index
        ? Object.entries(work.abstract_inverted_index)
            .flatMap(([word, positions]: [string, any]) => positions.map((pos: number) => [pos, word]))
            .sort((a: any, b: any) => a[0] - b[0])
            .map(([_, word]: any) => word)
            .join(' ')
        : '';

      if (abstract) {
        const abstractNgrams = getNgrams(abstract, 3);
        const sentenceNgrams = getNgrams(searchSentence, 3);
        const similarity = jaccardSimilarity(abstractNgrams, sentenceNgrams);

        if (similarity > 0.15) {
          matches.push({
            source: 'openalex',
            title,
            authors: (work.authorships || []).map((a: any) => a.author?.display_name).filter(Boolean),
            year: work.publication_year,
            url: work.doi || work.id || '',
            similarity: Math.round(similarity * 100),
            matchedText: searchSentence.substring(0, 150),
            abstract: abstract.substring(0, 200),
          });
        }
      }
    }
  } catch (e) {
    // 超时或错误
  }

  return matches;
}

// ========== 主入口 ==========

export async function checkPlagiarism(text: string): Promise<PlagiarismResult> {
  // 1. 本地重复检测
  const localResult = detectLocalPlagiarism(text);

  // 2. 数据库搜索（并行）
  const [ssMatches, arxivMatches, openalexMatches] = await Promise.all([
    searchSemanticScholar(text),
    searchArxiv(text),
    searchOpenAlex(text),
  ]);

  const allDbMatches = [...ssMatches, ...arxivMatches, ...openalexMatches]
    .sort((a, b) => b.similarity - a.similarity)
    .slice(0, 10);

  // 3. 数据库匹配合并到 segments
  const dbSegments: PlagiarismSegment[] = allDbMatches.map(m => ({
    text: m.matchedText,
    startIndex: 0,
    endIndex: 0,
    similarity: m.similarity,
    type: 'database-match' as const,
    source: `${m.source}: ${m.title}`,
    sourceUrl: m.url,
  }));

  const allSegments = [...localResult.suspiciousSegments, ...dbSegments]
    .sort((a, b) => b.similarity - a.similarity)
    .slice(0, 20);

  // 4. 计算总体重复率
  const maxSimilarity = allSegments.length > 0 ? allSegments[0].similarity : 0;
  const avgSimilarity = allSegments.length > 0
    ? allSegments.reduce((sum, s) => sum + s.similarity, 0) / allSegments.length
    : 0;
  const overallRate = Math.round(Math.min(100, maxSimilarity * 0.6 + avgSimilarity * 0.4));

  let summary = '';
  if (overallRate < 15) {
    summary = '✅ 重复率较低，论文原创性良好。';
  } else if (overallRate < 30) {
    summary = '⚠️ 存在一定程度的重复，建议修改标红部分。';
  } else {
    summary = '❌ 重复率较高，需要大幅修改以提高原创性。';
  }

  return {
    overallRate,
    localSimilarity: localResult,
    databaseMatches: allDbMatches,
    segments: allSegments,
    summary,
  };
}
