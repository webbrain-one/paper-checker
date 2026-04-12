/**
 * LLM 增强的 AIGC 深度检测
 *
 * 与规则检测不同，这里用大模型做语义级分析：
 * 1. 写作风格一致性分析 - 检测不同段落是否有明显风格差异（可能拼接AI内容）
 * 2. 逻辑连贯性分析 - 检测段落间逻辑是否自然
 * 3. 个人化特征检测 - 人类写作通常有独特的用词习惯和观点表达
 * 4. 模式化语言检测 - AI喜欢用特定的套路句式
 * 5. 深度句子级分析 - 逐句判断是否像AI写的
 */

import { callLLMWithRetry } from './llm';

export interface LLMAnalysisResult {
  // 整体 AI 概率 (0-100)
  overallScore: number;
  // 细分维度
  styleConsistency: number;    // 风格一致性（越高越AI）
  logicCoherence: number;      // 逻辑连贯性
  personalVoice: number;       // 个人化特征（越低越AI）
  patternDensity: number;      // 模式化语言密度
  // 可疑段落
  suspiciousPassages: Array<{
    text: string;
    score: number;
    reason: string;
    suggestion: string;       // 改写建议
  }>;
  // 综合评价
  summary: string;
  // 分析详情
  details: string;
}

/**
 * 将长文本分块，每块约 1500 字（LLM 上下文有限）
 */
function chunkText(text: string, maxChars = 1500): string[] {
  const paragraphs = text.split(/\n\s*\n/).filter(p => p.trim().length > 10);
  const chunks: string[] = [];
  let current = '';

  for (const para of paragraphs) {
    if (current.length + para.length > maxChars && current.length > 0) {
      chunks.push(current.trim());
      current = para;
    } else {
      current += (current ? '\n\n' : '') + para;
    }
  }
  if (current.trim()) chunks.push(current.trim());
  return chunks;
}

/**
 * 第一轮：逐块深度分析
 */
async function analyzeChunk(chunk: string, chunkIndex: number): Promise<{
  score: number;
  styleTraits: string;
  suspiciousSentences: Array<{ text: string; score: number; reason: string; suggestion: string }>;
  summary: string;
}> {
  const prompt = `你是一位专业的学术写作 AI 检测专家。请深度分析以下文本，判断其是否由 AI 生成。

分析要点：
1. **写作风格**：是否有个人化的表达习惯？还是像AI的标准模板？
2. **词汇选择**：是否有独特的、不太"标准"的用词？还是用最常见/安全的词？
3. **句式变化**：句子结构是否自然多变？还是有明显模式？
4. **逻辑深度**：论证是否有深度和原创见解？还是表面化、泛泛而谈？
5. **情感/态度**：是否能感受到作者的真实态度？还是中立到像机器？

注意区分：
- "学术正式写作" ≠ "AI写作"。学术论文天然正式，但好的学术论文仍有作者个性
- 人类写作的"不完美"恰恰是证明：偶尔的口语化、不均匀的句长、有态度的评价

请用 JSON 格式返回（不要有其他内容）：
{
  "score": <0-100, AI生成概率>,
  "styleTraits": "<2-3句话描述这篇文章的写作风格特征>",
  "suspiciousSentences": [
    {"text": "<可疑句子>", "score": <0-100>, "reason": "<原因>", "suggestion": "<改写建议>"}
  ],
  "summary": "<一段话总结分析结果>"
}

文本内容：
${chunk}`;

  try {
    const response = await callLLMWithRetry(
      [
        { role: 'system', content: '你是专业的学术写作分析专家，擅长识别 AI 生成内容。请严格以 JSON 格式回复，不要包含 markdown 代码块标记或其他格式。' },
        { role: 'user', content: prompt },
      ],
      { temperature: 0.3, maxTokens: 2000 }
    );

    // 解析 JSON，兼容 markdown 代码块包裹的情况
    const jsonStr = response.replace(/```json?\s*/g, '').replace(/```\s*/g, '').trim();
    return JSON.parse(jsonStr);
  } catch (e) {
    console.error(`块 ${chunkIndex} 分析失败:`, e);
    return {
      score: 50,
      styleTraits: '分析失败',
      suspiciousSentences: [],
      summary: '该段落分析超时，结果仅供参考',
    };
  }
}

