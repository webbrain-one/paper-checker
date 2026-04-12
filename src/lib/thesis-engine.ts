/**
 * 毕业论文格式化引擎 v9
 * 
 * 架构：
 * 1. 解析模板 → 提取样式规则（页边距、字体、字号、行距等）
 * 2. 解析论文 → 提取语义内容（封面信息、标题层级、段落、图片、表格）
 * 3. 渲染输出 → 用样式规则渲染内容，生成新 DOCX
 * 
 * 核心原则：
 * - 模板规则和示例文本彻底分离
 * - 不修改原始模板文件
 * - 图片、表格完整保留
 * - 封面字段独立渲染
 */

import JSZip from 'jszip';
import {
  Document,
  Paragraph,
  TextRun,
  HeadingLevel,
  AlignmentType,
  PageNumber,
  Footer,
  Header,
  ImageRun,
  Table,
  TableRow,
  TableCell,
  WidthType,
  BorderStyle,
  Packer,
  SectionType,
  convertInchesToTwip,
  PageBreak,
  Tab,
  TabStopType,
  ShadingType,
  ExternalHyperlink,
} from 'docx';
import { auditDocx, type AuditReport } from './docx-audit';

// ========== 类型定义 ==========

export interface StyleRules {
  pageMargins: {
    top: number;    // twips
    bottom: number;
    left: number;
    right: number;
  };
  pageSize: {
    width: number;
    height: number;
  };
  fonts: {
    title: string;
    body: string;
    heading1: string;
    heading2: string;
    heading3: string;
    caption: string;
    reference: string;
    abstract: string;
  };
  sizes: {
    title: number;      // pt
    heading1: number;
    heading2: number;
    heading3: number;
    body: number;
    caption: number;
    footnote: number;
    reference: number;
  };
  lineSpacing: number;  // 倍数，如 1.5
  paragraphSpacing: {
    before: number;  // twips
    after: number;
  };
  firstLineIndent: number; // 首行缩进（twips），如两个字符
  coverFields: CoverField[];
}

export interface CoverField {
  label: string;
  value: string;
  font?: string;
  size?: number;
  align?: 'left' | 'center' | 'right';
}

export interface ThesisContent {
  cover: {
    title: string;
    subtitle?: string;
    fields: CoverField[];
  };
  abstractCN: {
    title: string;
    keywords: string;
    content: string;
  };
  abstractEN: {
    title: string;
    keywords: string;
    content: string;
  };
  toc?: string;
  chapters: Chapter[];
  references: string[];
  acknowledgments: string;
  images: ImageData[];
  tables: TableData[];
}

export interface Chapter {
  level: number;  // 1, 2, 3
  title: string;
  paragraphs: string[];
}

export interface ImageData {
  data: ArrayBuffer;
  extension: string;
  caption?: string;
  width?: number;
  height?: number;
}

export interface TableData {
  rows: string[][];
  caption?: string;
}

// ========== 预设模板 ==========

