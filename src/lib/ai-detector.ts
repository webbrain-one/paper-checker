// 增强版 AI 检测引擎
// 综合多种检测方法：困惑度、突发性、词汇分析、句法分析、语义连贯性

export interface AIDetectionResult {
  overallScore: number;        // 0-100, 越高越可能是 AI
  confidence: 'high' | 'medium' | 'low';
  breakdown: {
    perplexity: number;        // 困惑度分数
    burstiness: number;        // 突发性分数
    vocabulary: number;        // 词汇分析分数
    syntactic: number;         // 句法分析分数
    patterns: number;          // 模式匹配分数
    coherence: number;         // 语义连贯性分数
  };
  suspiciousSentences: SuspiciousSentence[];
  humanSignals: string[];      // 人类特征
  aiSignals: string[];         // AI 特征
}

export interface SuspiciousSentence {
  text: string;
  score: number;
  reasons: string[];
}

// ============ 核心检测函数 ============

export function detectAIText(text: string): AIDetectionResult {
  const cleanText = text.trim();
  const sentences = splitSentences(cleanText);
  const words = tokenize(cleanText);
  
  if (sentences.length < 3 || words.length < 50) {
    return {
      overallScore: 0,
      confidence: 'low',
      breakdown: { perplexity: 0, burstiness: 0, vocabulary: 0, syntactic: 0, patterns: 0, coherence: 0 },
      suspiciousSentences: [],
      humanSignals: ['文本太短，无法准确检测'],
      aiSignals: [],
    };
  }
  
  // 各维度检测
  const perplexityScore = calculatePerplexityScore(cleanText, words);
  const burstinessScore = calculateBurstinessScore(sentences);
  const vocabularyScore = calculateVocabularyScore(words, sentences);
  const syntacticScore = calculateSyntacticScore(sentences);
  const patternsScore = calculatePatternsScore(cleanText, sentences);
  const coherenceScore = calculateCoherenceScore(sentences);
  
  // 加权综合
  const weights = {
    perplexity: 0.20,
    burstiness: 0.20,
    vocabulary: 0.15,
    syntactic: 0.15,
    patterns: 0.15,
    coherence: 0.15,
  };
  
  const overallScore = Math.round(
    perplexityScore * weights.perplexity +
    burstinessScore * weights.burstiness +
    vocabularyScore * weights.vocabulary +
    syntacticScore * weights.syntactic +
    patternsScore * weights.patterns +
    coherenceScore * weights.coherence
  );
  
  // 置信度
  let confidence: 'high' | 'medium' | 'low' = 'medium';
  if (overallScore > 70 || overallScore < 30) confidence = 'high';
  if (overallScore > 40 && overallScore < 60) confidence = 'low';
  
  // 检测可疑句子
  const suspiciousSentences = detectSuspiciousSentences(sentences);
  
  // 特征分析
  const { humanSignals, aiSignals } = analyzeSignals(
    perplexityScore, burstinessScore, vocabularyScore,
    syntacticScore, patternsScore, coherenceScore
  );
  
  return {
    overallScore,
    confidence,
    breakdown: {
      perplexity: Math.round(perplexityScore),
      burstiness: Math.round(burstinessScore),
      vocabulary: Math.round(vocabularyScore),
      syntactic: Math.round(syntacticScore),
      patterns: Math.round(patternsScore),
      coherence: Math.round(coherenceScore),
    },
    suspiciousSentences,
    humanSignals,
    aiSignals,
  };
}

// ============ 文本预处理 ============

function splitSentences(text: string): string[] {
  // 中英文分句
  const raw = text
    .replace(/([。！？；\n])/g, '$1|SPLIT|')
    .replace(/([.!?])\s+/g, '$1|SPLIT|')
    .split('|SPLIT|')
    .map(s => s.trim())
    .filter(s => s.length > 5);
  
  // 合并过短的句子
  const merged: string[] = [];
  for (const s of raw) {
    if (merged.length > 0 && s.length < 10 && !/[。！？；.!?]$/.test(s)) {
      merged[merged.length - 1] += s;
    } else {
      merged.push(s);
    }
  }
  return merged;
}

function tokenize(text: string): string[] {
  // 中文按字分词，英文按空格分词
  const chineseChars = text.match(/[\u4e00-\u9fff]/g) || [];
  const englishWords = text.match(/[a-zA-Z]+/g) || [];
  return [...chineseChars, ...englishWords.map(w => w.toLowerCase())];
}

// ============ 1. 困惑度分析 ============

