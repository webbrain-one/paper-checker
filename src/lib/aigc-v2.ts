/**
 * AIGC 检测引擎 v2 — 基于 humanize-chinese 项目思路重构
 *
 * 改进点：
 * 1. 规则为主（70-80%），统计为辅（20-30%）
 * 2. 100+ 检测模式，分 critical/high/medium/style 四级
 * 3. 真实字符熵计算（替代简单bigram方差）
 * 4. 学术论文专用检测维度
 * 5. 句子级分析+改写建议
 */

import {
  CRITICAL_PATTERNS,
  HIGH_SIGNAL_PATTERNS,
  MEDIUM_SIGNAL_PATTERNS,
  STYLE_SIGNALS,
  SEVERITY_WEIGHTS,
  STATISTICAL_WEIGHTS,
} from './patterns';

// ========== 类型定义 ==========

export interface AIGCV2Result {
  overallScore: number;
  confidence: 'high' | 'medium' | 'low';
  breakdown: {
    // 规则维度
    criticalPatterns: number;
    highSignalPatterns: number;
    mediumSignalPatterns: number;
    styleSignals: number;
    // 统计维度
    entropy: number;
    burstiness: number;
    uniformity: number;
  };
  issues: AIGCIssue[];
  suspiciousSentences: SuspiciousSentenceV2[];
  humanSignals: string[];
  aiSignals: string[];
  summary: string;
}

export interface AIGCIssue {
  category: string;
  severity: 'critical' | 'high' | 'medium' | 'style';
  text: string;
  count?: number;
}

export interface SuspiciousSentenceV2 {
  text: string;
  score: number;
  reasons: string[];
  suggestion: string;
  paragraphIndex: number;
  sentenceIndex: number;
}

// ========== 文本工具 ==========

function countChineseChars(text: string): number {
  return (text.match(/[\u4e00-\u9fff]/g) || []).length;
}

function splitSentences(text: string): string[] {
  const parts = text.split(/([。！？\n])/);
  const sentences: string[] = [];
  for (let i = 0; i < parts.length - 1; i += 2) {
    const s = parts[i].trim();
    if (s) sentences.push(s + (parts[i + 1] || ''));
  }
  if (parts.length % 2 === 1 && parts[parts.length - 1].trim()) {
    sentences.push(parts[parts.length - 1].trim());
  }
  return sentences.filter(s => s.length > 1);
}

function splitParagraphs(text: string): string[] {
  return text.split(/\n\s*\n/).map(p => p.trim()).filter(p => p.length > 10);
}

// ========== 字符熵计算 ==========

function charEntropy(text: string): number {
  const chars = text.match(/[\u4e00-\u9fff]/g);
  if (!chars || chars.length < 10) return 5.0;

  const bigrams = new Map<string, number>();
  for (let i = 0; i < chars.length - 1; i++) {
    const bg = chars[i] + chars[i + 1];
    bigrams.set(bg, (bigrams.get(bg) || 0) + 1);
  }

  const total = [...bigrams.values()].reduce((a, b) => a + b, 0);
  if (total === 0) return 5.0;

  let entropy = 0;
  for (const count of bigrams.values()) {
    const p = count / total;
    if (p > 0) entropy -= p * Math.log2(p);
  }
  return entropy;
}

// ========== 1. 关键模式检测 ==========

function detectCriticalPatterns(text: string): AIGCIssue[] {
  const issues: AIGCIssue[] = [];

  // 机械连接词
  for (const phrase of CRITICAL_PATTERNS.mechanicalConnectors) {
    const count = (text.match(new RegExp(phrase, 'g')) || []).length;
    if (count > 0) {
      issues.push({
        category: 'mechanical_connectors',
        severity: 'critical',
        text: phrase,
        count,
      });
    }
  }

  // 空洞宏大词
  for (const word of CRITICAL_PATTERNS.emptyGrandWords) {
    const count = (text.match(new RegExp(word, 'g')) || []).length;
    if (count > 0) {
      issues.push({
        category: 'empty_grand_words',
        severity: 'critical',
        text: word,
        count,
      });
    }
  }

  // 三段式结构
  for (const pattern of CRITICAL_PATTERNS.threePartRegex) {
    const matches = text.match(pattern);
    if (matches) {
      issues.push({
        category: 'three_part_structure',
        severity: 'critical',
        text: matches[0].substring(0, 60),
      });
    }
  }

  return issues;
}

