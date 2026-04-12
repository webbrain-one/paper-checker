/**
 * 模块化论文格式化引擎 v10
 * 
 * 架构：每个模块独立渲染，最后组合成完整文档
 * - 封面模块
 * - 目录模块
 * - 摘要模块（中/英）
 * - 章节模块
 * - 图片模块
 * - 参考文献模块
 * - 致谢模块
 */
import {
  Document, Paragraph, TextRun, HeadingLevel, AlignmentType,
  PageNumber, Footer, Header, Packer, convertInchesToTwip, PageBreak,
  ImageRun, Table, TableRow, TableCell, WidthType, BorderStyle,
} from 'docx';
import * as JSZip from 'jszip';
import type {
  TemplateConfig, ThesisStructure, FormatResult,
  FontConfig, SpacingConfig, ChapterStructure, ImageStructure, TableStructure,
} from './types';

// ========== 深合并 ==========

function deepMerge(target: any, source: any): any {
  const result = { ...target };
  for (const key of Object.keys(source)) {
    if (source[key] && typeof source[key] === 'object' && !Array.isArray(source[key])) {
      result[key] = deepMerge(result[key] || {}, source[key]);
    } else if (source[key] !== undefined) {
      result[key] = source[key];
    }
  }
  return result;
}

// ========== 辅助函数 ==========

function makeRun(text: string, font: FontConfig): TextRun {
  return new TextRun({
    text,
    font: { ascii: font.ascii, eastAsia: font.eastAsia },
    size: font.size,
    bold: font.bold,
    color: font.color,
  });
}

function makeSpacing(sp: SpacingConfig) {
  return {
    line: sp.line,
    before: sp.before,
    after: sp.after,
    ...(sp.firstLineIndent !== undefined ? { indent: { firstLine: sp.firstLineIndent } } : {}),
  };
}

function alignmentType(a: string): typeof AlignmentType[keyof typeof AlignmentType] {
  switch (a) {
    case 'center': return AlignmentType.CENTER;
    case 'right': return AlignmentType.RIGHT;
    case 'both': return AlignmentType.JUSTIFIED;
    default: return AlignmentType.LEFT;
  }
}

function headingLevel(level: number): typeof HeadingLevel[keyof typeof HeadingLevel] {
  switch (level) {
    case 1: return HeadingLevel.HEADING_1;
    case 2: return HeadingLevel.HEADING_2;
    case 3: return HeadingLevel.HEADING_3;
    default: return HeadingLevel.HEADING_1;
  }
}

function chineseNumber(n: number): string {
  const chars = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十',
    '十一', '十二', '十三', '十四', '十五', '十六', '十七', '十八', '十九', '二十'];
  return chars[n] || String(n);
}

function formatNumbering(format: string, style: string, ...nums: number[]): string {
  let result = format;
  nums.forEach((n, i) => {
    const placeholder = `{${i}}`;
    let val: string;
    if (style === 'chinese') {
      val = chineseNumber(n);
    } else {
      val = String(n);
    }
    result = result.replace(placeholder, val);
  });
  return result;
}

// ========== 清理文本 ==========

function cleanText(text: string): string {
  return text
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    // 清理 Markdown 残留
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/\*(.+?)\*/g, '$1')
    .replace(/`(.+?)`/g, '$1')
    .replace(/#{1,6}\s*/g, '')
    // 清理 HTML 残留
    .replace(/<[^>]+>/g, '')
    // 规范化标点
    .replace(/\u3000/g, '　') // 全角空格
    .trim();
}

// ========== 模块：封面 ==========

function renderCover(content: ThesisStructure, config: TemplateConfig): Paragraph[] {
  if (!config.cover.enabled) return [];
  const { cover } = config;
  const children: Paragraph[] = [];

  // 上方空白
  children.push(new Paragraph({ spacing: { before: cover.spacing.schoolToType } }));

  // 学校名称
  if (content.cover.schoolName) {
    children.push(new Paragraph({
      alignment: AlignmentType.CENTER,
      children: [makeRun(content.cover.schoolName, cover.schoolName)],
    }));
  }

  // 论文类型
  if (content.cover.thesisType) {
    children.push(new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: cover.spacing.typeToTitle },
      children: [makeRun(content.cover.thesisType, cover.thesisType)],
    }));
  }

  // 空行
  children.push(new Paragraph({ spacing: { before: cover.spacing.titleToFields } }));

  // 标题
  if (content.cover.title) {
    children.push(new Paragraph({
      alignment: AlignmentType.CENTER,
      children: [makeRun(content.cover.title, cover.title)],
    }));
  }

  // 空行
  children.push(new Paragraph({ spacing: { before: cover.spacing.titleToFields } }));

  // 封面字段
  for (const fieldConfig of cover.fields) {
    const value = content.cover.fields.find(f => f.key === fieldConfig.key)?.value || '';
    if (!value) continue;

    children.push(new Paragraph({
      spacing: { before: cover.spacing.fieldGap, after: cover.spacing.fieldGap },
      indent: { left: convertInchesToTwip(1.5) },
      children: [
        makeRun(fieldConfig.label + fieldConfig.separator, fieldConfig.labelFont),
        makeRun(value, fieldConfig.valueFont),
      ],
    }));
  }

  return children;
}

