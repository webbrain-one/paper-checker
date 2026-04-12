// 论文查重 & AI检测核心引擎

export interface AnalyzeResult {
  totalChars: number;
  plagiarism: {
    overallRate: number; // 0-100
    segments: PlagiarismSegment[];
  };
  aiDetection: {
    overallRate: number; // 0-100
    sentences: AISentence[];
  };
  summary: {
    riskLevel: 'low' | 'medium' | 'high';
    suggestions: string[];
  };
}

export interface PlagiarismSegment {
  text: string;
  startIndex: number;
  endIndex: number;
  similarity: number; // 0-100
  matchedWith?: string;
}

export interface AISentence {
  text: string;
  startIndex: number;
  endIndex: number;
  aiProbability: number; // 0-100
  reasons: string[];
}

// ============ 文本预处理 ============

/** 分句：支持中英文标点 */
export function splitSentences(text: string): string[] {
  // 按中英文句号、问号、感叹号、分号分句
  const raw = text
    .replace(/([。！？；\n])/g, '$1|SPLIT|')
    .split('|SPLIT|')
    .map(s => s.trim())
    .filter(s => s.length > 0);

  // 合并过短的句子
  const merged: string[] = [];
  for (const s of raw) {
    if (merged.length > 0 && s.length < 10 && !/[。！？；]$/.test(s)) {
      merged[merged.length - 1] += s;
    } else {
      merged.push(s);
    }
  }
  return merged;
}

/** 分段 */
export function splitParagraphs(text: string): string[] {
  return text
    .split(/\n\s*\n/)
    .map(p => p.trim())
    .filter(p => p.length > 0);
}

/** 生成 n-gram */
function getNGrams(text: string, n: number): Set<string> {
  const normalized = text.replace(/\s+/g, '');
  const grams = new Set<string>();
  for (let i = 0; i <= normalized.length - n; i++) {
    grams.add(normalized.substring(i, i + n));
  }
  return grams;
}

/** 计算两个集合的 Jaccard 相似度 */
function jaccardSimilarity(setA: Set<string>, setB: Set<string>): number {
  if (setA.size === 0 && setB.size === 0) return 0;
  let intersection = 0;
  for (const item of setA) {
    if (setB.has(item)) intersection++;
  }
  return (intersection / (setA.size + setB.size - intersection)) * 100;
}

/** 编辑距离归一化相似度 */
function normalizedEditDistance(a: string, b: string): number {
  if (a.length === 0 || b.length === 0) return 0;
  const maxLen = Math.max(a.length, b.length);
  if (maxLen > 500) {
    // 长文本采样比较，避免 O(n*m) 过慢
    a = a.substring(0, 500);
    b = b.substring(0, 500);
  }
  
  const m = a.length;
  const n = b.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
  
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      dp[i][j] = a[i - 1] === b[j - 1]
        ? dp[i - 1][j - 1]
        : 1 + Math.min(dp[i - 1][j], dp[i][j - 1], dp[i - 1][j - 1]);
    }
  }
  
  return ((maxLen - dp[m][n]) / maxLen) * 100;
}

// ============ 重复率检测 ============

/** 段落间互相比较，检测自我重复 */
function detectSelfPlagiarism(paragraphs: string[]): PlagiarismSegment[] {
  const segments: PlagiarismSegment[] = [];
  const nGramSize = 3; // 使用 3-gram（中文字符级别）

  for (let i = 0; i < paragraphs.length; i++) {
    for (let j = i + 1; j < paragraphs.length; j++) {
      const gramsA = getNGrams(paragraphs[i], nGramSize);
      const gramsB = getNGrams(paragraphs[j], nGramSize);
      const similarity = jaccardSimilarity(gramsA, gramsB);

      if (similarity > 30) {
        segments.push({
          text: paragraphs[i].substring(0, 100) + (paragraphs[i].length > 100 ? '...' : ''),
          startIndex: 0,
          endIndex: paragraphs[i].length,
          similarity: Math.round(similarity),
          matchedWith: paragraphs[j].substring(0, 80) + '...',
        });
      }
    }
  }
  return segments;
}