// ========== 2. 强信号检测 ==========

function detectHighSignalPatterns(text: string): AIGCIssue[] {
  const issues: AIGCIssue[] = [];

  // AI 高频词
  for (const word of HIGH_SIGNAL_PATTERNS.aiHighFreqWords) {
    const count = (text.match(new RegExp(word, 'g')) || []).length;
    if (count > 0) {
      issues.push({
        category: 'ai_high_freq_words',
        severity: 'high',
        text: word,
        count,
      });
    }
  }

  // 套话
  for (const phrase of HIGH_SIGNAL_PATTERNS.fillerPhrases) {
    const count = (text.match(new RegExp(phrase, 'g')) || []).length;
    if (count > 0) {
      issues.push({
        category: 'filler_phrases',
        severity: 'high',
        text: phrase,
        count,
      });
    }
  }

  // 模板句式
  for (const pattern of HIGH_SIGNAL_PATTERNS.templateRegex) {
    const matches = text.match(pattern);
    if (matches) {
      issues.push({
        category: 'template_sentences',
        severity: 'high',
        text: matches[0].substring(0, 60),
      });
    }
  }

  // 过度两面论
  for (const pattern of HIGH_SIGNAL_PATTERNS.balancedArgumentRegex) {
    const matches = text.match(pattern);
    if (matches) {
      issues.push({
        category: 'balanced_arguments',
        severity: 'high',
        text: matches[0].substring(0, 80),
      });
    }
  }

  // 英文模板句
  for (const pattern of STYLE_SIGNALS.englishTemplateRegex) {
    const matches = text.match(pattern);
    if (matches) {
      issues.push({
        category: 'english_template',
        severity: 'high',
        text: matches[0].substring(0, 60),
      });
    }
  }

  return issues;
}

// ========== 3. 中等信号检测 ==========

function detectMediumSignalPatterns(text: string): AIGCIssue[] {
  const issues: AIGCIssue[] = [];

  // 学术套话
  let academicCount = 0;
  for (const phrase of MEDIUM_SIGNAL_PATTERNS.aiAcademicPhrases) {
    if (text.includes(phrase)) academicCount++;
  }
  if (academicCount >= 3) {
    issues.push({
      category: 'ai_academic_phrases',
      severity: 'medium',
      text: `检测到 ${academicCount} 个学术套话`,
      count: academicCount,
    });
  }

  // 被动句式
  for (const pattern of MEDIUM_SIGNAL_PATTERNS.passiveRegex) {
    const matches = text.match(pattern);
    if (matches) {
      issues.push({
        category: 'passive_patterns',
        severity: 'medium',
        text: matches[0],
      });
    }
  }

  // 谨慎用语
  let hedgeCount = 0;
  for (const phrase of MEDIUM_SIGNAL_PATTERNS.hedgingPhrases) {
    const c = (text.match(new RegExp(phrase, 'g')) || []).length;
    hedgeCount += c;
  }
  if (hedgeCount >= 5) {
    issues.push({
      category: 'hedging_language',
      severity: 'medium',
      text: `谨慎用语 ${hedgeCount} 次`,
      count: hedgeCount,
    });
  }

  return issues;
}

// ========== 4. 风格信号检测 ==========