// ========== 模块：目录 ==========

function renderToc(config: TemplateConfig): Paragraph[] {
  if (!config.toc.enabled) return [];
  const { toc } = config;

  return [
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: makeSpacing(toc.titleSpacing),
      children: [makeRun('目  录', toc.title)],
    }),
    new Paragraph({
      spacing: { before: 200 },
      children: [new TextRun({
        text: '（请在 Word 中右键此处，选择"更新域"来自动生成目录）',
        italics: true,
        size: 18,
        font: { eastAsia: '宋体' },
        color: '999999',
      })],
    }),
    new Paragraph({ children: [new PageBreak()] }),
  ];
}

// ========== 模块：摘要 ==========

function renderAbstract(content: ThesisStructure, config: TemplateConfig): Paragraph[] {
  if (!config.abstract.enabled) return [];
  const { abstract } = config;
  const children: Paragraph[] = [];

  // 中文摘要
  if (abstract.showChinese && content.abstractCN.content) {
    children.push(new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: makeSpacing({ line: 240, before: convertInchesToTwip(0.2), after: convertInchesToTwip(0.3) }),
      children: [makeRun(content.abstractCN.title || '摘  要', abstract.title)],
    }));

    for (const para of content.abstractCN.content.split('\n').filter(Boolean)) {
      children.push(new Paragraph({
        spacing: makeSpacing(abstract.spacing),
        alignment: alignmentType(config.body.alignment),
        children: [makeRun(cleanText(para), abstract.contentFont)],
      }));
    }

    // 关键词
    if (content.abstractCN.keywords) {
      children.push(new Paragraph({
        spacing: { before: convertInchesToTwip(0.2) },
        children: [
          makeRun(config.keywords.chinese.label, config.keywords.chinese.labelFont),
          makeRun(content.abstractCN.keywords, config.keywords.chinese.valueFont),
        ],
      }));
    }

    if (abstract.pageBreakBetween) {
      children.push(new Paragraph({ children: [new PageBreak()] }));
    }
  }

  // 英文摘要
  if (abstract.showEnglish && content.abstractEN.content) {
    children.push(new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: makeSpacing({ line: 240, before: convertInchesToTwip(0.2), after: convertInchesToTwip(0.3) }),
      children: [makeRun(content.abstractEN.title || 'Abstract', abstract.title)],
    }));

    for (const para of content.abstractEN.content.split('\n').filter(Boolean)) {
      children.push(new Paragraph({
        spacing: makeSpacing(abstract.spacing),
        alignment: alignmentType(config.body.alignment),
        children: [makeRun(cleanText(para), abstract.contentFont)],
      }));
    }

    if (content.abstractEN.keywords) {
      children.push(new Paragraph({
        spacing: { before: convertInchesToTwip(0.2) },
        children: [
          makeRun(config.keywords.english.label, config.keywords.english.labelFont),
          makeRun(content.abstractEN.keywords, config.keywords.english.valueFont),
        ],
      }));
    }

    children.push(new Paragraph({ children: [new PageBreak()] }));
  }

  return children;
}

// ========== 模块：章节 ==========

function renderChapters(chapters: ChapterStructure[], config: TemplateConfig): Paragraph[] {
  const children: Paragraph[] = [];

  for (const chapter of chapters) {
    const headingConf = chapter.level === 1 ? config.headings.h1
      : chapter.level === 2 ? config.headings.h2
        : config.headings.h3;

    // 章节标题
    children.push(new Paragraph({
      heading: headingLevel(chapter.level),
      alignment: alignmentType(headingConf.alignment),
      spacing: makeSpacing(headingConf.spacing),
      children: [makeRun(cleanText(chapter.title), headingConf.font)],
    }));

    // 段落
    for (const para of chapter.paragraphs) {
      children.push(new Paragraph({
        spacing: makeSpacing(config.body.spacing),
        alignment: alignmentType(config.body.alignment),
        children: [makeRun(cleanText(para), config.body.font)],
      }));
    }

    // 递归子章节
    if (chapter.subChapters?.length) {
      children.push(...renderChapters(chapter.subChapters, config));
    }
  }

  return children;
}