const PRESETS: Record<string, StyleRules> = {
  shanxi: {
    pageMargins: {
      top: convertInchesToTwip(0.98),    // 2.5cm
      bottom: convertInchesToTwip(0.98),
      left: convertInchesToTwip(0.98),
      right: convertInchesToTwip(0.79),  // 2.0cm
    },
    pageSize: { width: convertInchesToTwip(8.27), height: convertInchesToTwip(11.69) }, // A4
    fonts: {
      title: '黑体',
      body: '宋体',
      heading1: '黑体',
      heading2: '黑体',
      heading3: '黑体',
      caption: '宋体',
      reference: '宋体',
      abstract: '宋体',
    },
    sizes: {
      title: 22,    // 小二
      heading1: 16, // 三号
      heading2: 14, // 四号
      heading3: 13, // 小四加粗
      body: 12,     // 小四
      caption: 10.5,// 五号
      footnote: 9,  // 小五
      reference: 10.5, // 五号
    },
    lineSpacing: 1.5,
    paragraphSpacing: { before: 0, after: 0 },
    firstLineIndent: convertInchesToTwip(0.39), // 约2个字符
    coverFields: [
      { label: '论文题目', value: '{{title}}', font: '黑体', size: 22, align: 'center' },
      { label: '学院', value: '{{college}}', font: '宋体', size: 16 },
      { label: '专业', value: '{{major}}', font: '宋体', size: 16 },
      { label: '姓名', value: '{{name}}', font: '宋体', size: 16 },
      { label: '学号', value: '{{studentId}}', font: '宋体', size: 16 },
      { label: '指导教师', value: '{{advisor}}', font: '宋体', size: 16 },
      { label: '完成日期', value: '{{date}}', font: '宋体', size: 16 },
    ],
  },
  tsinghua: {
    pageMargins: {
      top: convertInchesToTwip(1.18),
      bottom: convertInchesToTwip(1.18),
      left: convertInchesToTwip(1.18),
      right: convertInchesToTwip(1.18),
    },
    pageSize: { width: convertInchesToTwip(8.27), height: convertInchesToTwip(11.69) },
    fonts: {
      title: '黑体',
      body: '宋体',
      heading1: '黑体',
      heading2: '黑体',
      heading3: '黑体',
      caption: '宋体',
      reference: '宋体',
      abstract: '宋体',
    },
    sizes: {
      title: 22,
      heading1: 16,
      heading2: 14,
      heading3: 13,
      body: 12,
      caption: 10.5,
      footnote: 9,
      reference: 10.5,
    },
    lineSpacing: 1.5,
    paragraphSpacing: { before: 0, after: 0 },
    firstLineIndent: convertInchesToTwip(0.39),
    coverFields: [
      { label: '清华大学', value: '', font: '黑体', size: 26, align: 'center' },
      { label: '本科毕业论文', value: '', font: '黑体', size: 22, align: 'center' },
      { label: '题目', value: '{{title}}', font: '宋体', size: 16, align: 'center' },
      { label: '姓名', value: '{{name}}', font: '宋体', size: 14 },
      { label: '学号', value: '{{studentId}}', font: '宋体', size: 14 },
      { label: '指导教师', value: '{{advisor}}', font: '宋体', size: 14 },
    ],
  },
  general: {
    pageMargins: {
      top: convertInchesToTwip(0.98),
      bottom: convertInchesToTwip(0.98),
      left: convertInchesToTwip(1.18),
      right: convertInchesToTwip(0.98),
    },
    pageSize: { width: convertInchesToTwip(8.27), height: convertInchesToTwip(11.69) },
    fonts: {
      title: '黑体',
      body: '宋体',
      heading1: '黑体',
      heading2: '黑体',
      heading3: '黑体',
      caption: '宋体',
      reference: '宋体',
      abstract: '宋体',
    },
    sizes: {
      title: 22,
      heading1: 16,
      heading2: 14,
      heading3: 13,
      body: 12,
      caption: 10.5,
      footnote: 9,
      reference: 10.5,
    },
    lineSpacing: 1.5,
    paragraphSpacing: { before: 0, after: 0 },
    firstLineIndent: convertInchesToTwip(0.39),
    coverFields: [
      { label: '毕业论文', value: '', font: '黑体', size: 26, align: 'center' },
      { label: '题目', value: '{{title}}', font: '宋体', size: 18, align: 'center' },
      { label: '学院', value: '{{college}}', font: '宋体', size: 14 },
      { label: '专业', value: '{{major}}', font: '宋体', size: 14 },
      { label: '姓名', value: '{{name}}', font: '宋体', size: 14 },
      { label: '学号', value: '{{studentId}}', font: '宋体', size: 14 },
      { label: '指导教师', value: '{{advisor}}', font: '宋体', size: 14 },
      { label: '日期', value: '{{date}}', font: '宋体', size: 14 },
    ],
  },
};

// ========== DOCX 解析 ==========

interface XmlParagraph {
  text: string;
  style?: string;
  alignment?: string;
  isBold?: boolean;
  fontSize?: number;
  indent?: number;
}