/** 句子级相似度检测（模拟与常见论文库比对） */
function detectSentenceSimilarity(sentences: string[]): PlagiarismSegment[] {
  const segments: PlagiarismSegment[] = [];

  // 常见学术句式模板（模拟数据库）
  const commonAcademicPhrases = [
    '随着社会经济的发展',
    '在当今社会中',
    '本文主要研究',
    '通过实验分析表明',
    '研究结果表明',
    '综上所述',
    '因此可以得出结论',
    '在一定程度上',
    '具有重要的理论意义和实践价值',
    '为后续研究提供了参考',
    '从宏观角度来看',
    '基于以上分析',
    'According to the research',
    'The results show that',
    'In conclusion',
    'This paper focuses on',
    'It is widely acknowledged that',
    'Based on the above analysis',
    'has important theoretical and practical significance',
    'provides a reference for subsequent research',
  ];

  for (const sentence of sentences) {
    if (sentence.length < 15) continue;

    let maxSim = 0;
    let matchedPhrase = '';

    for (const phrase of commonAcademicPhrases) {
      const sim = normalizedEditDistance(sentence, phrase);
      // 也检查包含关系
      if (sentence.includes(phrase)) {
        maxSim = Math.max(maxSim, 85);
        matchedPhrase = phrase;
      }
    }

    // 检查是否过于模式化
    const patternScore = calculatePatternScore(sentence);
    const finalScore = Math.max(maxSim, patternScore);

    if (finalScore > 25) {
      segments.push({
        text: sentence,
        startIndex: 0,
        endIndex: sentence.length,
        similarity: Math.round(finalScore),
        matchedWith: matchedPhrase || '常见学术句式',
      });
    }
  }
  return segments;
}

/** 计算文本模式化程度 */
function calculatePatternScore(text: string): number {
  let score = 0;
  const patterns = [
    { regex: /随着.*的发展/, weight: 15 },
    { regex: /在.*中.*起.*作用/, weight: 12 },
    { regex: /具有.*意义/, weight: 10 },
    { regex: /通过.*方法/, weight: 8 },
    { regex: /Based on.*/i, weight: 10 },
    { regex: /The results (show|indicate|suggest)/i, weight: 12 },
    { regex: /It is (widely |generally )?(known|acknowledged|recognized)/i, weight: 15 },
    { regex: /play(s|ed)? an? .* role/i, weight: 10 },
  ];

  for (const { regex, weight } of patterns) {
    if (regex.test(text)) {
      score += weight;
    }
  }

  // 连续使用多个"的"字也是模式化特征
  const deCount = (text.match(/的/g) || []).length;
  if (deCount > text.length * 0.15) score += 10;

  return Math.min(score, 100);
}

// ============ AI 检测 ============

/** 计算困惑度代理指标 (Perplexity Proxy) */
function calculatePerplexityProxy(text: string): number {
  // 基于多个文本特征的综合评分
  const features = {
    // 1. 词汇丰富度 (Type-Token Ratio)
    vocabularyRichness: calculateTTR(text),
    
    // 2. 句长方差
    sentenceLengthVariance: calculateSentenceLengthVariance(text),
    
    // 3. 连接词使用频率（AI倾向于过度使用连接词）
    connectorDensity: calculateConnectorDensity(text),
    
    // 4. 标点符号使用规律性
    punctuationRegularity: calculatePunctuationRegularity(text),
    
    // 5. 重复模式
    repetitionScore: calculateRepetitionScore(text),
    
    // 6. 复杂度一致性（AI文本往往过于一致）
    complexityConsistency: calculateComplexityConsistency(text),
  };

  // 加权综合评分
  const weights = {
    vocabularyRichness: 0.15,
    sentenceLengthVariance: 0.20,
    connectorDensity: 0.20,
    punctuationRegularity: 0.15,
    repetitionScore: 0.15,
    complexityConsistency: 0.15,
  };

  // 各特征值映射到 AI 概率贡献
  const aiContributions = {
    vocabularyRichness: Math.max(0, 100 - features.vocabularyRichness * 200), // TTR 越低越可能是AI
    sentenceLengthVariance: Math.max(0, 100 - features.sentenceLengthVariance * 5), // 方差越小越可能是AI
    connectorDensity: Math.min(100, features.connectorDensity * 500), // 连接词越多越可能是AI
    punctuationRegularity: features.punctuationRegularity, // 越规律越可能是AI
    repetitionScore: features.repetitionScore, // 重复越多越可能是AI
    complexityConsistency: features.complexityConsistency, // 越一致越可能是AI
  };

  let totalScore = 0;
  let totalWeight = 0;
  for (const [key, weight] of Object.entries(weights)) {
    totalScore += aiContributions[key as keyof typeof aiContributions] * weight;
    totalWeight += weight;
  }

  return Math.min(100, Math.max(0, totalScore / totalWeight));
}