// ========== 模块：图片 ==========

function renderImages(images: ImageStructure[], config: TemplateConfig): Paragraph[] {
  if (!config.image.enabled || images.length === 0) return [];
  const children: Paragraph[] = [];

  for (const img of images) {
    try {
      const imgRun = new ImageRun({
        data: Buffer.from(img.data),
        transformation: {
          width: img.width || 400,
          height: img.height || 300,
        },
      } as any);

      children.push(new Paragraph({
        alignment: alignmentType(img.alignment || config.image.alignment),
        spacing: makeSpacing(config.image.spacing),
        children: [imgRun],
      }));

      // 图注
      if (img.caption) {
        children.push(new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { after: config.image.spacing.after },
          children: [makeRun(img.caption, config.image.captionFont)],
        }));
      }
    } catch (e) {
      // 图片处理失败，跳过
      console.warn('Image render failed:', e);
    }
  }

  return children;
}

// ========== 模块：参考文献 ==========

function renderReferences(references: string[], config: TemplateConfig): Paragraph[] {
  if (!config.reference.enabled || references.length === 0) return [];
  const children: Paragraph[] = [];

  children.push(new Paragraph({
    heading: HeadingLevel.HEADING_1,
    spacing: makeSpacing(config.reference.titleSpacing),
    children: [makeRun('参考文献', config.reference.title)],
  }));

  for (let i = 0; i < references.length; i++) {
    const numText = config.reference.numberingFormat.replace('{0}', String(i + 1));
    children.push(new Paragraph({
      spacing: makeSpacing(config.reference.contentSpacing),
      indent: { hanging: config.reference.indentHanging },
      children: [
        makeRun(numText + ' ', config.reference.contentFont),
        makeRun(cleanText(references[i]), config.reference.contentFont),
      ],
    }));
  }

  return children;
}

// ========== 模块：致谢 ==========

function renderAcknowledgment(acknowledgments: string, config: TemplateConfig): Paragraph[] {
  if (!config.acknowledgment.enabled || !acknowledgments) return [];
  const children: Paragraph[] = [];

  children.push(new Paragraph({
    heading: HeadingLevel.HEADING_1,
    spacing: makeSpacing(config.acknowledgment.titleSpacing),
    children: [makeRun('致  谢', config.acknowledgment.title)],
  }));

  for (const para of acknowledgments.split('\n').filter(Boolean)) {
    children.push(new Paragraph({
      spacing: makeSpacing(config.acknowledgment.contentSpacing),
      alignment: alignmentType(config.body.alignment),
      children: [makeRun(cleanText(para), config.acknowledgment.contentFont)],
    }));
  }

  return children;
}

// ========== 内容解析 ==========

async function extractText(buffer: ArrayBuffer): Promise<string> {
  try {
    const mammoth = await import('mammoth');
    const result = await mammoth.extractRawText({ arrayBuffer: buffer });
    return result.value;
  } catch {
    const zip = await JSZip.loadAsync(buffer);
    const xml = await zip.file('word/document.xml')?.async('string') || '';
    return xml.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  }
}

async function extractImagesFromDocx(buffer: ArrayBuffer): Promise<ImageStructure[]> {
  const images: ImageStructure[] = [];
  try {
    const zip = await JSZip.loadAsync(buffer);
    let idx = 0;
    for (const [path, file] of Object.entries(zip.files)) {
      if (path.startsWith('word/media/') && !file.dir) {
        const ext = path.split('.').pop()?.toLowerCase() || 'png';
        const data = await file.async('arraybuffer');
        images.push({ index: idx++, data, ext });
      }
    }
  } catch { /* */ }
  return images;
}

function parseContent(text: string): ThesisStructure {
  const lines = text.split('\n').map(l => l.trim());

  // 封面
  const cover = parseCover(lines);

  // 摘要
  const abstractCN = parseAbstractSection(lines, ['摘\\s*要', '中文摘要'], '关键词');
  const abstractEN = parseAbstractSection(lines, ['Abstract', 'ABSTRACT'], 'Key.?words|Keywords');

  // 章节
  const chapters = parseChapters(lines);

  // 参考文献
  const references = parseReferences(lines);

  // 致谢
  const acknowledgments = parseAcknowledgments(lines);

  return {
    cover,
    abstractCN,
    abstractEN,
    chapters,
    references,
    acknowledgments,
    images: [],
    tables: [],
  };
}