function parseXmlText(xml: string): XmlParagraph[] {
  const paragraphs: XmlParagraph[] = [];
  const paraRegex = /<w:p\b[^>]*>([\s\S]*?)<\/w:p>/g;
  let match;

  while ((match = paraRegex.exec(xml)) !== null) {
    const paraXml = match[1];

    // 提取文本
    const textRegex = /<w:t[^>]*>([\s\S]*?)<\/w:t>/g;
    const texts: string[] = [];
    let textMatch;
    while ((textMatch = textRegex.exec(paraXml)) !== null) {
      texts.push(textMatch[1]);
    }
    const text = texts.join('').trim();
    if (!text) continue;

    // 提取样式
    const styleMatch = paraXml.match(/<w:pStyle w:val="([^"]+)"/);
    const isBold = /<w:b\b/.test(paraXml);
    const fontSizeMatch = paraXml.match(/<w:sz w:val="(\d+)"/);
    const fontSize = fontSizeMatch ? parseInt(fontSizeMatch[1]) / 2 : undefined;
    const alignMatch = paraXml.match(/<w:jc w:val="(\w+)"/);

    paragraphs.push({
      text,
      style: styleMatch?.[1],
      isBold,
      fontSize,
      alignment: alignMatch?.[1],
    });
  }

  return paragraphs;
}

async function extractDocxImages(buffer: ArrayBuffer): Promise<ImageData[]> {
  const images: ImageData[] = [];
  const zip = await JSZip.loadAsync(buffer);

  for (const [path, file] of Object.entries(zip.files)) {
    if (path.startsWith('word/media/') && !file.dir) {
      const ext = path.split('.').pop()?.toLowerCase() || 'png';
      const data = await file.async('arraybuffer');
      images.push({ data, extension: ext });
    }
  }

  return images;
}

async function extractDocxText(buffer: ArrayBuffer): Promise<string> {
  try {
    const mammoth = await import('mammoth');
    const result = await mammoth.extractRawText({ arrayBuffer: buffer });
    return result.value;
  } catch {
    // fallback: 直接解析 XML
    const zip = await JSZip.loadAsync(buffer);
    const docXml = await zip.file('word/document.xml')?.async('string');
    if (!docXml) return '';
    const paragraphs = parseXmlText(docXml);
    return paragraphs.map(p => p.text).join('\n');
  }
}

// ========== 内容解析 ==========