function detectStyleSignals(text: string, sentences: string[], paragraphs: string[]): AIGCIssue[] {
  const issues: AIGCIssue[] = [];

  // 段落长度均匀度
  if (paragraphs.length >= 3) {
    const lengths = paragraphs.map(p => p.length);
    const avg = lengths.reduce((a, b) => a + b, 0) / lengths.length;
    if (avg > 0) {
      const variance = lengths.reduce((sum, l) => sum + (l - avg) ** 2, 0) / lengths.length;
      const cv = Math.sqrt(variance) / avg;
      if (cv < 0.2) {
        issues.push({
          category: 'uniform_paragraphs',
          severity: 'style',
          text: `段落长度变异系数 CV=${cv.toFixed(2)}，过于均匀`,
        });
      }
    }
  }

  // 句子长度均匀度（突发性）
  if (sentences.length > 5) {
    const sentLens = sentences.map(s => countChineseChars(s));
    const avg = sentLens.reduce((a, b) => a + b, 0) / sentLens.length;
    if (avg > 0) {
      const variance = sentLens.reduce((sum, l) => sum + (l - avg) ** 2, 0) / sentLens.length;
      const cv = Math.sqrt(variance) / avg;
      if (cv < 0.25) {
        issues.push({
          category: 'low_burstiness',
          severity: 'style',
          text: `句子长度 CV=${cv.toFixed(2)}，缺少节奏变化`,
        });
      }
    }
  }

  // 重复句首
  if (sentences.length > 5) {
    const starters = new Map<string, number>();
    for (const s of sentences) {
      const trimmed = s.trim();
      if (trimmed.length >= 2) {
        const starter = trimmed.substring(0, 2);
        starters.set(starter, (starters.get(starter) || 0) + 1);
      }
    }
    const maxRepeat = Math.max(...starters.values(), 0);
    if (maxRepeat >= 3) {
      const topStarter = [...starters.entries()].reduce((a, b) => b[1] > a[1] ? b : a)[0];
      issues.push({
        category: 'repetitive_starters',
        severity: 'style',
        text: `"${topStarter}..." 出现 ${maxRepeat} 次`,
      });
    }
  }

  // 低熵
  const charCount = countChineseChars(text);
  if (charCount > 200) {
    const entropy = charEntropy(text);
    if (entropy < 6.0) {
      issues.push({
        category: 'low_entropy',
        severity: 'style',
        text: `字符熵 ${entropy.toFixed(2)}（越低越可预测）`,
      });
    }
  }

  // 英文过渡词密度
  const lowerText = text.toLowerCase();
  const enTransCount = STYLE_SIGNALS.englishTransitions.filter(t => lowerText.includes(t)).length;
  const enWords = (text.match(/[a-zA-Z]+/g) || []).length;
  if (enWords > 20 && enTransCount / enWords > 0.05) {
    issues.push({
      category: 'english_transition_density',
      severity: 'style',
      text: `英文过渡词密度过高 (${enTransCount}/${enWords})`,
      count: enTransCount,
    });
  }

  return issues;
}

// ========== 5. 统计特征 ==========

function computeStats(text: string, sentences: string[], paragraphs: string[]): {
  entropy: number;
  burstiness: number;
  uniformity: number;
  statIssues: AIGCIssue[];
} {
  const statIssues: AIGCIssue[] = [];
  const charCount = countChineseChars(text);

  // 字符熵
  const entropy = charCount > 200 ? charEntropy(text) : 5.0;
  if (entropy < 5.5 && charCount > 200) {
    statIssues.push({
      category: 'stat_low_perplexity',
      severity: 'style',
      text: `文本熵 ${entropy.toFixed(2)}（AI 文本通常低于 5.5）`,
    });
  }

  // 突发性：句子间困惑度变化
  let burstiness = 50;
  if (sentences.length > 5) {
    const sentLens = sentences.map(s => countChineseChars(s));
    const avg = sentLens.reduce((a, b) => a + b, 0) / sentLens.length;
    if (avg > 0) {
      const variance = sentLens.reduce((sum, l) => sum + (l - avg) ** 2, 0) / sentLens.length;
      const cv = Math.sqrt(variance) / avg;
      // CV > 0.6 = 人类，CV < 0.3 = AI
      burstiness = Math.round(Math.max(0, Math.min(100, (0.6 - cv) / 0.6 * 100)));
      if (burstiness > 70) {
        statIssues.push({
          category: 'stat_low_burstiness',
          severity: 'style',
          text: `突发性 ${burstiness}%（句长变异系数 ${cv.toFixed(3)}，过于均匀）`,
        });
      }
    }
  }

  // 段落熵均匀度
  let uniformity = 50;
  if (paragraphs.length >= 3) {
    const entropies = paragraphs.map(p => charEntropy(p));
    const avgEnt = entropies.reduce((a, b) => a + b, 0) / entropies.length;
    if (avgEnt > 0) {
      const variance = entropies.reduce((sum, e) => sum + (e - avgEnt) ** 2, 0) / entropies.length;
      const cv = Math.sqrt(variance) / avgEnt;
      uniformity = Math.round(Math.max(0, Math.min(100, (1 - cv) * 100)));
      if (cv < 0.05) {
        statIssues.push({
          category: 'stat_uniform_entropy',
          severity: 'style',
          text: `段落熵变异系数 ${cv.toFixed(3)}（段落间复杂度过于一致）`,
        });
      }
    }
  }

  return { entropy, burstiness, uniformity, statIssues };
}

