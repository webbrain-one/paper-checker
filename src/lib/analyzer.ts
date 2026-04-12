// AI 检测核心引擎 - 增强版

export interface AnalyzeResult {
  totalChars: number;
  plagiarism: {
    overallRate: number;
    segments: PlagiarismSegment[];
  };
  aiDetection: {
    overallRate: number;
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
  similarity: number;
  matchedWith?: string;
}

export interface AISentence {
  text: string;
  startIndex: number;
  endIndex: number;
  aiProbability: number;
  reasons: string[];
}

// ============ 文本预处理 ============

export function splitSentences(text: string): string[] {
  const raw = text
    .replace(/([。！？；\n])/g, '$1|SPLIT|')
    .split('|SPLIT|')
    .map(s => s.trim())
    .filter(s => s.length > 0);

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

export function splitParagraphs(text: string): string[] {
  return text
    .split(/\n\s*\n/)
    .map(p => p.trim())
    .filter(p => p.length > 0);
}

function getNGrams(text: string, n: number): Set<string> {
  const normalized = text.replace(/\s+/g, '');
  const grams = new Set<string>();
  for (let i = 0; i <= normalized.length - n; i++) {
    grams.add(normalized.substring(i, i + n));
  }
  return grams;
}

function jaccardSimilarity(setA: Set<string>, setB: Set<string>): number {
  if (setA.size === 0 && setB.size === 0) return 0;
  let intersection = 0;
  for (const item of setA) {
    if (setB.has(item)) intersection++;
  }
  return (intersection / (setA.size + setB.size - intersection)) * 100;
}

function normalizedEditDistance(a: string, b: string): number {
  if (a.length === 0 || b.length === 0) return 0;
  const maxLen = Math.max(a.length, b.length);
  if (maxLen > 500) {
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

function detectSelfPlagiarism(paragraphs: string[]): PlagiarismSegment[] {
  const segments: PlagiarismSegment[] = [];
  const nGramSize = 3;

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

function detectSentenceSimilarity(sentences: string[]): PlagiarismSegment[] {
  const segments: PlagiarismSegment[] = [];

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
      if (sentence.includes(phrase)) {
        maxSim = Math.max(maxSim, 85);
        matchedPhrase = phrase;
      }
    }

    const patternScore = calculatePatternScore(sentence);
    const finalScore = Math.max(maxSim, patternScore);

    if (finalScore > 20) {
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

function calculatePatternScore(text: string): number {
  let score = 0;
  const patterns = [
    { regex: /随着.*的发展/, weight: 20 },
    { regex: /在.*中.*起.*作用/, weight: 15 },
    { regex: /具有.*意义/, weight: 12 },
    { regex: /通过.*方法/, weight: 10 },
    { regex: /Based on.*/i, weight: 12 },
    { regex: /The results (show|indicate|suggest)/i, weight: 15 },
    { regex: /It is (widely |generally )?(known|acknowledged|recognized)/i, weight: 18 },
    { regex: /play(s|ed)? an? .* role/i, weight: 12 },
    { regex: /近年来/, weight: 10 },
    { regex: /引起了广泛关注/, weight: 15 },
    { regex: /成为研究热点/, weight: 15 },
    { regex: /取得了显著进展/, weight: 15 },
  ];

  for (const { regex, weight } of patterns) {
    if (regex.test(text)) {
      score += weight;
    }
  }

  const deCount = (text.match(/的/g) || []).length;
  if (deCount > text.length * 0.12) score += 15;

  return Math.min(score, 100);
}

// ============ AI 检测 - 增强版 ============

function calculatePerplexityProxy(text: string): number {
  const features = {
    vocabularyRichness: calculateTTR(text),
    sentenceLengthVariance: calculateSentenceLengthVariance(text),
    connectorDensity: calculateConnectorDensity(text),
    punctuationRegularity: calculatePunctuationRegularity(text),
    repetitionScore: calculateRepetitionScore(text),
    complexityConsistency: calculateComplexityConsistency(text),
    formulaPatternScore: calculateFormulaPatternScore(text),
    transitionDensity: calculateTransitionDensity(text),
  };

  // 调整后的权重和映射
  const aiContributions = {
    vocabularyRichness: Math.max(0, 80 - features.vocabularyRichness * 150),
    sentenceLengthVariance: Math.max(0, 90 - features.sentenceLengthVariance * 3),
    connectorDensity: Math.min(95, features.connectorDensity * 3000),
    punctuationRegularity: features.punctuationRegularity * 0.8,
    repetitionScore: features.repetitionScore * 0.9,
    complexityConsistency: features.complexityConsistency * 0.85,
    formulaPatternScore: features.formulaPatternScore,
    transitionDensity: Math.min(90, features.transitionDensity * 400),
  };

  const weights = {
    vocabularyRichness: 0.10,
    sentenceLengthVariance: 0.15,
    connectorDensity: 0.15,
    punctuationRegularity: 0.10,
    repetitionScore: 0.10,
    complexityConsistency: 0.10,
    formulaPatternScore: 0.15,
    transitionDensity: 0.15,
  };

  let totalScore = 0;
  let totalWeight = 0;
  for (const [key, weight] of Object.entries(weights)) {
    totalScore += aiContributions[key as keyof typeof aiContributions] * weight;
    totalWeight += weight;
  }

  return Math.min(100, Math.max(0, totalScore / totalWeight));
}

function calculateTTR(text: string): number {
  const chars = text.replace(/\s/g, '');
  if (chars.length === 0) return 0;
  const uniqueChars = new Set(chars);
  return uniqueChars.size / chars.length;
}

function calculateSentenceLengthVariance(text: string): number {
  const sentences = splitSentences(text);
  if (sentences.length < 2) return 50;
  const lengths = sentences.map(s => s.length);
  const mean = lengths.reduce((a, b) => a + b, 0) / lengths.length;
  const variance = lengths.reduce((sum, l) => sum + Math.pow(l - mean, 2), 0) / lengths.length;
  return variance;
}

function calculateConnectorDensity(text: string): number {
  // 扩展的连接词列表，包含更多 AI 常用词
  const connectors = [
    // 中文连接词
    '此外', '另外', '同时', '然而', '因此', '所以', '总之', '综上',
    '首先', '其次', '最后', '一方面', '另一方面', '除此之外',
    '值得注意的是', '需要指出的是', '可以认为', '不难发现',
    '换句话说', '具体而言', '简而言之', '换句话说',
    '由此可见', '由此可知', '综上所述', '总而言之',
    '与此同时', '与此同时', '相比之下', '相反地',
    '在这种情况下', '在这种背景下', '鉴于此', '基于此',
    // 英文连接词
    'Furthermore', 'Moreover', 'Additionally', 'However', 'Therefore',
    'Consequently', 'Nevertheless', 'In addition', 'On the other hand',
    'Additionally', 'Subsequently', 'Furthermoremore',
    'It is worth noting', 'It should be pointed out',
    'In conclusion', 'To summarize', 'In summary',
    'As a result', 'For instance', 'For example',
    'In other words', 'Specifically', 'In particular',
  ];
  
  let count = 0;
  for (const c of connectors) {
    const escaped = c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(escaped, 'gi');
    const matches = text.match(regex);
    if (matches) count += matches.length;
  }
  
  const charCount = text.replace(/\s/g, '').length;
  return charCount > 0 ? count / charCount : 0;
}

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
  const cv = mean > 0 ? stdDev / mean : 1;
  
  return Math.max(0, Math.min(100, 100 - cv * 80));
}

function calculateRepetitionScore(text: string): number {
  const sentences = splitSentences(text);
  if (sentences.length < 3) return 20;
  
  const starters = sentences.map(s => s.substring(0, 6));
  const uniqueStarters = new Set(starters);
  const starterDiversity = uniqueStarters.size / starters.length;
  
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
  
  return Math.max(0, Math.min(100, 100 - variance * 8000));
}

// 新增：公式化句式检测
function calculateFormulaPatternScore(text: string): number {
  const formulaPatterns = [
    // 中文公式化句式
    { pattern: /^随着.*的发展[，,]/i, score: 25 },
    { pattern: /在当今.*社会中/i, score: 20 },
    { pattern: /引起了广泛关注/i, score: 22 },
    { pattern: /成为研究热点/i, score: 22 },
    { pattern: /取得了显著.*进展/i, score: 20 },
    { pattern: /具有重要的.*意义/i, score: 18 },
    { pattern: /为.*提供了.*参考/i, score: 18 },
    { pattern: /从.*角度来看/i, score: 15 },
    { pattern: /基于.*分析/i, score: 15 },
    { pattern: /通过.*方法/i, score: 12 },
    { pattern: /研究表明/i, score: 15 },
    { pattern: /实验结果表明/i, score: 18 },
    { pattern: /综上所述/i, score: 20 },
    { pattern: /不难看出/i, score: 18 },
    { pattern: /由此可见/i, score: 18 },
    { pattern: /值得注意的是/i, score: 22 },
    { pattern: /需要指出的是/i, score: 22 },
    { pattern: /可以认为/i, score: 18 },
    { pattern: /换句话说/i, score: 15 },
    { pattern: /具体而言/i, score: 15 },
    // 英文公式化句式
    { pattern: /As we all know/i, score: 20 },
    { pattern: /It goes without saying/i, score: 22 },
    { pattern: /plays? a.*role/i, score: 18 },
    { pattern: /has become a.*topic/i, score: 20 },
    { pattern: /drawing.*attention/i, score: 18 },
    { pattern: /In recent years/i, score: 15 },
    { pattern: /The rapid development/i, score: 18 },
    { pattern: /It is widely recognized/i, score: 22 },
  ];

  let score = 0;
  for (const { pattern, score: s } of formulaPatterns) {
    if (pattern.test(text)) {
      score += s;
    }
  }

  return Math.min(100, score);
}

// 新增：过渡词密度
function calculateTransitionDensity(text: string): number {
  const transitions = [
    '然而', '但是', '不过', '尽管如此', '即便如此',
    '此外', '另外', '再者', '同时', '并且',
    '因此', '所以', '故而', '从而', '于是',
    '例如', '比如', '譬如', '以.*为例',
    '总之', '综上', '总而言之', '简而言之',
    '首先', '其次', '再次', '最后',
    '一方面', '另一方面', '相比之下',
    'However', 'Nevertheless', 'Nonetheless',
    'Furthermore', 'Moreover', 'Additionally',
    'Therefore', 'Consequently', 'Thus',
    'For example', 'For instance',
    'In conclusion', 'To summarize',
  ];

  let count = 0;
  const sentences = splitSentences(text);
  
  for (const sentence of sentences) {
    for (const t of transitions) {
      if (new RegExp(t, 'i').test(sentence)) {
        count++;
        break; // 每句只计一次
      }
    }
  }

  return sentences.length > 0 ? count / sentences.length : 0;
}

// ============ 句子级 AI 检测 ============

function detectAISentences(sentences: string[]): AISentence[] {
  const results: AISentence[] = [];

  for (const sentence of sentences) {
    if (sentence.length < 10) continue;

    const reasons: string[] = [];
    let aiScore = 0;

    const aiPatterns = [
      { pattern: /^(值得注意的是|需要指出的是|可以认为|不难发现|不难看出|由此可见)/, score: 35, reason: '使用AI常见引导语' },
      { pattern: /^(It is worth noting|It should be pointed out|It can be argued|Notably)/i, score: 35, reason: '使用AI常见引导语' },
      { pattern: /(在.*方面.*发挥.*作用)/, score: 25, reason: '句式过于工整' },
      { pattern: /(plays? a.*role in)/i, score: 25, reason: '句式过于工整' },
      { pattern: /^(综上|总之|总而言之|总的来说|简而言之)/, score: 25, reason: '使用总结性套话' },
      { pattern: /(具有.*的重要意义)/, score: 25, reason: '过度修饰' },
      { pattern: /(不仅.*而且.*还)/, score: 20, reason: '递进句式过于标准' },
      { pattern: /(not only.*but also)/i, score: 20, reason: '递进句式过于标准' },
      { pattern: /引起了广泛关注/, score: 28, reason: 'AI常用句式' },
      { pattern: /成为研究热点/, score: 28, reason: 'AI常用句式' },
      { pattern: /取得了显著进展/, score: 25, reason: 'AI常用句式' },
      { pattern: /随着.*的发展/, score: 22, reason: 'AI常用开头' },
      { pattern: /在当今.*中/, score: 22, reason: 'AI常用开头' },
      { pattern: /As we all know/i, score: 30, reason: 'AI常用套话' },
      { pattern: /It goes without saying/i, score: 30, reason: 'AI常用套话' },
    ];

    for (const { pattern, score, reason } of aiPatterns) {
      if (pattern.test(sentence)) {
        aiScore += score;
        if (!reasons.includes(reason)) {
          reasons.push(reason);
        }
      }
    }

    // 句子长度检查
    if (sentence.length > 35 && sentence.length < 55) {
      aiScore += 8;
    }

    // 综合特征分析
    const complexity = calculatePerplexityProxy(sentence);
    aiScore += complexity * 0.4;

    aiScore = Math.min(100, Math.max(0, aiScore));

    if (aiScore > 15) {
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

  const paragraphs = splitParagraphs(cleanText);
  const sentences = splitSentences(cleanText);

  // 重复率检测
  const selfPlagiarism = detectSelfPlagiarism(paragraphs);
  const sentenceSimilarity = detectSentenceSimilarity(sentences);
  const allPlagiarismSegments = [...selfPlagiarism, ...sentenceSimilarity];

  let plagiarismRate = 0;
  if (allPlagiarismSegments.length > 0) {
    const totalSimilarity = allPlagiarismSegments.reduce((sum, s) => sum + s.similarity, 0);
    plagiarismRate = Math.min(100, Math.round(totalSimilarity / allPlagiarismSegments.length));
    const segmentRatio = allPlagiarismSegments.length / Math.max(1, paragraphs.length);
    plagiarismRate = Math.round(plagiarismRate * (0.5 + segmentRatio * 0.5));
  }

  // AI 检测
  const aiSentences = detectAISentences(sentences);
  const overallAIScore = calculatePerplexityProxy(cleanText);
  
  const sentenceAIAvg = aiSentences.length > 0
    ? aiSentences.reduce((sum, s) => sum + s.aiProbability, 0) / aiSentences.length
    : 0;
  const finalAIRate = Math.round(overallAIScore * 0.5 + sentenceAIAvg * 0.5);

  // 风险评估
  let riskLevel: 'low' | 'medium' | 'high' = 'low';
  if (plagiarismRate > 30 || finalAIRate > 45) riskLevel = 'high';
  else if (plagiarismRate > 15 || finalAIRate > 25) riskLevel = 'medium';

  // 生成建议
  const suggestions: string[] = [];
  if (plagiarismRate > 20) {
    suggestions.push('重复率偏高，建议对高相似段落进行改写');
  }
  if (finalAIRate > 25) {
    suggestions.push('AI检测率偏高，建议增加个人表达和独特论述');
  }
  if (aiSentences.length > 2) {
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