function calculatePerplexityScore(text: string, words: string[]): number {
  // 使用字符级 n-gram 模型估算困惑度
  // AI 文本困惑度更低（更可预测）
  
  const bigramCounts: Map<string, number> = new Map();
  const unigramCounts: Map<string, number> = new Map();
  
  // 统计 n-gram 频率
  for (let i = 0; i < words.length - 1; i++) {
    const bigram = words[i] + '|' + words[i + 1];
    bigramCounts.set(bigram, (bigramCounts.get(bigram) || 0) + 1);
    unigramCounts.set(words[i], (unigramCounts.get(words[i]) || 0) + 1);
  }
  
  // 计算平均条件概率（困惑度代理）
  let totalLogProb = 0;
  let count = 0;
  
  for (let i = 1; i < words.length; i++) {
    const bigram = words[i - 1] + '|' + words[i];
    const bigramFreq = bigramCounts.get(bigram) || 0;
    const unigramFreq = unigramCounts.get(words[i - 1]) || 1;
    
    const prob = Math.max(bigramFreq / unigramFreq, 0.0001);
    totalLogProb += Math.log2(prob);
    count++;
  }
  
  const avgLogProb = totalLogProb / Math.max(count, 1);
  const perplexity = Math.pow(2, -avgLogProb);
  
  // 归一化到 0-100（困惑度越低，AI 概率越高）
  // 典型人类文本困惑度：50-200
  // 典型 AI 文本困惑度：20-80
  const score = Math.max(0, Math.min(100, 100 - (perplexity - 20) * 1.5));
  
  return score;
}

// ============ 2. 突发性分析 ============

function calculateBurstinessScore(sentences: string[]): number {
  // 人类文本更"突发"：句长和复杂度变化大
  // AI 文本更均匀：句长和复杂度变化小
  
  if (sentences.length < 3) return 50;
  
  // 句长变异系数
  const lengths = sentences.map(s => s.length);
  const lengthCV = calculateCV(lengths);
  
  // 句子复杂度变异（用唯一字符数衡量）
  const complexities = sentences.map(s => {
    const uniqueChars = new Set(s.replace(/\s/g, '')).size;
    return uniqueChars / Math.max(s.length, 1);
  });
  const complexityCV = calculateCV(complexities);
  
  // 词汇多样性变化
  const wordDiversities = sentences.map(s => {
    const words = s.match(/[\u4e00-\u9fff]|[a-zA-Z]+/g) || [];
    const uniqueWords = new Set(words.map(w => w.toLowerCase()));
    return words.length > 0 ? uniqueWords.size / words.length : 0;
  });
  const diversityCV = calculateCV(wordDiversities);
  
  // 综合突发性（CV 越大，越像人类）
  const avgCV = (lengthCV + complexityCV + diversityCV) / 3;
  
  // 归一化（CV 通常在 0.1-0.5 之间）
  const score = Math.max(0, Math.min(100, 100 - avgCV * 200));
  
  return score;
}

function calculateCV(values: number[]): number {
  if (values.length < 2) return 0;
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  if (mean === 0) return 0;
  const variance = values.reduce((sum, v) => sum + Math.pow(v - mean, 2), 0) / values.length;
  return Math.sqrt(variance) / mean;
}

// ============ 3. 词汇分析 ============

function calculateVocabularyScore(words: string[], sentences: string[]): number {
  // Type-Token Ratio (TTR)
  const uniqueWords = new Set(words);
  const ttr = uniqueWords.size / Math.max(words.length, 1);
  
  // Hapax Legomena 比例（只出现一次的词）
  const wordFreq: Map<string, number> = new Map();
  for (const w of words) {
    wordFreq.set(w, (wordFreq.get(w) || 0) + 1);
  }
  const hapaxCount = Array.from(wordFreq.values()).filter(f => f === 1).length;
  const hapaxRatio = hapaxCount / Math.max(uniqueWords.size, 1);
  
  // 词汇增长率（随着文本长度增加，新词出现的速度）
  const halfPoint = Math.floor(words.length / 2);
  const firstHalf = new Set(words.slice(0, halfPoint));
  const secondHalf = new Set(words.slice(halfPoint));
  const newWordRatio = Array.from(secondHalf).filter(w => !firstHalf.has(w)).length / Math.max(secondHalf.size, 1);
  
  // 综合评分
  // 人类文本：TTR 更高，hapax 比例更高，新词增长率更高
  // AI 文本：TTR 较低，词汇重复率高
  
  const ttrScore = Math.max(0, Math.min(100, ttr * 300)); // TTR 通常 0.2-0.5
  const hapaxScore = Math.max(0, Math.min(100, hapaxRatio * 150)); // hapax 通常 0.4-0.7
  const newWordScore = Math.max(0, Math.min(100, newWordRatio * 200));
  
  // AI 分数 = 100 - 人类特征分数
  const humanScore = (ttrScore + hapaxScore + newWordScore) / 3;
  return 100 - humanScore;
}

