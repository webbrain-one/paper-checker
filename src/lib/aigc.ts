/**
 * AIGC 检测引擎 - 6维度综合分析
 * 
 * 检测维度：
 * 1. Perplexity（困惑度）- AI文本通常更"平滑"
 * 2. Burstiness（突发性）- 人类文本变化更大
 * 3. Lexical Diversity（词汇多样性）
 * 4. Sentence Patterns（句式模式）
 * 5. AI Markers（AI常见痕迹）
 * 6. Coherence（语义连贯性）
 */

// ========== 类型定义 ==========

export interface AIGCResult {
  overallScore: number;       // 0-100, 越高越可能是AI
  confidence: 'high' | 'medium' | 'low';
  breakdown: {
    perplexity: number;
    burstiness: number;
    vocabulary: number;
    syntactic: number;
    patterns: number;
    coherence: number;
  };
  suspiciousSentences: SuspiciousSentence[];
  humanSignals: string[];
  aiSignals: string[];
  summary: string;
}

export interface SuspiciousSentence {
  text: string;
  score: number;
  reasons: string[];
  paragraphIndex: number;
  sentenceIndex: number;
}

// ========== 基础文本处理 ==========

function splitSentences(text: string): string[] {
  return text
    .replace(/([。！？.!?])\s*/g, '$1\n')
    .split('\n')
    .map(s => s.trim())
    .filter(s => s.length > 3);
}

function splitParagraphs(text: string): string[] {
  return text
    .split(/\n\s*\n/)
    .map(p => p.trim())
    .filter(p => p.length > 5);
}

function getWords(text: string): string[] {
  // 中英文混合分词
  const words: string[] = [];
  // 提取英文单词
  const enWords = text.match(/[a-zA-Z]+/g) || [];
  words.push(...enWords.map(w => w.toLowerCase()));
  // 提取中文词（简单按字分割，实际可用分词库）
  const cnChars = text.match(/[\u4e00-\u9fff]/g) || [];
  words.push(...cnChars);
  return words;
}

// ========== 1. Perplexity 分析 ==========

function analyzePerplexity(sentences: string[]): number {
  if (sentences.length < 3) return 50;

  // 基于字符级 bigram 的简单困惑度估计
  const bigramFreq: Map<string, number> = new Map();
  let totalBigrams = 0;

  for (const sentence of sentences) {
    for (let i = 0; i < sentence.length - 1; i++) {
      const bigram = sentence.substring(i, i + 2);
      bigramFreq.set(bigram, (bigramFreq.get(bigram) || 0) + 1);
      totalBigrams++;
    }
  }

  // 计算每个句子的"可预测性"
  const predictabilities: number[] = [];
  for (const sentence of sentences) {
    if (sentence.length < 5) continue;
    let sentencePred = 0;
    let count = 0;
    for (let i = 0; i < sentence.length - 1; i++) {
      const bigram = sentence.substring(i, i + 2);
      const freq = bigramFreq.get(bigram) || 0;
      sentencePred += freq / totalBigrams;
      count++;
    }
    predictabilities.push(count > 0 ? sentencePred / count : 0);
  }

  // 低方差 = 更像AI
  if (predictabilities.length < 2) return 50;
  const mean = predictabilities.reduce((a, b) => a + b, 0) / predictabilities.length;
  const variance = predictabilities.reduce((sum, p) => sum + (p - mean) ** 2, 0) / predictabilities.length;

  // 方差越小，AI概率越高
  const normalizedVariance = Math.min(1, variance * 10000);
  return Math.round((1 - normalizedVariance) * 100);
}

// ========== 2. Burstiness 分析 ==========

function analyzeBurstiness(sentences: string[]): number {
  if (sentences.length < 3) return 50;

  // 句子长度的变化
  const lengths = sentences.map(s => s.length);
  const mean = lengths.reduce((a, b) => a + b, 0) / lengths.length;
  const variance = lengths.reduce((sum, l) => sum + (l - mean) ** 2, 0) / lengths.length;
  const stdDev = Math.sqrt(variance);
  const cv = mean > 0 ? stdDev / mean : 0; // 变异系数

  // 人类文本有更高的变异系数
  // CV < 0.3 可能是AI，CV > 0.6 更像人类
  const aiScore = Math.max(0, Math.min(100, (0.6 - cv) / 0.6 * 100));
  return Math.round(aiScore);
}