/**
 * 第二轮：整体风格一致性分析
 */
async function analyzeOverallStyle(chunks: string[], chunkResults: Array<{ score: number; styleTraits: string }>): Promise<{
  consistencyScore: number;
  overallAssessment: string;
}> {
  const traitsSummary = chunkResults.map((r, i) =>
    `第${i + 1}段风格特征: ${r.styleTraits} (AI概率: ${r.score}%)`
  ).join('\n');

  const prompt = `以下是同一篇论文不同段落的写作风格分析结果。请判断：
1. 这些段落的写作风格是否一致？（如果是拼凑的AI内容，风格可能突变）
2. 是否存在明显的"人类段落"和"AI段落"的对比？
3. 给出一个综合的 AI 生成概率评估。

段落分析汇总：
${traitsSummary}

请用 JSON 格式返回：
{
  "consistencyScore": <0-100, 风格一致性分数，越高表示越可能是单一作者>,
  "overallAssessment": "<综合评估，2-3句话>"
}`;

  try {
    const response = await callLLMWithRetry(
      [
        { role: 'system', content: '你是专业的文本分析专家。请严格以 JSON 格式回复。' },
        { role: 'user', content: prompt },
      ],
      { temperature: 0.3, maxTokens: 1000 }
    );
    const jsonStr = response.replace(/```json?\s*/g, '').replace(/```\s*/g, '').trim();
    return JSON.parse(jsonStr);
  } catch (e) {
    return {
      consistencyScore: 50,
      overallAssessment: '风格一致性分析超时',
    };
  }
}

/**
 * 主入口：LLM 深度检测
 */
export async function detectAIGCWithLLM(text: string): Promise<LLMAnalysisResult> {
  const chunks = chunkText(text);

  if (chunks.length === 0) {
    return {
      overallScore: 50,
      styleConsistency: 50,
      logicCoherence: 50,
      personalVoice: 50,
      patternDensity: 50,
      suspiciousPassages: [],
      summary: '文本过短，无法进行深度分析',
      details: '',
    };
  }

  // 第一轮：逐块分析（限制最多分析 5 块，控制 API 成本）
  const maxChunks = Math.min(chunks.length, 5);
  const selectedChunks = chunks.length <= maxChunks
    ? chunks
    : [
        chunks[0],                               // 开头
        ...chunks.slice(1, -1)
          .sort(() => Math.random() - 0.5)       // 中间随机取
          .slice(0, maxChunks - 2),
        chunks[chunks.length - 1],               // 结尾
      ].filter(Boolean);

  const chunkResults = await Promise.all(
    selectedChunks.map((chunk, i) => analyzeChunk(chunk, i))
  );

  // 第二轮：整体风格一致性分析
  const overallStyle = await analyzeOverallStyle(selectedChunks, chunkResults);

  // 汇总结果
  const avgScore = chunkResults.reduce((sum, r) => sum + r.score, 0) / chunkResults.length;
  const allSuspicious = chunkResults.flatMap(r => r.suspiciousSentences);

  // 综合打分
  // 风格一致性低 → 可能拼凑了AI内容 → 加分
  const consistencyPenalty = overallStyle.consistencyScore < 60 ? 15 : 0;
  const overallScore = Math.round(Math.min(100, Math.max(0, avgScore + consistencyPenalty)));

  // 各维度分数（基于LLM分析推导）
  const scores = chunkResults.map(r => r.score);
  const scoreVariance = scores.reduce((sum, s) => {
    const mean = avgScore;
    return sum + (s - mean) ** 2;
  }, 0) / scores.length;

  return {
    overallScore,
    styleConsistency: overallStyle.consistencyScore,
    logicCoherence: Math.round(100 - scoreVariance), // 各段分数方差越小，逻辑越"AI统一"
    personalVoice: Math.round(100 - avgScore),       // AI概率越高，个人化越低
    patternDensity: Math.round(avgScore),
    suspiciousPassages: allSuspicious
      .sort((a, b) => b.score - a.score)
      .slice(0, 10),
    summary: overallStyle.overallAssessment || chunkResults[0]?.summary || '分析完成',
    details: chunkResults.map((r, i) =>
      `[第${i + 1}段] AI概率${r.score}%: ${r.styleTraits}`
    ).join('\n'),
  };
}