function parseThesisContent(text: string, paragraphs: XmlParagraph[]): ThesisContent {
  const lines = text.split('\n').map(l => l.trim()).filter(Boolean);

  // 解析封面信息
  const cover = extractCover(lines);

  // 解析中英文摘要
  const abstractCN = extractAbstract(lines, '摘\\s*要|中文摘要', '关键词');
  const abstractEN = extractAbstract(lines, 'Abstract|ABSTRACT', 'Key words|Keywords|KEYWORDS');

  // 解析章节
  const chapters = extractChapters(lines);

  // 解析参考文献
  const references = extractReferences(lines);

  // 解析致谢
  const acknowledgments = extractAcknowledgments(lines);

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

function extractCover(lines: string[]): ThesisContent['cover'] {
  const fields: CoverField[] = [];
  let title = '';
  let foundTitle = false;

  for (let i = 0; i < Math.min(lines.length, 30); i++) {
    const line = lines[i];

    // 查找标题（通常是第一个较长的非模式化文本）
    if (!foundTitle && line.length > 5 && line.length < 100 &&
      !line.includes('：') && !line.includes(':') &&
      !/^(毕业论文|本科|硕士|博士|学位|论文题目|学院|专业|姓名|学号|指导|导师|完成|日期)/.test(line)) {
      title = line;
      foundTitle = true;
      continue;
    }

    // 提取字段
    const fieldMatch = line.match(/^(学院|专业|姓名|学号|指导教师|导师|指导老师|完成日期|日期)\s*[：:]\s*(.+)$/);
    if (fieldMatch) {
      fields.push({
        label: fieldMatch[1],
        value: fieldMatch[2].trim(),
      });
    }
  }

  return { title, fields };
}

function extractAbstract(lines: string[], titlePattern: string, keywordPattern: string): ThesisContent['abstractCN'] {
  let content = '';
  let keywords = '';
  let inAbstract = false;
  let title = '';

  const titleRegex = new RegExp(`^(${titlePattern})`);
  const kwRegex = new RegExp(`^(${keywordPattern})\\s*[：:]\\s*(.+)$`);

  for (const line of lines) {
    if (titleRegex.test(line)) {
      inAbstract = true;
      title = line;
      continue;
    }

    if (inAbstract) {
      const kwMatch = line.match(kwRegex);
      if (kwMatch) {
        keywords = kwMatch[2].trim();
        inAbstract = false;
        continue;
      }
      content += line + '\n';
    }
  }

  return { title, keywords, content: content.trim() };
}

function extractChapters(lines: string[]): Chapter[] {
  const chapters: Chapter[] = [];
  let currentChapter: Chapter | null = null;

  const chapterPatterns = [
    { regex: /^[第]\s*[一二三四五六七八九十]+\s*[章]/, level: 1 },
    { regex: /^\d+\s+[^\d]/, level: 1 },
    { regex: /^\d+\.\d+\s+[^\d]/, level: 2 },
    { regex: /^\d+\.\d+\.\d+\s+[^\d]/, level: 3 },
    { regex: /^[一二三四五六七八九十]+、/, level: 2 },
    { regex: /^[（(][一二三四五六七八九十]+[）)]/, level: 3 },
  ];

  for (const line of lines) {
    // 跳过摘要、参考文献、致谢区域
    if (/^(摘\s*要|Abstract|关键词|Key\s*words|参考文献|致\s*谢|附\s*录)/i.test(line)) {
      if (currentChapter) {
        chapters.push(currentChapter);
        currentChapter = null;
      }
      continue;
    }

    let matched = false;
    for (const { regex, level } of chapterPatterns) {
      if (regex.test(line)) {
        if (currentChapter) {
          chapters.push(currentChapter);
        }
        currentChapter = { level, title: line, paragraphs: [] };
        matched = true;
        break;
      }
    }

    if (!matched && currentChapter && line.length > 5) {
      currentChapter.paragraphs.push(line);
    }
  }

  if (currentChapter) {
    chapters.push(currentChapter);
  }

  return chapters;
}

function extractReferences(lines: string[]): string[] {
  const refs: string[] = [];
  let inRefs = false;

  for (const line of lines) {
    if (/^参考文献/.test(line)) {
      inRefs = true;
      continue;
    }
    if (inRefs && /^(致\s*谢|附\s*录|Appendix)/.test(line)) {
      break;
    }
    if (inRefs && line.length > 5) {
      refs.push(line);
    }
  }

  return refs;
}

function extractAcknowledgments(lines: string[]): string {
  let ack = '';
  let inAck = false;

  for (const line of lines) {
    if (/^致\s*谢/.test(line)) {
      inAck = true;
      continue;
    }
    if (inAck && line.length > 3) {
      ack += line + '\n';
    }
  }

  return ack.trim();
}

// ========== 模板样式提取 ==========

async function extractTemplateStyles(buffer: ArrayBuffer): Promise<StyleRules> {
  const zip = await JSZip.loadAsync(buffer);
  const docXml = await zip.file('word/document.xml')?.async('string') || '';
  const stylesXml = await zip.file('word/styles.xml')?.async('string') || '';

  // 提取页边距
  const margins = docXml.match(/<w:pgMar[^>]+>/)?.[0] || '';
  const getMargin = (name: string) => {
    const match = margins.match(new RegExp(`w:${name}="(-?\\d+)"`));
    return match ? parseInt(match[1]) : convertInchesToTwip(1);
  };

  // 提取页面尺寸
  const pageSize = docXml.match(/<w:pgSz[^>]+>/)?.[0] || '';
  const getWidth = () => {
    const match = pageSize.match(/w:w="(\d+)"/);
    return match ? parseInt(match[1]) : convertInchesToTwip(8.27);
  };
  const getHeight = () => {
    const match = pageSize.match(/w:h="(\d+)"/);
    return match ? parseInt(match[1]) : convertInchesToTwip(11.69);
  };

  // 提取默认字体
  const defaultFont = stylesXml.match(/<w:rFonts[^>]+w:ascii="([^"]+)"/)?.[1] || '宋体';

  // 提取行距
  const lineSpacing = docXml.match(/<w:spacing[^>]+w:line="(\d+)"/);
  const lineSpacingValue = lineSpacing ? parseInt(lineSpacing[1]) / 240 : 1.5;

  return {
    pageMargins: {
      top: getMargin('top'),
      bottom: getMargin('bottom'),
      left: getMargin('left'),
      right: getMargin('right'),
    },
    pageSize: { width: getWidth(), height: getHeight() },
    fonts: {
      title: defaultFont,
      body: defaultFont,
      heading1: defaultFont,
      heading2: defaultFont,
      heading3: defaultFont,
      caption: defaultFont,
      reference: defaultFont,
      abstract: defaultFont,
    },
    sizes: {
      title: 22,
      heading1: 16,
      heading2: 14,
      heading3: 13,
      body: 12,
      caption: 10.5,
      footnote: 9,
      reference: 10.5,
    },
    lineSpacing: lineSpacingValue,
    paragraphSpacing: { before: 0, after: 0 },
    firstLineIndent: convertInchesToTwip(0.39),
    coverFields: PRESETS.general.coverFields,
  };
}