// ========== 3. 词汇多样性 ==========

function analyzeVocabulary(text: string): number {
  const words = getWords(text);
  if (words.length < 10) return 50;

  // Type-Token Ratio
  const uniqueWords = new Set(words);
  const ttr = uniqueWords.size / words.length;

  // Hapax Legomena 比例（只出现一次的词）
  const wordFreq: Map<string, number> = new Map();
  for (const w of words) {
    wordFreq.set(w, (wordFreq.get(w) || 0) + 1);
  }
  const hapaxCount = [...wordFreq.values()].filter(f => f === 1).length;
  const hapaxRatio = hapaxCount / uniqueWords.size;

  // 人类文本 TTR 通常 0.4-0.7，AI可能偏高或偏低
  // Hapax ratio 人类通常 > 0.5
  const ttrScore = ttr < 0.3 || ttr > 0.8 ? 70 : 30;
  const hapaxScore = hapaxRatio < 0.4 ? 70 : 30;

  return Math.round((ttrScore + hapaxScore) / 2);
}

// ========== 4. 句式模式分析 ==========

function analyzeSyntacticPatterns(sentences: string[]): number {
  if (sentences.length < 3) return 50;

  let aiPatternCount = 0;
  let totalPatterns = 0;

  // AI 常见句式模式
  const aiPatterns = [
    /^(首先|其次|然后|此外|最后|总之|综上|值得注意的是|需要指出的是|不可否认)/,
    /^(First|Second|Third|Moreover|Furthermore|In addition|However|Therefore|In conclusion)/i,
    /^(It is important to note|It should be noted|It is worth mentioning)/i,
    /^(总的来说|总而言之|不难看出|由此可见|由此可知)/,
    /^(在.*方面|就.*而言|从.*角度来看)/,
    /^(随着.*的发展|在.*的背景下|基于.*的考虑)/,
    /^(本文|本研究|笔者|作者)/,
    /^(This (paper|study|article|research)|The (present|current) (study|research))/i,
    /不仅.*而且/,
    /一方面.*另一方面/,
    /either.*or|neither.*nor|not only.*but also/i,
  ];

  for (const sentence of sentences) {
    totalPatterns++;
    for (const pattern of aiPatterns) {
      if (pattern.test(sentence)) {
        aiPatternCount++;
        break;
      }
    }
  }

  const ratio = totalPatterns > 0 ? aiPatternCount / totalPatterns : 0;
  return Math.round(Math.min(100, ratio * 200));
}

// ========== 5. AI 痕迹检测 ==========

function analyzeAIMarkers(text: string): number {
  let score = 0;
  let checks = 0;

  // 1. 过渡词密度
  const transitions = [
    'however', 'moreover', 'furthermore', 'additionally', 'consequently',
    'nevertheless', 'nonetheless', 'subsequently', 'accordingly',
    '然而', '此外', '另外', '同时', '因此', '所以', '不过', '但是',
    '值得注意', '需要指出', '不难发现', '由此可见',
  ];
  const lowerText = text.toLowerCase();
  const transitionCount = transitions.filter(t => lowerText.includes(t)).length;
  const wordCount = getWords(text).length;
  const transitionDensity = wordCount > 0 ? transitionCount / wordCount * 100 : 0;
  score += transitionDensity > 3 ? 80 : transitionDensity > 1.5 ? 50 : 20;
  checks++;

  // 2. 连续长句
  const sentences = splitSentences(text);
  let consecutiveLong = 0;
  let maxConsecutive = 0;
  for (const s of sentences) {
    if (s.length > 80) {
      consecutiveLong++;
      maxConsecutive = Math.max(maxConsecutive, consecutiveLong);
    } else {
      consecutiveLong = 0;
    }
  }
  score += maxConsecutive >= 4 ? 80 : maxConsecutive >= 2 ? 50 : 20;
  checks++;

  // 3. 重复短语
  const phrases = new Map<string, number>();
  for (const s of sentences) {
    const words = s.split(/\s+/);
    for (let i = 0; i < words.length - 2; i++) {
      const phrase = words.slice(i, i + 3).join(' ').toLowerCase();
      if (phrase.length > 5) {
        phrases.set(phrase, (phrases.get(phrase) || 0) + 1);
      }
    }
  }
  const repeatedPhrases = [...phrases.values()].filter(c => c > 1).length;
  score += repeatedPhrases > 5 ? 70 : repeatedPhrases > 2 ? 40 : 15;
  checks++;

  // 4. 引号和特殊标点使用（人类更随意）
  const quoteCount = (text.match(/[""'']/g) || []).length;
  const exclaimCount = (text.match(/[！!]/g) || []).length;
  const informalScore = (quoteCount + exclaimCount) > 0 ? 20 : 60;
  score += informalScore;
  checks++;

  // 5. 数字和列表使用
  const hasNumbers = /^\s*[\d①②③④⑤]/.test(text);
  const hasBulletPoints = /^\s*[·•\-]/.test(text);
  score += (hasNumbers || hasBulletPoints) ? 60 : 30;
  checks++;

  return Math.round(score / checks);
}