function parseCover(lines: string[]): ThesisStructure['cover'] {
  let title = '';
  let schoolName = '';
  let thesisType = '';
  const fields: { key: string; value: string }[] = [];

  const fieldPatterns: Record<string, RegExp> = {
    college: /^学院\s*[：:]\s*(.+)$/,
    major: /^专业\s*[：:]\s*(.+)$/,
    name: /^姓\s*名\s*[：:]\s*(.+)$/,
    studentId: /^学\s*号\s*[：:]\s*(.+)$/,
    advisor: /^(?:指导教师|导师)\s*[：:]\s*(.+)$/,
    date: /^(?:完成日期|日期)\s*[：:]\s*(.+)$/,
  };

  for (let i = 0; i < Math.min(lines.length, 25); i++) {
    const line = lines[i];
    if (!line) continue;

    // 学校名称
    if (!schoolName && /大学$/.test(line) && line.length < 30) {
      schoolName = line;
      continue;
    }

    // 论文类型
    if (!thesisType && /^(本科|硕士|博士)?(毕业|学位)?论文$/.test(line)) {
      thesisType = line;
      continue;
    }

    // 标题（较长的非字段文本）
    if (!title && line.length > 8 && line.length < 80 &&
      !line.includes('：') && !line.includes(':') &&
      !/^(学院|专业|姓名|学号|指导|导师|日期|完成)/.test(line) &&
      !/^(毕业|本科|硕士|博士|论文)$/.test(line)) {
      title = line;
      continue;
    }

    // 字段
    for (const [key, pattern] of Object.entries(fieldPatterns)) {
      const match = line.match(pattern);
      if (match) {
        fields.push({ key, value: match[1].trim() });
        break;
      }
    }
  }

  return { title, schoolName, thesisType, fields };
}

function parseAbstractSection(
  lines: string[],
  titlePatterns: string[],
  keywordPattern: string
): { title: string; content: string; keywords: string } {
  let content = '';
  let keywords = '';
  let inSection = false;
  let title = '';

  const titleRegex = new RegExp(`^(${titlePatterns.join('|')})`, 'i');
  const kwRegex = new RegExp(`^${keywordPattern}\\s*[：:]\\s*(.+)$`, 'i');

  for (const line of lines) {
    if (titleRegex.test(line)) {
      inSection = true;
      title = line;
      continue;
    }

    if (inSection) {
      const kwMatch = line.match(kwRegex);
      if (kwMatch) {
        keywords = kwMatch[1].trim();
        inSection = false;
        continue;
      }
      // 遇到下一个大标题就停止
      if (/^(摘\s*要|Abstract|引\s*言|第[一二三四五六七八九十]+章|参考文献|致\s*谢)/i.test(line) && line !== title) {
        inSection = false;
        continue;
      }
      if (line) content += line + '\n';
    }
  }

  return { title, content: content.trim(), keywords };
}

function parseChapters(lines: string[]): ChapterStructure[] {
  const chapters: ChapterStructure[] = [];
  let current: ChapterStructure | null = null;

  const patterns = [
    { regex: /^第\s*[一二三四五六七八九十]+\s*[章节]/, level: 1 },
    { regex: /^\d+\.\s+[^\d]/, level: 1 },
    { regex: /^\d+\.\d+\s+[^\d]/, level: 2 },
    { regex: /^\d+\.\d+\.\d+\s+[^\d]/, level: 3 },
    { regex: /^[一二三四五六七八九十]+、/, level: 2 },
    { regex: /^[（(][一二三四五六七八九十]+[）)]/, level: 3 },
    { regex: /^\d+\s+[A-Z]/, level: 1 },  // "1 Introduction"
  ];

  for (const line of lines) {
    if (!line) continue;

    // 跳过摘要、参考文献、致谢区域
    if (/^(摘\s*要|Abstract|关键词|Key\s*words|参考文献|致\s*谢|附\s*录)/i.test(line)) {
      if (current) { chapters.push(current); current = null; }
      continue;
    }

    let matched = false;
    for (const { regex, level } of patterns) {
      if (regex.test(line)) {
        if (current) chapters.push(current);
        current = { level, title: line, paragraphs: [] };
        matched = true;
        break;
      }
    }

    if (!matched && current && line.length > 5) {
      current.paragraphs.push(line);
    }
  }
  if (current) chapters.push(current);

  return chapters;
}