// ========== 综合评分 ==========

function calculateScore(issues: AIGCIssue[], stats: { entropy: number; burstiness: number; uniformity: number }): number {
  let raw = 0;

  for (const issue of issues) {
    const weight = SEVERITY_WEIGHTS[issue.severity] || 2;
    const count = Math.min(issue.count || 1, 5); // 递减回报
    raw += weight * count;
  }

  // 规则分（上限 75）
  const ruleScore = Math.min(75, Math.round(raw));

  // 统计分（上限 25）
  let statScore = 0;
  if (stats.entropy < 5.5) statScore += 8;
  if (stats.burstiness > 70) statScore += 10;
  if (stats.uniformity > 90) statScore += 7;
  statScore = Math.min(25, statScore);

  // 奖惩
  let bonus = 0;
  if (stats.entropy < 5.0) bonus += 5;

  return Math.min(100, ruleScore + statScore + bonus);
}

// ========== 可疑句子分析 ==========

function findSuspiciousSentences(text: string): SuspiciousSentenceV2[] {
  const paragraphs = splitParagraphs(text);
  const suspicious: SuspiciousSentenceV2[] = [];

  const allBadPhrases = [
    ...CRITICAL_PATTERNS.mechanicalConnectors,
    ...CRITICAL_PATTERNS.emptyGrandWords,
    ...HIGH_SIGNAL_PATTERNS.aiHighFreqWords,
    ...HIGH_SIGNAL_PATTERNS.fillerPhrases,
    ...MEDIUM_SIGNAL_PATTERNS.aiAcademicPhrases.slice(0, 15),
  ];

  const allBadRegex = [
    ...CRITICAL_PATTERNS.threePartRegex,
    ...HIGH_SIGNAL_PATTERNS.templateRegex.slice(0, 6),
  ];

  paragraphs.forEach((para, pIdx) => {
    const sentences = splitSentences(para);
    sentences.forEach((sentence, sIdx) => {
      const reasons: string[] = [];
      let score = 0;

      // 短语检测
      for (const phrase of allBadPhrases) {
        if (sentence.includes(phrase)) {
          reasons.push(phrase);
          score += 20;
        }
      }

      // 正则检测
      for (const pattern of allBadRegex) {
        if (pattern.test(sentence)) {
          reasons.push('模板句式');
          score += 30;
        }
      }

      // 过长句
      if (sentence.length > 120) {
        reasons.push('句子过长（超过120字）');
        score += 10;
      }

      if (score >= 20 && suspicious.length < 15) {
        suspicious.push({
          text: sentence.length > 120 ? sentence.substring(0, 120) + '...' : sentence,
          score: Math.min(100, score),
          reasons: reasons.slice(0, 4),
          suggestion: generateSuggestion(sentence, reasons),
          paragraphIndex: pIdx,
          sentenceIndex: sIdx,
        });
      }
    });
  });

  return suspicious.sort((a, b) => b.score - a.score);
}