// ========== 6. 语义连贯性 ==========

function analyzeCoherence(sentences: string[]): number {
  if (sentences.length < 4) return 50;

  // 相邻句子间的词汇重叠度
  const overlaps: number[] = [];
  for (let i = 0; i < sentences.length - 1; i++) {
    const words1 = new Set(getWords(sentences[i]));
    const words2 = new Set(getWords(sentences[i + 1]));
    const intersection = [...words1].filter(w => words2.has(w));
    const union = new Set([...words1, ...words2]);
    overlaps.push(union.size > 0 ? intersection.length / union.size : 0);
  }

  // AI文本的连贯性通常过高（过于均匀）
  const mean = overlaps.reduce((a, b) => a + b, 0) / overlaps.length;
  const variance = overlaps.reduce((sum, o) => sum + (o - mean) ** 2, 0) / overlaps.length;

  // 低方差 + 高均值 = 更像AI
  const coherenceScore = variance < 0.01 && mean > 0.15 ? 75 : variance < 0.02 ? 50 : 25;
  return coherenceScore;
}

// ========== 检测可疑句子 ==========

function findSuspiciousSentences(text: string): SuspiciousSentence[] {
  const paragraphs = splitParagraphs(text);
  const suspicious: SuspiciousSentence[] = [];

  const aiPhrases = [
    { pattern: /^(首先|其次|然后|此外|最后|总之|综上所述)/, reason: 'AI常用过渡词开头' },
    { pattern: /^(值得注意的是|需要指出的是|不可否认的是)/, reason: 'AI常用套话' },
    { pattern: /^(总的来说|总而言之|不难看出|由此可见)/, reason: 'AI常用总结句式' },
    { pattern: /^(随着.*的发展|在.*的背景下|基于.*的前提下)/, reason: 'AI常用背景引入句式' },
    { pattern: /^(This paper|This study|The present study)/i, reason: 'AI常用论文开头' },
    { pattern: /^(It is important to note|It should be noted)/i, reason: 'AI常用学术套话' },
    { pattern: /不仅.*而且.*也/, reason: 'AI常用关联句式' },
    { pattern: /一方面.*另一方面/, reason: 'AI常用对仗句式' },
    { pattern: /^(在.*方面|就.*而言|从.*角度来看)/, reason: 'AI常用视角转换句式' },
  ];

  paragraphs.forEach((para, pIdx) => {
    const sentences = splitSentences(para);
    sentences.forEach((sentence, sIdx) => {
      const reasons: string[] = [];
      let score = 0;

      // 检查 AI 痕迹
      for (const { pattern, reason } of aiPhrases) {
        if (pattern.test(sentence)) {
          reasons.push(reason);
          score += 25;
        }
      }

      // 句子过长
      if (sentence.length > 100) {
        reasons.push('句子过长（超过100字）');
        score += 15;
      }

      // 过于正式的表达
      if (/^(本文|本研究|笔者|作者)/.test(sentence)) {
        reasons.push('过于正式的自我指代');
        score += 10;
      }

      if (score >= 25) {
        suspicious.push({
          text: sentence.length > 120 ? sentence.substring(0, 120) + '...' : sentence,
          score: Math.min(100, score),
          reasons,
          paragraphIndex: pIdx,
          sentenceIndex: sIdx,
        });
      }
    });
  });

  return suspicious.sort((a, b) => b.score - a.score).slice(0, 15);
}