// ============ 4. 句法分析 ============

function calculateSyntacticScore(sentences: string[]): number {
  // 分析句子结构多样性
  
  // 句首模式
  const starters = sentences.map(s => {
    const first2 = s.substring(0, 2);
    return first2;
  });
  const uniqueStarters = new Set(starters);
  const starterDiversity = uniqueStarters.size / Math.max(starters.length, 1);
  
  // 句式结构（用字符类型模式表示）
  const structures = sentences.map(s => {
    return s
      .replace(/[\u4e00-\u9fff]/g, 'C') // 中文
      .replace(/[a-zA-Z]/g, 'E')         // 英文
      .replace(/[0-9]/g, 'N')             // 数字
      .replace(/[，。！？；：,.\!?;:]/g, 'P') // 标点
      .replace(/\s/g, '')
      .substring(0, 15);
  });
  const uniqueStructures = new Set(structures);
  const structureDiversity = uniqueStructures.size / Math.max(structures.length, 1);
  
  // 句长分布
  const lengths = sentences.map(s => s.length);
  const shortCount = lengths.filter(l => l < 15).length;
  const mediumCount = lengths.filter(l => l >= 15 && l < 40).length;
  const longCount = lengths.filter(l => l >= 40).length;
  const total = lengths.length;
  
  // 人类文本句长分布更均匀，AI 文本句长分布更集中
  const lengthDistributionEntropy = -(
    (shortCount/total) * Math.log2(Math.max(shortCount/total, 0.01)) +
    (mediumCount/total) * Math.log2(Math.max(mediumCount/total, 0.01)) +
    (longCount/total) * Math.log2(Math.max(longCount/total, 0.01))
  );
  
  // 综合评分
  const diversityScore = (starterDiversity + structureDiversity) / 2;
  const entropyScore = Math.min(1, lengthDistributionEntropy / 1.5); // 最大熵约 1.5
  
  // 人类特征分数
  const humanScore = (diversityScore * 100 + entropyScore * 100) / 2;
  
  return 100 - humanScore;
}

// ============ 5. 模式匹配 ============

function calculatePatternsScore(text: string, sentences: string[]): number {
  // AI 常用模式检测
  
  const aiPatterns = [
    // 中文 AI 套话
    { pattern: /值得注意的是/g, weight: 25 },
    { pattern: /需要指出的是/g, weight: 25 },
    { pattern: /不难发现/g, weight: 20 },
    { pattern: /不难看出/g, weight: 20 },
    { pattern: /由此可见/g, weight: 20 },
    { pattern: /综上所述/g, weight: 22 },
    { pattern: /总而言之/g, weight: 22 },
    { pattern: /换句话说/g, weight: 15 },
    { pattern: /具体而言/g, weight: 15 },
    { pattern: /简而言之/g, weight: 18 },
    { pattern: /在这种情况下/g, weight: 15 },
    { pattern: /与此同时/g, weight: 12 },
    { pattern: /引起了广泛关注/g, weight: 22 },
    { pattern: /成为研究热点/g, weight: 22 },
    { pattern: /取得了显著进展/g, weight: 20 },
    { pattern: /具有重要的.*意义/g, weight: 20 },
    { pattern: /为.*提供了.*参考/g, weight: 18 },
    { pattern: /随着.*的发展/g, weight: 18 },
    { pattern: /在当今.*中/g, weight: 18 },
    { pattern: /不仅.*而且.*还/g, weight: 15 },
    
    // 英文 AI 套话
    { pattern: /It is worth noting/gi, weight: 25 },
    { pattern: /It should be pointed out/gi, weight: 25 },
    { pattern: /It is widely (known|recognized|acknowledged)/gi, weight: 25 },
    { pattern: /plays? a.*role/gi, weight: 18 },
    { pattern: /In (conclusion|summary)/gi, weight: 20 },
    { pattern: /To (summarize|conclude)/gi, weight: 20 },
    { pattern: /Furthermore|Moreover|Additionally/gi, weight: 12 },
    { pattern: /It goes without saying/gi, weight: 25 },
    { pattern: /As we (all )?know/gi, weight: 22 },
    { pattern: /The rapid development/gi, weight: 18 },
    { pattern: /has become a.*topic/gi, weight: 18 },
  ];
  
  let totalScore = 0;
  let matchCount = 0;
  
  for (const { pattern, weight } of aiPatterns) {
    const matches = text.match(pattern);
    if (matches) {
      totalScore += weight * Math.min(matches.length, 3); // 每个模式最多计3次
      matchCount += matches.length;
    }
  }
  
  // 按文本长度归一化
  const textLength = text.length;
  const normalizedScore = totalScore / Math.max(textLength / 500, 1);
  
  // 转换到 0-100
  const score = Math.min(100, normalizedScore * 2);
  
  return score;
}

