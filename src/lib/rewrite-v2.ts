/**
 * AIGC 改写引擎 v2 — 基于 humanize-chinese 项目思路重构
 *
 * 三策略：
 * 1. 低频词替换 — 高频同义词换成低频同义词，降低可预测性
 * 2. 句长随机化 — 合并/拆分句子，制造不均匀节奏
 * 3. 噪声表达注入 — 插入适度的人类化表达
 *
 * 改写后可显著降低 AI 检测分数
 */

import { REPLACEMENTS, NOISE_EXPRESSIONS, CRITICAL_PATTERNS, HIGH_SIGNAL_PATTERNS } from './patterns';

// ========== 策略1: 低频词替换 ==========

/**
 * 高频→低频同义词替换
 * 原理：AI 倾向于用最高频的词，人类用词更多样
 * 我们把高频词换成不那么常见但语义相同的词
 */
function replaceWithLowFreqSynonyms(text: string, strength: number): string {
  let result = text;
  const entries = Object.entries(REPLACEMENTS);

  // 计算文本中每个词出现的次数
  const wordCounts = new Map<string, number>();
  for (const [word] of entries) {
    const count = (result.match(new RegExp(word, 'g')) || []).length;
    if (count > 0) wordCounts.set(word, count);
  }

  // 按出现次数排序（高频优先替换）
  const sorted = [...wordCounts.entries()].sort((a, b) => b[1] - a[1]);
  const nReplace = Math.max(1, Math.floor(sorted.length * strength));
  const replaced = new Set<string>();

  for (const [word] of sorted.slice(0, nReplace)) {
    if (replaced.has(word)) continue;
    const synonyms = REPLACEMENTS[word];
    if (!synonyms || synonyms.length === 0) continue;

    // 选最"不常见"的同义词（最后一个通常最不常用）
    const candidate = synonyms[synonyms.length - 1];

    // 替换所有出现
    result = result.split(word).join(candidate);
    replaced.add(word);

    // 防止替换后的词再次被替换
    for (const syn of synonyms) {
      replaced.add(syn);
    }
  }

  return result;
}

// ========== 策略2: 句长随机化 ==========

/**
 * 刻意制造不均匀的句子长度分布
 * - 随机合并短句
 * - 随机拆分长句
 * - 制造节奏感
 */
function randomizeSentenceLengths(text: string, aggressive: boolean): string {
  // 按句号分割
  const parts = text.split(/([。！？])/);
  const sentences: Array<{ text: string; punct: string }> = [];

  for (let i = 0; i < parts.length - 1; i += 2) {
    const s = parts[i];
    const p = parts[i + 1] || '';
    if (s.trim()) sentences.push({ text: s, punct: p });
  }
  if (parts.length % 2 === 1 && parts[parts.length - 1].trim()) {
    sentences.push({ text: parts[parts.length - 1], punct: '' });
  }

  if (sentences.length < 4) return text;

  const mergeRate = aggressive ? 0.25 : 0.15;
  const truncateRate = aggressive ? 0.2 : 0.1;
  const result: string[] = [];
  let i = 0;

  while (i < sentences.length) {
    const { text: s, punct: p } = sentences[i];
    const cnLen = (s.match(/[\u4e00-\u9fff]/g) || []).length;

    // 策略A: 合并相邻短句
    if (i + 1 < sentences.length && Math.random() < mergeRate) {
      const next = sentences[i + 1];
      const nextCnLen = (next.text.match(/[\u4e00-\u9fff]/g) || []).length;
      if (cnLen + nextCnLen < 80) {
        result.push(s.trimEnd() + '，' + next.text.trimStart() + next.punct);
        i += 2;
        continue;
      }
    }

    // 策略B: 在逗号处拆分长句
    if (cnLen > 25 && cnLen < 60 && Math.random() < truncateRate) {
      const commaIdx = s.indexOf('，');
      if (commaIdx > 5 && commaIdx < s.length - 5) {
        const first = s.substring(0, commaIdx);
        const rest = s.substring(commaIdx + 1).trim();
        result.push(first + p);
        if (rest) result.push(rest + '。');
        i++;
        continue;
      }
    }

    result.push(s + p);
    i++;
  }

  return result.join('');
}

// ========== 策略3: 噪声表达注入 ==========

/**
 * 在适当位置插入人类化表达
 * - 适度的自我修正（"准确地讲"）
 * - 客观化的不确定性（"在一定程度上"）
 * - 自然过渡（"话说回来"）
 */