function generateSuggestion(sentence: string, reasons: string[]): string {
  const suggestions: string[] = [];

  if (reasons.some(r => r.includes('值得注意') || r.includes('综上') || r.includes('需要指出'))) {
    suggestions.push('删除此类机械连接词，直接陈述观点');
  }
  if (reasons.some(r => r.includes('模板句式'))) {
    suggestions.push('重组句式结构，用更具体/个性化的表达替代模板');
  }
  if (reasons.some(r => r.includes('研究表明') || r.includes('本文旨在'))) {
    suggestions.push('用更具体的表述，如"实验数据显示""本实验聚焦于"');
  }
  if (reasons.some(r => r.includes('赋能') || r.includes('闭环'))) {
    suggestions.push('用更朴素的词汇替代网络流行用语');
  }

  if (suggestions.length === 0) {
    suggestions.push('尝试拆分长句、调整语序、增加具体细节');
  }

  return suggestions.join('；');
}

// ========== 主入口 ==========

export function detectAIGCV2(text: string): AIGCV2Result {
  const sentences = splitSentences(text);
  const paragraphs = splitParagraphs(text);

  if (sentences.length < 2) {
    return {
      overallScore: 50,
      confidence: 'low',
      breakdown: {
        criticalPatterns: 0, highSignalPatterns: 0,
        mediumSignalPatterns: 0, styleSignals: 0,
        entropy: 5, burstiness: 50, uniformity: 50,
      },
      issues: [],
      suspiciousSentences: [],
      humanSignals: ['文本过短，无法准确检测'],
      aiSignals: [],
      summary: '⚠️ 文本过短，检测结果仅供参考。',
    };
  }

  // 四级检测
  const criticalIssues = detectCriticalPatterns(text);
  const highIssues = detectHighSignalPatterns(text);
  const mediumIssues = detectMediumSignalPatterns(text);
  const styleIssues = detectStyleSignals(text, sentences, paragraphs);

  // 统计特征
  const stats = computeStats(text, sentences, paragraphs);

  // 合并所有 issues
  const allIssues = [...criticalIssues, ...highIssues, ...mediumIssues, ...styleIssues, ...stats.statIssues];

  // 综合评分
  const overallScore = calculateScore(allIssues, stats);

  // 可疑句子
  const suspiciousSentences = findSuspiciousSentences(text);

  // 置信度
  const confidence: 'high' | 'medium' | 'low' =
    sentences.length > 20 ? 'high' : sentences.length > 8 ? 'medium' : 'low';

  // AI/人类信号
  const aiSignals: string[] = [];
  const humanSignals: string[] = [];

  if (criticalIssues.length > 3) aiSignals.push(`检测到 ${criticalIssues.length} 个致命AI痕迹（机械连接词、空洞宏大词等）`);
  if (highIssues.length > 2) aiSignals.push(`检测到 ${highIssues.length} 个强AI信号（模板句式、套话等）`);
  if (stats.burstiness > 70) aiSignals.push('句长过于均匀，缺乏人类写作的自然变化');
  if (stats.entropy < 5.5) aiSignals.push(`字符熵偏低（${stats.entropy.toFixed(2)}），用词可预测性高`);

  if (criticalIssues.length === 0) humanSignals.push('未检测到机械连接词和空洞宏大词');
  if (stats.burstiness < 30) humanSignals.push('句长变化自然，符合人类写作习惯');
  if (stats.entropy > 6.5) humanSignals.push('字符熵正常，用词多样性良好');

  // 生成总结
  let summary = '';
  if (overallScore < 20) {
    summary = '✅ 检测结果显示该文本很可能是人类撰写，AI痕迹极少。';
  } else if (overallScore < 40) {
    summary = '🤔 检测结果显示该文本可能含少量AI辅助内容，建议关注标出的可疑段落。';
  } else if (overallScore < 60) {
    summary = '⚠️ 检测结果显示该文本有较高概率包含AI生成内容，建议使用降AI率功能处理。';
  } else {
    summary = '❌ 检测结果显示该文本很可能是AI生成，强烈建议使用降AI率功能改写。';
  }

  return {
    overallScore,
    confidence,
    breakdown: {
      criticalPatterns: criticalIssues.length,
      highSignalPatterns: highIssues.length,
      mediumSignalPatterns: mediumIssues.length,
      styleSignals: styleIssues.length,
      entropy: stats.entropy,
      burstiness: stats.burstiness,
      uniformity: stats.uniformity,
    },
    issues: allIssues,
    suspiciousSentences,
    humanSignals,
    aiSignals,
    summary,
  };
}