function parseReferences(lines: string[]): string[] {
  const refs: string[] = [];
  let inRefs = false;

  for (const line of lines) {
    if (/^参考文献/.test(line)) { inRefs = true; continue; }
    if (inRefs && /^(致\s*谢|附\s*录)/.test(line)) break;
    if (inRefs && line.length > 5) {
      // 去掉编号
      const cleaned = line.replace(/^\[?\d+\]?\s*\.?\s*/, '');
      refs.push(cleaned || line);
    }
  }

  return refs;
}

function parseAcknowledgments(lines: string[]): string {
  let ack = '';
  let inAck = false;

  for (const line of lines) {
    if (/^致\s*谢/.test(line)) { inAck = true; continue; }
    if (inAck && line.length > 3) ack += line + '\n';
  }

  return ack.trim();
}

// ========== 主入口 ==========

export async function formatThesisModular(
  thesisBuffer: ArrayBuffer,
  templateBuffer: ArrayBuffer | null,
  preset: string,
  configOverrides?: Record<string, any>,
  coverData?: Record<string, string>,
): Promise<FormatResult> {
  const warnings: string[] = [];
  const sectionsProcessed: string[] = [];

  // 动态导入配置
  const { getPresetConfig } = await import('./defaults');
  let config = getPresetConfig(preset);

  // 深合并配置覆盖（避免丢失嵌套属性）
  if (configOverrides) {
    config = deepMerge(config, configOverrides) as TemplateConfig;
  }

  // 解析论文内容
  const text = await extractText(thesisBuffer);
  const content = parseContent(text);
  content.images = await extractImagesFromDocx(thesisBuffer);

  // 应用封面数据
  if (coverData) {
    for (const [key, value] of Object.entries(coverData)) {
      if (key === 'title' || key === '论文题目') {
        content.cover.title = value;
      } else if (key === 'schoolName') {
        content.cover.schoolName = value;
      } else {
        const existing = content.cover.fields.find(f => f.key === key);
        if (existing) existing.value = value;
        else content.cover.fields.push({ key, value });
      }
    }
  }

  // 组装文档各模块
  const children: Paragraph[] = [];

  // 1. 封面
  if (config.cover.enabled) {
    children.push(...renderCover(content, config));
    children.push(new Paragraph({ children: [new PageBreak()] }));
    sectionsProcessed.push('封面');
  }

  // 2. 目录
  if (config.toc.enabled) {
    children.push(...renderToc(config));
    sectionsProcessed.push('目录');
  }

  // 3. 摘要
  if (config.abstract.enabled) {
    children.push(...renderAbstract(content, config));
    sectionsProcessed.push('摘要');
  }

  // 4. 章节
  if (content.chapters.length > 0) {
    children.push(...renderChapters(content.chapters, config));
    sectionsProcessed.push('章节');
  }

  // 5. 图片（单独处理未嵌入章节的图片）
  if (content.images.length > 0) {
    children.push(...renderImages(content.images, config));
    sectionsProcessed.push('图片');
  }

  // 6. 参考文献
  if (config.reference.enabled && content.references.length > 0) {
    children.push(new Paragraph({ children: [new PageBreak()] }));
    children.push(...renderReferences(content.references, config));
    sectionsProcessed.push('参考文献');
  }

  // 7. 致谢
  if (config.acknowledgment.enabled && content.acknowledgments) {
    children.push(new Paragraph({ children: [new PageBreak()] }));
    children.push(...renderAcknowledgment(content.acknowledgments, config));
    sectionsProcessed.push('致谢');
  }

  if (children.length === 0) {
    children.push(new Paragraph({
      children: [new TextRun({ text: '未能从论文中提取到有效内容。请检查文件格式。', size: 24 })],
    }));
    warnings.push('论文内容为空');
  }

  // 生成文档
  const doc = new Document({
    sections: [{
      properties: {
        page: {
          size: { width: config.page.width, height: config.page.height },
          margin: {
            top: config.page.marginTop,
            bottom: config.page.marginBottom,
            left: config.page.marginLeft,
            right: config.page.marginRight,
          },
        },
      },
      footers: {
        default: new Footer({
          children: [
            new Paragraph({
              alignment: alignmentType(config.footer.pageNumberPosition),
              children: [makeRun('', config.footer.pageNumberFont), new TextRun({ children: [PageNumber.CURRENT], size: config.footer.pageNumberFont.size })],
            }),
          ],
        }),
      },
      children,
    }],
  });

  const buffer = await Packer.toBuffer(doc);

  return {
    buffer: buffer.buffer as ArrayBuffer,
    stats: {
      pages: Math.ceil(text.length / 800),
      chapters: content.chapters.length,
      images: content.images.length,
      tables: content.tables.length,
      references: content.references.length,
      sectionsProcessed,
    },
    warnings,
  };
}