function injectNoiseExpressions(text: string, density: number, isAcademic: boolean): string {
  const parts = text.split(/([。！？])/);
  const sentences: Array<{ text: string; punct: string }> = [];

  for (let i = 0; i < parts.length - 1; i += 2) {
    const s = parts[i];
    const p = parts[i + 1] || '';
    if (s.trim()) sentences.push({ text: s, punct: p });
  }

  if (sentences.length < 6) return text;

  // 学术模式只用正式的表达
  const expressions = isAcademic
    ? [...NOISE_EXPRESSIONS.hedging, ...NOISE_EXPRESSIONS.selfCorrection, ...NOISE_EXPRESSIONS.uncertainty]
    : [
        ...NOISE_EXPRESSIONS.hedging,
        ...NOISE_EXPRESSIONS.selfCorrection,
        ...NOISE_EXPRESSIONS.uncertainty,
        ...NOISE_EXPRESSIONS.transitionCasual,
        ...NOISE_EXPRESSIONS.filler,
      ];

  const result: string[] = [];
  const insertInterval = Math.round(1 / density);

  for (let i = 0; i < sentences.length; i++) {
    result.push(sentences[i].text + sentences[i].punct);

    // 每 N 句插入一个噪声表达
    if (i > 0 && i % insertInterval === 0 && i < sentences.length - 1) {
      const expr = expressions[Math.floor(Math.random() * expressions.length)];

      // 插入方式：在句首或逗号后
      if (Math.random() < 0.5 && sentences[i].text.includes('，')) {
        // 在当前句的逗号后插入
        const commaIdx = result[result.length - 1].indexOf('，');
        if (commaIdx > 0 && commaIdx < result[result.length - 1].length - 1) {
          const before = result[result.length - 1].substring(0, commaIdx + 1);
          const after = result[result.length - 1].substring(commaIdx + 1);
          result[result.length - 1] = before + expr + '，' + after;
        }
      }
      // 否则不插入（保持自然）
    }
  }

  return result.join('');
}

// ========== 策略4: 删除 AI 套话 ==========

/**
 * 直接删除或替换掉明显的 AI 痕迹
 */
function removeAITells(text: string): string {
  let result = text;

  // 删除机械连接词（替换为更自然的表达）
  const connectorReplacements: Record<string, string> = {
    '值得注意的是': '要注意',
    '综上所述': '总的来说',
    '不难发现': '可以看到',
    '总而言之': '总之',
    '与此同时': '同时',
    '在此基础上': '在此之上',
    '由此可见': '由此看来',
    '不仅如此': '不止如此',
    '更重要的是': '更关键的是',
    '需要强调的是': '要强调',
    '不可否认': '不能否认',
    '显而易见': '很明显',
    '众所周知': '我们都知道',
    '需要指出的是': '要指出',
    '值得一提的是': '要说的是',
  };

  for (const [old, replacement] of Object.entries(connectorReplacements)) {
    result = result.split(old).join(replacement);
  }

  // 删除空洞宏大词
  const grandWordReplacements: Record<string, string> = {
    '赋能': '帮助',
    '闭环': '完整流程',
    '深度融合': '深度结合',
    '创新驱动': '创新推动',
    '全方位': '全面',
    '多维度': '多角度',
    '系统性': '系统',
    '顶层设计': '整体设计',
    '协同增效': '协同提升',
    '降本增效': '降低成本提高效率',
    '打通壁垒': '消除障碍',
    '底层逻辑': '基本原理',
    '抓手': '切入点',
    '链路': '路径',
    '触达': '到达',
  };

  for (const [old, replacement] of Object.entries(grandWordReplacements)) {
    result = result.split(old).join(replacement);
  }

  // 替换模板句式
  result = result
    .replace(/随着(.*?)的不断发展/g, '$1不断进步')
    .replace(/在(.*?)的背景下/g, '在$1中')
    .replace(/具有重要的理论意义和实践价值/g, '兼具理论和实践意义')
    .replace(/进行了深入分析/g, '深入分析了')
    .replace(/取得了显著的成效/g, '取得了明显效果')
    .replace(/具有广阔的应用前景/g, '应用前景广阔')
    .replace(/引起了广泛关注/g, '受到广泛关注')
    .replace(/提供了有力的支撑/g, '提供了有力支持')
    .replace(/奠定了坚实的基础/g, '打下了基础');

  return result;
}

// ========== DOCX 处理 ==========

import * as JSZip from 'jszip';