// ============ 6. 语义连贯性分析 ============

function calculateCoherenceScore(sentences: string[]): number {
  // AI 文本连贯性过高（过于平滑）
  // 人类文本有更多跳跃和不连贯
  
  if (sentences.length < 4) return 50;
  
  // 计算相邻句子的相似度
  const similarities: number[] = [];
  
  for (let i = 0; i < sentences.length - 1; i++) {
    const sim = calculateSentenceSimilarity(sentences[i], sentences[i + 1]);
    similarities.push(sim);
  }
  
  // 连贯性 = 平均相似度
  const avgSimilarity = similarities.reduce((a, b) => a + b, 0) / similarities.length;
  
  // 相似度方差（人类文本变化更大）
  const simCV = calculateCV(similarities);
  
  // AI 文本：相似度高且变化小
  // 人类文本：相似度适中且变化大
  const coherenceScore = avgSimilarity * 100;
  const varianceScore = 100 - simCV * 200;
  
  return (coherenceScore + varianceScore) / 2;
}

function calculateSentenceSimilarity(s1: string, s2: string): number {
  // 字符级 Jaccard 相似度
  const chars1 = new Set(s1.replace(/\s/g, ''));
  const chars2 = new Set(s2.replace(/\s/g, ''));
  
  let intersection = 0;
  for (const c of chars1) {
    if (chars2.has(c)) intersection++;
  }
  
  return intersection / (chars1.size + chars2.size - intersection);
}

// ============ 可疑句子检测 ============

function detectSuspiciousSentences(sentences: string[]): SuspiciousSentence[] {
  const results: SuspiciousSentence[] = [];
  
  const patterns = [
    { pattern: /^(值得注意的是|需要指出的是|不难发现|不难看出|由此可见)/, reason: 'AI 常用引导语', score: 35 },
    { pattern: /^(It is worth noting|It should be pointed out|Notably)/i, reason: 'AI 常用引导语', score: 35 },
    { pattern: /^(综上所述|总而言之|总之|简而言之)/, reason: '总结性套话', score: 30 },
    { pattern: /^(In conclusion|To summarize|In summary)/i, reason: '总结性套话', score: 30 },
    { pattern: /引起了广泛关注/, reason: 'AI 常用表达', score: 28 },
    { pattern: /成为研究热点/, reason: 'AI 常用表达', score: 28 },
    { pattern: /取得了显著进展/, reason: 'AI 常用表达', score: 25 },
    { pattern: /具有重要的.*意义/, reason: '过度修饰', score: 25 },
    { pattern: /It goes without saying/i, reason: 'AI 常用套话', score: 30 },
    { pattern: /As we (all )?know/i, reason: 'AI 常用套话', score: 28 },
  ];
  
  for (const sentence of sentences) {
    if (sentence.length < 10) continue;
    
    const reasons: string[] = [];
    let score = 0;
    
    for (const { pattern, reason, score: s } of patterns) {
      if (pattern.test(sentence)) {
        reasons.push(reason);
        score += s;
      }
    }
    
    // 句子长度异常
    if (sentence.length > 30 && sentence.length < 50) {
      score += 5;
    }
    
    // 综合 AI 概率
    const overallScore = Math.min(100, score);
    
    if (overallScore > 20) {
      results.push({
        text: sentence.substring(0, 100) + (sentence.length > 100 ? '...' : ''),
        score: overallScore,
        reasons,
      });
    }
  }
  
  return results.sort((a, b) => b.score - a.score).slice(0, 10);
}

// ============ 特征分析 ============

function analyzeSignals(
  perplexity: number, burstiness: number, vocabulary: number,
  syntactic: number, patterns: number, coherence: number
): { humanSignals: string[]; aiSignals: string[] } {
  const humanSignals: string[] = [];
  const aiSignals: string[] = [];
 
 if (perplexity < 40) aiSignals.push('文本可预测性高（困惑度低）');
 else humanSignals.push('文本可预测性正常（困惑度适中）');
 
 if (burstiness < 40) aiSignals.push('句式过于均匀（突发性低）');
 else humanSignals.push('句式变化丰富（突发性高）');
 
 if (vocabulary < 40) aiSignals.push('词汇重复率高');
 else humanSignals.push('词汇多样性好');
 
 if (syntactic < 40) aiSignals.push('句法结构单一');
 else humanSignals.push('句法结构多样');
 
 if (patterns > 60) aiSignals.push('检测到多个 AI 常用模式');
 else humanSignals.push('未发现明显 AI 模式');
 
 if (coherence > 70) aiSignals.push('连贯性异常高');
 else humanSignals.push('连贯性自然');
 
 return { humanSignals, aiSignals };
}
