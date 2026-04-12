/**
 * LLM 驱动的 DOCX 语义级改写引擎
 *
 * 与机械同义替换不同，这里用大模型：
 * 1. 理解段落语义，重新组织表达
 * 2. 调整句式结构，拆分/合并句子
 * 3. 增加个性化表达，减少AI痕迹
 * 4. 保留专业术语和核心观点
 * 5. 保持学术性但增加"人味"
 */

import * as JSZip from 'jszip';
import { callLLMWithRetry } from './llm';

interface RewriteOptions {
  intensity: 'light' | 'medium' | 'heavy';
  preserveKeyTerms: boolean;
}

interface ParagraphInfo {
  text: string;
  paragraphXml: string;
  fullMatch: string;
  index: number;
  startOffset: number;
}

/**
 * 构建改写 prompt
 */
function buildRewritePrompt(text: string, intensity: 'light' | 'medium' | 'heavy'): string {
  const intensityGuide = {
    light: `轻度改写：
- 主要做同义词替换（每个句子换 1-2 个词）
- 轻微调整句序
- 保留原句式结构为主`,

    medium: `中度改写：
- 同义词替换 + 句式调整
- 适当拆分过长的句子
- 调整段落内部逻辑顺序
- 将一些被动句改为主动句，或反之
- 去掉明显的AI套话（如"值得注意的是""需要指出的是"）`,

    heavy: `重度改写：
- 大幅重组句子结构
- 拆分长句为短句，或合并短句为长句
- 改变论证角度和切入点
- 增加个性化的过渡和连接
- 尽可能让文字有"人味"
- 可以适当增加口语化的学术表达`,
  };

  return `你是一位专业的学术论文降重专家。你的任务是改写以下段落，降低其被检测为 AI 生成的概率。

改写要求：
${intensityGuide[intensity]}

核心原则：
1. **绝对不能改变原意** — 所有学术观点、数据、结论必须保留
2. **保留专业术语** — 化学名词、专业词汇、公式不要改
3. **保持学术风格** — 不要变成口语，但要更像"人写的论文"
4. **减少AI痕迹** — 避免"首先...其次...最后"、"值得注意的是"、"一方面...另一方面"等套路

改写技巧：
- 用更具体的表达替代抽象概括
- 偶尔用不太"完美"的连接词（如"紧接着""回头看""有趣的是"）
- 句子长短交替，不要全是长句或全是短句
- 可以加入"本实验发现""对比数据可见"等带视角的表达

请直接输出改写后的文本，不要加任何解释或前缀。

原文：
${text}`;
}

/**
 * 批量改写段落（并发控制）
 */
async function rewriteBatch(
  paragraphs: ParagraphInfo[],
  options: RewriteOptions,
  concurrency = 3
): Promise<Map<number, string>> {
  const results = new Map<number, string>();
  const queue = [...paragraphs];

  async function worker() {
    while (queue.length > 0) {
      const para = queue.shift()!;
      if (para.text.trim().length < 15) continue;

      try {
        const prompt = buildRewritePrompt(para.text, options.intensity);
        const rewritten = await callLLMWithRetry(
          [
            {
              role: 'system',
              content: '你是学术论文改写专家。只输出改写后的内容，不要任何额外说明。保留所有专业术语和关键数据。',
            },
            { role: 'user', content: prompt },
          ],
          { temperature: options.intensity === 'heavy' ? 0.9 : options.intensity === 'medium' ? 0.7 : 0.5, maxTokens: 2000 }
        );

        // 清理 LLM 返回的内容（去掉可能的引号、前缀等）
        let cleaned = rewritten.trim();
        // 去掉可能的 "改写后：" 等前缀
        cleaned = cleaned.replace(/^(改写后：?|改写结果：?|以下是改写后的内容：?)\s*/i, '');
        // 去掉首尾引号
        cleaned = cleaned.replace(/^["'""]|["'""]$/g, '');

        if (cleaned.length > 5 && cleaned !== para.text) {
          results.set(para.index, cleaned);
        }
      } catch (e) {
        console.error(`段落 ${para.index} 改写失败:`, e);
      }
    }
  }

  // 并发执行
  await Promise.all(Array.from({ length: concurrency }, () => worker()));
  return results;
}

/**
 * XML 转义
 */
function escapeXml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/**
 * 重建段落 XML
 */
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

/**
 * 主入口：LLM 改写 DOCX
 */
export interface LLMRewriteResult {
  buffer: ArrayBuffer;
  stats: {
    totalParagraphs: number;
    rewrittenParagraphs: number;
    originalChars: number;
    rewrittenChars: number;
    llmCalls: number;
    changes: Array<{ before: string; after: string }>;
  };
}

export async function rewriteDocxWithLLM(
  fileBuffer: ArrayBuffer,
  options: RewriteOptions
): Promise<LLMRewriteResult> {
  const zip = await JSZip.loadAsync(fileBuffer);

  const docXml = await zip.file('word/document.xml')?.async('string');
  if (!docXml) {
    throw new Error('无效的 DOCX 文件：缺少 document.xml');
  }

  // 提取所有段落
  const paragraphRegex = /<w:p\b[^>]*>([\s\S]*?)<\/w:p>/g;
  const paragraphs: ParagraphInfo[] = [];
  let match;

  while ((match = paragraphRegex.exec(docXml)) !== null) {
    const paraXml = match[1];
    const textRegex = /<w:t[^>]*>([\s\S]*?)<\/w:t>/g;
    const texts = Array.from(paraXml.matchAll(textRegex)).map(m => m[1]);
    const fullText = texts.join('');

    if (fullText.trim().length < 15) continue;
    if (/^[\d\s.、]+$/.test(fullText)) continue;

    paragraphs.push({
      text: fullText,
      paragraphXml: paraXml,
      fullMatch: match[0],
      index: paragraphs.length,
      startOffset: match.index,
    });
  }

  // LLM 批量改写
  const rewriteResults = await rewriteBatch(paragraphs, options);

  // 重建 DOCX XML
  let newDocXml = docXml;
  let totalOffset = 0;
  let rewrittenCount = 0;
  let originalChars = 0;
  let rewrittenChars = 0;
  const changes: Array<{ before: string; after: string }> = [];

  // 从后往前替换，避免 offset 变化影响
  const sortedParas = [...paragraphs].sort((a, b) => b.startOffset - a.startOffset);

  for (const para of sortedParas) {
    const newText = rewriteResults.get(para.index);
    if (!newText) {
      originalChars += para.text.length;
      rewrittenChars += para.text.length;
      continue;
    }

    originalChars += para.text.length;
    rewrittenChars += newText.length;

    // 找到原文在 docXml 中的位置（考虑前面的修改偏移）
    const oldPara = para.fullMatch;
    const newParaXml = reconstructParagraphXml(para.paragraphXml, newText);
    const paraTag = oldPara.substring(0, oldPara.indexOf('>') + 1);
    const newFullPara = paraTag + newParaXml + '</w:p>';

    // 在当前 docXml 中找到这个段落
    const currentIdx = newDocXml.indexOf(oldPara);
    if (currentIdx >= 0) {
      newDocXml = newDocXml.substring(0, currentIdx) + newFullPara + newDocXml.substring(currentIdx + oldPara.length);
    }

    rewrittenCount++;
    if (changes.length < 30) {
      changes.push({
        before: para.text.length > 100 ? para.text.substring(0, 100) + '...' : para.text,
        after: newText.length > 100 ? newText.substring(0, 100) + '...' : newText,
      });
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
      llmCalls: rewriteResults.size,
      changes,
    },
  };
}