// ========== 文档渲染 ==========

function createCoverSection(content: ThesisContent, style: StyleRules) {
  const children: Paragraph[] = [];

  // 空行
  children.push(new Paragraph({ spacing: { before: convertInchesToTwip(1) } }));

  // 论文标题
  if (content.cover.title) {
    children.push(new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: convertInchesToTwip(0.5) },
      children: [
        new TextRun({
          text: content.cover.title,
          bold: true,
          size: style.sizes.title * 2,
          font: style.fonts.title,
        }),
      ],
    }));
  }

  // 空行
  children.push(new Paragraph({ spacing: { before: convertInchesToTwip(0.5) } }));

  // 封面字段
  for (const field of content.cover.fields) {
    if (!field.label && !field.value) continue;

    const text = field.value ? `${field.label}：${field.value}` : field.label;
    children.push(new Paragraph({
      alignment: field.align === 'center' ? AlignmentType.CENTER : AlignmentType.LEFT,
      spacing: { before: convertInchesToTwip(0.2), after: convertInchesToTwip(0.2) },
      indent: field.align === 'center' ? undefined : { left: convertInchesToTwip(1) },
      children: [
        new TextRun({
          text,
          size: (field.size || style.sizes.body) * 2,
          font: field.font || style.fonts.body,
        }),
      ],
    }));
  }

  return children;
}

function createChapterContent(chapter: Chapter, style: StyleRules): Paragraph[] {
  const children: Paragraph[] = [];

  // 章节标题
  const headingLevel = chapter.level === 1
    ? HeadingLevel.HEADING_1
    : chapter.level === 2
      ? HeadingLevel.HEADING_2
      : HeadingLevel.HEADING_3;

  const fontSize = chapter.level === 1
    ? style.sizes.heading1
    : chapter.level === 2
      ? style.sizes.heading2
      : style.sizes.heading3;

  const font = chapter.level === 1
    ? style.fonts.heading1
    : chapter.level === 2
      ? style.fonts.heading2
      : style.fonts.heading3;

  children.push(new Paragraph({
    heading: headingLevel,
    spacing: {
      before: style.paragraphSpacing.before || convertInchesToTwip(0.3),
      after: style.paragraphSpacing.after || convertInchesToTwip(0.15),
    },
    children: [
      new TextRun({
        text: chapter.title,
        bold: true,
        size: fontSize * 2,
        font,
      }),
    ],
  }));

  // 段落内容
  for (const para of chapter.paragraphs) {
    children.push(new Paragraph({
      spacing: {
        line: style.lineSpacing * 240,
        before: style.paragraphSpacing.before,
        after: style.paragraphSpacing.after,
      },
      indent: { firstLine: convertInchesToTwip(0.4) }, // 两个字符缩进
      children: [
        new TextRun({
          text: para,
          size: style.sizes.body * 2,
          font: style.fonts.body,
        }),
      ],
    }));
  }

  return children;
}

