// 开放学术数据库查重引擎
// 接入 Semantic Scholar, arXiv, OpenAlex 等免费 API

export interface DatabaseMatch {
  source: 'semantic-scholar' | 'arxiv' | 'openalex';
  title: string;
  authors: string[];
  year?: number;
  url: string;
  matchedSentences: string[];
  similarity: number;
  abstract?: string;
}

export interface DatabaseCheckResult {
  totalMatches: number;
  matches: DatabaseMatch[];
  searchedDatabases: string[];
  errors: string[];
}

// ============ 文本预处理 ============

/** 提取关键句用于搜索 */
export function extractKeySentences(text: string, maxSentences: number = 10): string[] {
  const sentences = text
    .split(/[。！？；\n.!?;]/)
    .map(s => s.trim())
    .filter(s => s.length > 15 && s.length < 200);

  // 过滤掉太普通的句子
  const stopPatterns = [
    /^随着/,
    /^在.*中$/,
    /^本文/,
    /^研究.*表明$/,
    /^综上/,
    /^总之/,
    /^值得注意的是/,
    /^需要指出的是/,
  ];

  const filtered = sentences.filter(s => {
    for (const pattern of stopPatterns) {
      if (pattern.test(s)) return false;
    }
    return true;
  });

  // 按信息量排序（取中间长度的句子，信息量通常更大）
  const sorted = filtered.sort((a, b) => {
    const scoreA = Math.abs(a.length - 60); // 60字左右最佳
    const scoreB = Math.abs(b.length - 60);
    return scoreA - scoreB;
  });

  return sorted.slice(0, maxSentences);
}

/** 提取英文关键词用于搜索 */
export function extractKeywords(text: string): string[] {
  // 提取英文单词和短语
  const englishWords = text.match(/[a-zA-Z]{4,}/g) || [];
  const uniqueWords = [...new Set(englishWords.map(w => w.toLowerCase()))];
  
  // 过滤常见词
  const commonWords = new Set([
    'that', 'this', 'with', 'from', 'have', 'been', 'were', 'will',
    'their', 'which', 'would', 'there', 'about', 'these', 'other',
    'more', 'also', 'some', 'what', 'when', 'into', 'them', 'then',
    'than', 'only', 'could', 'very', 'after', 'such', 'most', 'some',
    'each', 'like', 'make', 'many', 'over', 'much', 'well', 'back',
    'through', 'years', 'where', 'being', 'between', 'those', 'both',
    'should', 'because', 'against', 'during', 'before', 'under',
    'above', 'without', 'within', 'through', 'between', 'among',
  ]);

  return uniqueWords.filter(w => !commonWords.has(w)).slice(0, 20);
}

// ============ Semantic Scholar API ============

/** 搜索 Semantic Scholar */
async function searchSemanticScholar(query: string, limit: number = 5): Promise<DatabaseMatch[]> {
  const matches: DatabaseMatch[] = [];
  
  try {
    const url = `https://api.semanticscholar.org/graph/v1/paper/search?query=${encodeURIComponent(query)}&limit=${limit}&fields=title,authors,year,url,abstract`;
    
    const response = await fetch(url, {
      headers: {
        'Accept': 'application/json',
      },
      signal: AbortSignal.timeout(10000),
    });

    if (!response.ok) {
      throw new Error(`Semantic Scholar API error: ${response.status}`);
    }

    const data = await response.json();
    
    for (const paper of data.data || []) {
      matches.push({
        source: 'semantic-scholar',
        title: paper.title || 'Unknown',
        authors: (paper.authors || []).map((a: any) => a.name).slice(0, 5),
        year: paper.year,
        url: paper.url || `https://www.semanticscholar.org/paper/${paper.paperId}`,
        matchedSentences: [],
        similarity: 0,
        abstract: paper.abstract?.substring(0, 200),
      });
    }
  } catch (error) {
    console.error('Semantic Scholar search failed:', error);
  }

  return matches;
}

// ============ arXiv API ============