/** Type-Token Ratio */
function calculateTTR(text: string): number {
  const chars = text.replace(/\s/g, '');
  if (chars.length === 0) return 0;
  const uniqueChars = new Set(chars);
  return uniqueChars.size / chars.length;
}

/** 句长方差 */
function calculateSentenceLengthVariance(text: string): number {
  const sentences = splitSentences(text);
  if (sentences.length < 2) return 50;
  const lengths = sentences.map(s => s.length);
  const mean = lengths.reduce((a, b) => a + b, 0) / lengths.length;
  const variance = lengths.reduce((sum, l) => sum + Math.pow(l - mean, 2), 0) / lengths.length;
  return variance;
}

/** 连接词密度 */
function calculateConnectorDensity(text: string): number {
  const connectors = [
    '此外', '另外', '同时', '然而', '因此', '所以', '总之', '综上',
    '首先', '其次', '最后', '一方面', '另一方面', '除此之外',
    'Furthermore', 'Moreover', 'Additionally', 'However', 'Therefore',
    'Consequently', 'Nevertheless', 'In addition', 'On the other hand',
    'Additionally', 'Subsequently', 'Furthermoremore',
  ];
  
  let count = 0;
  for (const c of connectors) {
    const regex = new RegExp(c, 'gi');
    const matches = text.match(regex);
    if (matches) count += matches.length;
  }
  
  const charCount = text.replace(/\s/g, '').length;
  return charCount > 0 ? count / charCount : 0;
}

/** 标点规律性 */
function calculatePunctuationRegularity(text: string): number {
  const punctPositions: number[] = [];
  for (let i = 0; i < text.length; i++) {
    if ('。！？，；：.!?,;:'.includes(text[i])) {
      punctPositions.push(i);
    }
  }
  
  if (punctPositions.length < 3) return 30;
  
  const gaps: number[] = [];
  for (let i = 1; i < punctPositions.length; i++) {
    gaps.push(punctPositions[i] - punctPositions[i - 1]);
  }
  
  const mean = gaps.reduce((a, b) => a + b, 0) / gaps.length;
  const variance = gaps.reduce((sum, g) => sum + Math.pow(g - mean, 2), 0) / gaps.length;
  const stdDev = Math.sqrt(variance);
  const cv = mean > 0 ? stdDev / mean : 1; // 变异系数
  
  // 变异系数越小，标点越规律，越可能是AI
  return Math.max(0, Math.min(100, 100 - cv * 100));
}

/** 重复模式分数 */
function calculateRepetitionScore(text: string): number {
  const sentences = splitSentences(text);
  if (sentences.length < 3) return 20;
  
  // 检查句首模式
  const starters = sentences.map(s => s.substring(0, 6));
  const uniqueStarters = new Set(starters);
  const starterDiversity = uniqueStarters.size / starters.length;
  
  // 检查句式结构重复
  const structures = sentences.map(s => {
    return s
      .replace(/[a-zA-Z\u4e00-\u9fff]/g, 'X')
      .replace(/[0-9]/g, 'N')
      .substring(0, 20);
  });
  const uniqueStructures = new Set(structures);
  const structureDiversity = uniqueStructures.size / structures.length;
  
  return Math.max(0, Math.min(100, 100 - ((starterDiversity + structureDiversity) / 2) * 100));
}

/** 复杂度一致性 */
function calculateComplexityConsistency(text: string): number {
  const sentences = splitSentences(text);
  if (sentences.length < 3) return 30;
  
  const complexities = sentences.map(s => {
    const len = s.length;
    const uniqueChars = new Set(s.replace(/\s/g, '')).size;
    return len > 0 ? uniqueChars / len : 0;
  });
  
  const mean = complexities.reduce((a, b) => a + b, 0) / complexities.length;
  const variance = complexities.reduce((sum, c) => sum + Math.pow(c - mean, 2), 0) / complexities.length;
  
  // 方差越小，复杂度越一致，越可能是AI
  return Math.max(0, Math.min(100, 100 - variance * 10000));
}