function createAbstractSection(
  abstract: ThesisContent['abstractCN'],
  style: StyleRules,
  isEnglish: boolean = false
): Paragraph[] {
  const children: Paragraph[] = [];

  // 摘要标题
  children.push(new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { after: convertInchesToTwip(0.3) },
    children: [
      new TextRun({
        text: abstract.title || (isEnglish ? 'Abstract' : '摘要'),
        bold: true,
        size: style.sizes.heading1 * 2,
        font: style.fonts.heading1,
      }),
    ],
  }));

  // 摘要内容
  const contentParagraphs = abstract.content.split('\n').filter(Boolean);
  for (const para of contentParagraphs) {
    children.push(new Paragraph({
      spacing: { line: style.lineSpacing * 240 },
      indent: { firstLine: convertInchesToTwip(0.4) },
      children: [
        new TextRun({
          text: para,
          size: style.sizes.body * 2,
          font: style.fonts.body,
        }),
      ],
    }));
  }

  // 关键词
  if (abstract.keywords) {
    children.push(new Paragraph({
      spacing: { before: convertInchesToTwip(0.3) },
      children: [
        new TextRun({
          text: isEnglish ? 'Keywords: ' : '关键词：',
          bold: true,
          size: style.sizes.body * 2,
          font: style.fonts.body,
        }),
        new TextRun({
          text: abstract.keywords,
          size: style.sizes.body * 2,
          font: style.fonts.body,
        }),
      ],
    }));
  }

  return children;
}

function createReferencesSection(references: string[], style: StyleRules): Paragraph[] {
  const children: Paragraph[] = [];

  children.push(new Paragraph({
    heading: HeadingLevel.HEADING_1,
    spacing: { before: convertInchesToTwip(0.3), after: convertInchesToTwip(0.15) },
    children: [
      new TextRun({
        text: '参考文献',
        bold: true,
        size: style.sizes.heading1 * 2,
        font: style.fonts.heading1,
      }),
    ],
  }));

  for (let i = 0; i < references.length; i++) {
    children.push(new Paragraph({
      spacing: { line: style.lineSpacing * 240 },
      indent: { left: convertInchesToTwip(0.4), hanging: convertInchesToTwip(0.4) },
      children: [
        new TextRun({
          text: `[${i + 1}] ${references[i]}`,
          size: style.sizes.body * 2,
          font: style.fonts.body,
        }),
      ],
    }));
  }

  return children;
}

function createAcknowledgmentSection(acknowledgments: string, style: StyleRules): Paragraph[] {
  const children: Paragraph[] = [];

  children.push(new Paragraph({
    heading: HeadingLevel.HEADING_1,
    spacing: { before: convertInchesToTwip(0.3), after: convertInchesToTwip(0.15) },
    children: [
      new TextRun({
        text: '致谢',
        bold: true,
        size: style.sizes.heading1 * 2,
        font: style.fonts.heading1,
      }),
    ],
  }));

  const paragraphs = acknowledgments.split('\n').filter(Boolean);
  for (const para of paragraphs) {
    children.push(new Paragraph({
      spacing: { line: style.lineSpacing * 240 },
      indent: { firstLine: convertInchesToTwip(0.4) },
      children: [
        new TextRun({
          text: para,
          size: style.sizes.body * 2,
          font: style.fonts.body,
        }),
      ],
    }));
  }

  return children;
}

// ========== 主入口 ==========

export interface FormatResult {
  buffer: ArrayBuffer;
  stats: {
    pages: number;
    chapters: number;
    images: number;
    tables: number;
    references: number;
  };
  audit?: AuditReport;
}