/** 搜索 arXiv */
async function searchArxiv(query: string, limit: number = 5): Promise<DatabaseMatch[]> {
  const matches: DatabaseMatch[] = [];
  
  try {
    const url = `http://export.arxiv.org/api/query?search_query=all:${encodeURIComponent(query)}&start=0&max_results=${limit}`;
    
    const response = await fetch(url, {
      signal: AbortSignal.timeout(10000),
    });

    if (!response.ok) {
      throw new Error(`arXiv API error: ${response.status}`);
    }

    const xml = await response.text();
    
    // 简单解析 XML
    const entries = xml.split('<entry>').slice(1);
    
    for (const entry of entries) {
      const title = extractXmlValue(entry, 'title')?.replace(/\s+/g, ' ').trim();
      const summary = extractXmlValue(entry, 'summary')?.replace(/\s+/g, ' ').trim();
      const link = extractXmlValue(entry, 'id');
      const published = extractXmlValue(entry, 'published')?.substring(0, 4);
      
      // 提取作者
      const authorMatches = entry.matchAll(/<author>\s*<name>([^<]+)<\/name>/g);
      const authors = [...authorMatches].map(m => m[1]).slice(0, 5);

      if (title) {
        matches.push({
          source: 'arxiv',
          title,
          authors,
          year: published ? parseInt(published) : undefined,
          url: link || '',
          matchedSentences: [],
          similarity: 0,
          abstract: summary?.substring(0, 200),
        });
      }
    }
  } catch (error) {
    console.error('arXiv search failed:', error);
  }

  return matches;
}

function extractXmlValue(xml: string, tag: string): string | undefined {
  const regex = new RegExp(`<${tag}[^>]*>([^<]*)<\\/${tag}>`, 'i');
  const match = xml.match(regex);
  return match ? match[1] : undefined;
}

// ============ OpenAlex API ============

/** 搜索 OpenAlex */
async function searchOpenAlex(query: string, limit: number = 5): Promise<DatabaseMatch[]> {
  const matches: DatabaseMatch[] = [];
  
  try {
    const url = `https://api.openalex.org/works?search=${encodeURIComponent(query)}&per_page=${limit}&select=id,title,authorships,publication_year,doi,abstract_inverted_index`;
    
    const response = await fetch(url, {
      headers: {
        'Accept': 'application/json',
        'User-Agent': 'PaperChecker/1.0 (mailto:admin@example.com)',
      },
      signal: AbortSignal.timeout(10000),
    });

    if (!response.ok) {
      throw new Error(`OpenAlex API error: ${response.status}`);
    }

    const data = await response.json();
    
    for (const work of data.results || []) {
      // 提取作者
      const authors = (work.authorships || [])
        .map((a: any) => a.author?.display_name)
        .filter(Boolean)
        .slice(0, 5);

      // 从倒排索引重建摘要
      let abstract = '';
      if (work.abstract_inverted_index) {
        const words: [string, number[]][] = Object.entries(work.abstract_inverted_index);
        const positions: { word: string; pos: number }[] = [];
        for (const [word, posList] of words) {
          for (const pos of posList) {
            positions.push({ word, pos });
          }
        }
        positions.sort((a, b) => a.pos - b.pos);
        abstract = positions.slice(0, 50).map(p => p.word).join(' ');
      }

      const doi = work.doi;
      const url = doi || work.id;

      matches.push({
        source: 'openalex',
        title: work.title || 'Unknown',
        authors,
        year: work.publication_year,
        url: url || '',
        matchedSentences: [],
        similarity: 0,
        abstract: abstract.substring(0, 200) || undefined,
      });
    }
  } catch (error) {
    console.error('OpenAlex search failed:', error);
  }

  return matches;
}

// ============ 文本相似度计算 ============

function calculateSimilarity(text1: string, text2: string): number {
  if (!text1 || !text2) return 0;
  
  // 使用字符级 n-gram Jaccard 相似度
  const n = 3;
  const grams1 = new Set<string>();
  const grams2 = new Set<string>();
  
  const norm1 = text1.replace(/\s+/g, '').toLowerCase();
  const norm2 = text2.replace(/\s+/g, '').toLowerCase();
  
  for (let i = 0; i <= norm1.length - n; i++) {
    grams1.add(norm1.substring(i, i + n));
  }
  for (let i = 0; i <= norm2.length - n; i++) {
    grams2.add(norm2.substring(i, i + n));
  }
  
  if (grams1.size === 0 || grams2.size === 0) return 0;
  
  let intersection = 0;
  for (const gram of grams1) {
    if (grams2.has(gram)) intersection++;
  }
  
  return (intersection / (grams1.size + grams2.size - intersection)) * 100;
}