/** 句子级 AI 检测 */
function detectAISentences(sentences: string[]): AISentence[] {
  const results: AISentence[] = [];

  for (const sentence of sentences) {
    if (sentence.length < 10) continue;

    const reasons: string[] = [];
    let aiScore = 0;

    // 检查 AI 典型特征
    const aiPatterns = [
      { pattern: /^(值得注意的是|需要指出的是|可以认为|不难发现)/, score: 25, reason: '使用AI常见引导语' },
      { pattern: /^(It is worth noting|It should be pointed out|It can be argued)/i, score: 25, reason: '使用AI常见引导语' },
      { pattern: /(在.*方面.*发挥.*作用)/, score: 15, reason: '句式过于工整' },
      { pattern: /(plays? a.*role in)/i, score: 15, reason: '句式过于工整' },
      { pattern: /^(综上|总之|总而言之|总的来说)/, score: 10, reason: '使用总结性套话' },
      { pattern: /(具有.*的重要意义)/, score: 15, reason: '过度修饰' },
      { pattern: /(不仅.*而且.*还)/, score: 10, reason: '递进句式过于标准' },
      { pattern: /(not only.*but also)/i, score: 10, reason: '递进句式过于标准' },
    ];

    for (const { pattern, score, reason } of aiPatterns) {
      if (pattern.test(sentence)) {
        aiScore += score;
        reasons.push(reason);
      }
    }

    // 句子长度异常均匀
    if (sentence.length > 40 && sentence.length < 60) {
      aiScore += 5;
      if (!reasons.includes('句长集中在典型区间')) {
        reasons.push('句长集中在典型区间');
      }
    }

    // 全文复杂度检查
    const complexity = calculatePerplexityProxy(sentence);
    aiScore += complexity * 0.3;

    aiScore = Math.min(100, Math.max(0, aiScore));

    if (aiScore > 20) {
      results.push({
        text: sentence,
        startIndex: 0,
        endIndex: sentence.length,
        aiProbability: Math.round(aiScore),
        reasons: reasons.length > 0 ? reasons : ['综合文本特征分析'],
      });
    }
  }

  return results;
}

// ============ 主分析函数 ============

export function analyzePaper(text: string): AnalyzeResult {
  const cleanText = text.trim();
  const totalChars = cleanText.replace(/\s/g, '').length;

  // 分段
  const paragraphs = splitParagraphs(cleanText);
  
  // 分句
  const sentences = splitSentences(cleanText);

  // 重复率检测
  const selfPlagiarism = detectSelfPlagiarism(paragraphs);
  const sentenceSimilarity = detectSentenceSimilarity(sentences);
  const allPlagiarismSegments = [...selfPlagiarism, ...sentenceSimilarity];

  // 计算总体重复率
  let plagiarismRate = 0;
  if (allPlagiarismSegments.length > 0) {
    const totalSimilarity = allPlagiarismSegments.reduce((sum, s) => sum + s.similarity, 0);
    plagiarismRate = Math.min(100, Math.round(totalSimilarity / allPlagiarismSegments.length));
    // 加权：重复段落越多，整体重复率越高
    const segmentRatio = allPlagiarismSegments.length / Math.max(1, paragraphs.length);
    plagiarismRate = Math.round(plagiarismRate * (0.5 + segmentRatio * 0.5));
  }

  // AI 检测
  const aiSentences = detectAISentences(sentences);
  const overallAIScore = calculatePerplexityProxy(cleanText);
  
  // 综合AI率：特征分析占60%，句子级检测占40%
  const sentenceAIAvg = aiSentences.length > 0
    ? aiSentences.reduce((sum, s) => sum + s.aiProbability, 0) / aiSentences.length
    : 0;
  const finalAIRate = Math.round(overallAIScore * 0.6 + sentenceAIAvg * 0.4);

  // 风险评估
  let riskLevel: 'low' | 'medium' | 'high' = 'low';
  if (plagiarismRate > 30 || finalAIRate > 50) riskLevel = 'high';
  else if (plagiarismRate > 15 || finalAIRate > 30) riskLevel = 'medium';

  // 生成建议
  const suggestions: string[] = [];
  if (plagiarismRate > 20) {
    suggestions.push('重复率偏高，建议对高相似段落进行改写');
  }
  if (finalAIRate > 30) {
    suggestions.push('AI检测率偏高，建议增加个人表达和独特论述');
  }
  if (aiSentences.length > 3) {
    suggestions.push(`发现 ${aiSentences.length} 个疑似AI生成的句子，建议逐一修改`);
  }
  if (suggestions.length === 0) {
    suggestions.push('文本质量良好，未发现明显问题');
  }

  return {
    totalChars,
    plagiarism: {
      overallRate: plagiarismRate,
      segments: allPlagiarismSegments,
    },
    aiDetection: {
      overallRate: finalAIRate,
      sentences: aiSentences,
    },
    summary: {
      riskLevel,
      suggestions,
    },
  };
}