function escapeXml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function reconstructParagraphXml(paragraphXml: string, newText: string): string {
  const textTagRegex = /<w:t[^>]*>([\s\S]*?)<\/w:t>/g;
  const matches = Array.from(paragraphXml.matchAll(textTagRegex));
  if (matches.length === 0) return paragraphXml;

  let result = paragraphXml;
  let offset = 0;

  for (let i = 0; i < matches.length; i++) {
    const match = matches[i];
    const start = match.index! + offset;
    const end = start + match[0].length;

    if (i === 0) {
      const tagOpen = match[0].match(/<w:t[^>]*>/)?.[0] || '<w:t>';
      const replacement = `${tagOpen}${escapeXml(newText)}${'</w:t>'}`;
      result = result.substring(0, start) + replacement + result.substring(end);
      offset += replacement.length - match[0].length;
    } else {
      const tagOpen = match[0].match(/<w:t[^>]*>/)?.[0] || '<w:t>';
      const replacement = `${tagOpen}${'</w:t>'}`;
      result = result.substring(0, start) + replacement + result.substring(end);
      offset += replacement.length - match[0].length;
    }
  }

  return result;
}

// ========== 主入口 ==========

export interface RewriteV2Options {
  intensity: 'light' | 'medium' | 'heavy';
  isAcademic?: boolean;
}

export interface RewriteV2Result {
  buffer: ArrayBuffer;
  stats: {
    totalParagraphs: number;
    rewrittenParagraphs: number;
    originalChars: number;
    rewrittenChars: number;
    changes: Array<{ before: string; after: string }>;
  };
}

export async function rewriteDocxV2(
  fileBuffer: ArrayBuffer,
  options: RewriteV2Options
): Promise<RewriteV2Result> {
  const zip = await JSZip.loadAsync(fileBuffer);
  const docXml = await zip.file('word/document.xml')?.async('string');
  if (!docXml) throw new Error('无效的 DOCX 文件');

  // 提取段落
  const paragraphRegex = /<w:p\b[^>]*>([\s\S]*?)<\/w:p>/g;
  const paragraphs: Array<{
    text: string;
    paraXml: string;
    fullMatch: string;
    startOffset: number;
  }> = [];

  let match;
  while ((match = paragraphRegex.exec(docXml)) !== null) {
    const paraXml = match[1];
    const textRegex = /<w:t[^>]*>([\s\S]*?)<\/w:t>/g;
    const texts = Array.from(paraXml.matchAll(textRegex)).map(m => m[1]);
    const fullText = texts.join('');

    if (fullText.trim().length < 10) continue;
    if (/^[\d\s.、]+$/.test(fullText)) continue;

    paragraphs.push({
      text: fullText,
      paraXml,
      fullMatch: match[0],
      startOffset: match.index,
    });
  }

  // 强度参数
  const strengthMap = { light: 0.15, medium: 0.3, heavy: 0.5 };
  const strength = strengthMap[options.intensity];
  const isAcademic = options.isAcademic !== false; // 默认学术模式

  // 逐段改写
  let newDocXml = docXml;
  let rewrittenCount = 0;
  let originalChars = 0;
  let rewrittenChars = 0;
  const changes: Array<{ before: string; after: string }> = [];

  // 从后往前替换
  const sorted = [...paragraphs].sort((a, b) => b.startOffset - a.startOffset);

  for (const para of sorted) {
    originalChars += para.text.length;

    // 应用四步改写
    let rewritten = para.text;
    rewritten = removeAITells(rewritten);
    rewritten = replaceWithLowFreqSynonyms(rewritten, strength);
    rewritten = randomizeSentenceLengths(rewritten, options.intensity === 'heavy');
    rewritten = injectNoiseExpressions(rewritten, strength * 0.5, isAcademic);

    rewrittenChars += rewritten.length;

    if (rewritten !== para.text) {
      const newParaXml = reconstructParagraphXml(para.paraXml, rewritten);
      const paraTag = para.fullMatch.substring(0, para.fullMatch.indexOf('>') + 1);
      const newFullPara = paraTag + newParaXml + '</w:p>';

      const idx = newDocXml.indexOf(para.fullMatch);
      if (idx >= 0) {
        newDocXml = newDocXml.substring(0, idx) + newFullPara + newDocXml.substring(idx + para.fullMatch.length);
      }

      rewrittenCount++;
      if (changes.length < 30) {
        changes.push({
          before: para.text.length > 100 ? para.text.substring(0, 100) + '...' : para.text,
          after: rewritten.length > 100 ? rewritten.substring(0, 100) + '...' : rewritten,
        });
      }
    }
  }

  // 更新 ZIP
  zip.file('word/document.xml', newDocXml);

  const outputBuffer = await zip.generateAsync({
    type: 'arraybuffer',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
  });

  return {
    buffer: outputBuffer,
    stats: {
      totalParagraphs: paragraphs.length,
      rewrittenParagraphs: rewrittenCount,
      originalChars,
      rewrittenChars,
      changes,
    },
  };
}