// ============ 主查重函数 ============

export async function checkWithDatabases(
  text: string,
  options: {
    enableSemanticScholar?: boolean;
    enableArxiv?: boolean;
    enableOpenAlex?: boolean;
    maxResults?: number;
  } = {}
): Promise<DatabaseCheckResult> {
  const {
    enableSemanticScholar = true,
    enableArxiv = true,
    enableOpenAlex = true,
    maxResults = 5,
  } = options;

  const result: DatabaseCheckResult = {
    totalMatches: 0,
    matches: [],
    searchedDatabases: [],
    errors: [],
  };

  // 提取搜索关键词
  const keySentences = extractKeySentences(text, 5);
  const keywords = extractKeywords(text);
  
  // 构建搜索查询
  const searchQueries: string[] = [];
  
  // 用关键词构建查询
  if (keywords.length >= 3) {
    searchQueries.push(keywords.slice(0, 5).join(' '));
  }
  
  // 用关键句构建查询（取前50字）
  for (const sentence of keySentences.slice(0, 3)) {
    const shortQuery = sentence.substring(0, 80);
    if (shortQuery.length > 20) {
      searchQueries.push(shortQuery);
    }
  }

  if (searchQueries.length === 0) {
    result.errors.push('未能提取到有效的搜索关键词');
    return result;
  }

  // 并发搜索各数据库
  const searchPromises: Promise<{ source: string; matches: DatabaseMatch[] }>[] = [];

  for (const query of searchQueries.slice(0, 2)) { // 限制查询数量避免超时
    if (enableSemanticScholar) {
      searchPromises.push(
        searchSemanticScholar(query, maxResults)
          .then(matches => ({ source: 'semantic-scholar', matches }))
          .catch(err => {
            result.errors.push(`Semantic Scholar: ${err.message}`);
            return { source: 'semantic-scholar', matches: [] };
          })
      );
    }

    if (enableArxiv) {
      searchPromises.push(
        searchArxiv(query, maxResults)
          .then(matches => ({ source: 'arxiv', matches }))
          .catch(err => {
            result.errors.push(`arXiv: ${err.message}`);
            return { source: 'arxiv', matches: [] };
          })
      );
    }

    if (enableOpenAlex) {
      searchPromises.push(
        searchOpenAlex(query, maxResults)
          .then(matches => ({ source: 'openalex', matches }))
          .catch(err => {
            result.errors.push(`OpenAlex: ${err.message}`);
            return { source: 'openalex', matches: [] };
          })
      );
    }
  }

  const allResults = await Promise.all(searchPromises);

  // 合并结果
  const seenTitles = new Set<string>();
  
  for (const { source, matches } of allResults) {
    if (!result.searchedDatabases.includes(source)) {
      result.searchedDatabases.push(source);
    }

    for (const match of matches) {
      // 去重
      const titleKey = match.title.toLowerCase().replace(/\s+/g, '');
      if (seenTitles.has(titleKey)) continue;
      seenTitles.add(titleKey);

      // 计算与原文的相似度
      const similarity = Math.max(
        ...keySentences.map(sentence => 
          calculateSimilarity(sentence, match.abstract || match.title)
        ),
        calculateSimilarity(text.substring(0, 500), match.abstract || match.title)
      );

      match.similarity = Math.round(similarity);

      // 找出匹配的句子
      for (const sentence of keySentences) {
        const sim = calculateSimilarity(sentence, match.abstract || '');
        if (sim > 20) {
          match.matchedSentences.push(sentence);
        }
      }

      result.matches.push(match);
    }
  }

  // 按相似度排序
  result.matches.sort((a, b) => b.similarity - a.similarity);
  
  // 只保留最相关的结果
  result.matches = result.matches.slice(0, 15);
  result.totalMatches = result.matches.length;

  return result;
}