// ========== 主入口 ==========

export function detectAIGC(text: string): AIGCResult {
  const sentences = splitSentences(text);
  const paragraphs = splitParagraphs(text);

  if (sentences.length < 2) {
    return {
      overallScore: 50,
      confidence: 'low',
      breakdown: {
        perplexity: 50, burstiness: 50, vocabulary: 50,
        syntactic: 50, patterns: 50, coherence: 50,
      },
      suspiciousSentences: [],
      humanSignals: ['文本过短，无法准确检测'],
      aiSignals: [],
      summary: '⚠️ 文本过短，检测结果仅供参考。',
    };
  }

  // 6维度分析
  const breakdown = {
    perplexity: analyzePerplexity(sentences),
    burstiness: analyzeBurstiness(sentences),
    vocabulary: analyzeVocabulary(text),
    syntactic: analyzeSyntacticPatterns(sentences),
    patterns: analyzeAIMarkers(text),
    coherence: analyzeCoherence(sentences),
  };

  // 加权计算总分
  const weights = {
    perplexity: 0.20,
    burstiness: 0.20,
    vocabulary: 0.15,
    syntactic: 0.15,
    patterns: 0.15,
    coherence: 0.15,
  };

  const overallScore = Math.round(
    breakdown.perplexity * weights.perplexity +
    breakdown.burstiness * weights.burstiness +
    breakdown.vocabulary * weights.vocabulary +
    breakdown.syntactic * weights.syntactic +
    breakdown.patterns * weights.patterns +
    breakdown.coherence * weights.coherence
  );

  // 置信度
  const confidence: 'high' | 'medium' | 'low' =
    sentences.length > 20 ? 'high' : sentences.length > 8 ? 'medium' : 'low';

  // 可疑句子
  const suspiciousSentences = findSuspiciousSentences(text);

  // 人类/AI 信号
  const humanSignals: string[] = [];
  const aiSignals: string[] = [];

  if (breakdown.burstiness < 30) humanSignals.push('句长变化自然，符合人类写作习惯');
  if (breakdown.burstiness > 70) aiSignals.push('句长过于均匀，缺乏人类写作的自然变化');

  if (breakdown.perplexity < 30) humanSignals.push('用词不可预测性高，表现自然');
  if (breakdown.perplexity > 70) aiSignals.push('用词过于可预测，可能是AI生成');

  if (breakdown.vocabulary < 40) humanSignals.push('词汇多样性良好');
  if (breakdown.vocabulary > 60) aiSignals.push('词汇使用模式可能过于规律');

  if (breakdown.syntactic > 50) aiSignals.push('检测到多个AI常用句式模式');
  if (breakdown.syntactic < 20) humanSignals.push('句式变化丰富，较少使用模板化表达');

  if (breakdown.patterns > 60) aiSignals.push('存在AI常见写作痕迹（过渡词密度过高、套话等）');
  if (breakdown.patterns < 30) humanSignals.push('写作风格自然，较少模板化痕迹');

  // 生成总结
  let summary = '';
  if (overallScore < 25) {
    summary = '✅ 检测结果显示该文本很可能是人类撰写，AI生成概率较低。';
  } else if (overallScore < 45) {
    summary = '🤔 检测结果显示该文本可能包含少量AI辅助内容，建议关注标出的可疑段落。';
  } else if (overallScore < 65) {
    summary = '⚠️ 检测结果显示该文本有较高概率包含AI生成内容，建议使用降AI率功能进行处理。';
  } else {
    summary = '❌ 检测结果显示该文本很可能是AI生成，强烈建议使用降AI率功能进行改写。';
  }

  return {
    overallScore,
    confidence,
    breakdown,
    suspiciousSentences,
    humanSignals,
    aiSignals,
    summary,
  };
}