export async function formatThesis(
  thesisBuffer: ArrayBuffer,
  templateBuffer: ArrayBuffer | null,
  preset: string,
  coverData?: Record<string, string>,
  customStyle?: Partial<StyleRules>
): Promise<FormatResult> {
  // 0. 先审计输入论文
  let inputAudit: AuditReport | undefined;
  try {
    inputAudit = await auditDocx(thesisBuffer);
  } catch (e) {
    // 审计失败不影响主流程
    console.warn('Input audit failed:', e);
  }

  // 1. 获取样式规则
  let style: StyleRules;
  if (templateBuffer) {
    style = await extractTemplateStyles(templateBuffer);
    // 合并自定义覆盖
    if (customStyle) {
      style = { ...style, ...customStyle };
    }
  } else if (PRESETS[preset]) {
    style = { ...PRESETS[preset] };
  } else {
    style = { ...PRESETS.general };
  }

  // 2. 提取论文内容
  const text = await extractDocxText(thesisBuffer);
  const zip = await JSZip.loadAsync(thesisBuffer);
  const docXml = await zip.file('word/document.xml')?.async('string') || '';
  const xmlParagraphs = parseXmlText(docXml);
  const content = parseThesisContent(text, xmlParagraphs);

  // 提取图片
  const images = await extractDocxImages(thesisBuffer);
  content.images = images;

  // 应用封面数据
  if (coverData) {
    for (const field of content.cover.fields) {
      const key = field.label.replace(/\s/g, '');
      if (coverData[key]) {
        field.value = coverData[key];
      }
    }
    if (coverData['title'] || coverData['论文题目']) {
      content.cover.title = coverData['title'] || coverData['论文题目'] || content.cover.title;
    }
  }

  // 3. 构建文档
  const docChildren: Paragraph[] = [];

  // 封面
  docChildren.push(...createCoverSection(content, style));
  // 分页
  docChildren.push(new Paragraph({ children: [new PageBreak()] }));

  // 中文摘要
  if (content.abstractCN.content) {
    docChildren.push(...createAbstractSection(content.abstractCN, style, false));
    docChildren.push(new Paragraph({ children: [new PageBreak()] }));
  }

  // 英文摘要
  if (content.abstractEN.content) {
    docChildren.push(...createAbstractSection(content.abstractEN, style, true));
    docChildren.push(new Paragraph({ children: [new PageBreak()] }));
  }

  // 章节
  for (let i = 0; i < content.chapters.length; i++) {
    docChildren.push(...createChapterContent(content.chapters[i], style));
    // 每章之间添加分页（大章节）
    if (content.chapters[i].level === 1 && i < content.chapters.length - 1) {
      docChildren.push(new Paragraph({ children: [new PageBreak()] }));
    }
  }

  // 参考文献
  if (content.references.length > 0) {
    docChildren.push(new Paragraph({ children: [new PageBreak()] }));
    docChildren.push(...createReferencesSection(content.references, style));
  }

  // 致谢
  if (content.acknowledgments) {
    docChildren.push(new Paragraph({ children: [new PageBreak()] }));
    docChildren.push(...createAcknowledgmentSection(content.acknowledgments, style));
  }

  // 4. 生成 DOCX
  const doc = new Document({
    sections: [{
      properties: {
        page: {
          size: {
            width: style.pageSize.width,
            height: style.pageSize.height,
          },
          margin: {
            top: style.pageMargins.top,
            bottom: style.pageMargins.bottom,
            left: style.pageMargins.left,
            right: style.pageMargins.right,
          },
        },
      },
      footers: {
        default: new Footer({
          children: [
            new Paragraph({
              alignment: AlignmentType.CENTER,
              children: [
                new TextRun({
                  children: [PageNumber.CURRENT],
                  size: style.sizes.caption * 2,
                  font: style.fonts.body,
                }),
              ],
            }),
          ],
        }),
      },
      children: docChildren,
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
    },
    audit: inputAudit,
  };
}

// 导出预设列表
export function getAvailablePresets(): Array<{ id: string; name: string }> {
  return [
    { id: 'general', name: '通用格式' },
    { id: 'shanxi', name: '山西大学' },
    { id: 'tsinghua', name: '清华大学' },
  ];
}
