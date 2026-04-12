// 论文格式化引擎
// 根据用户要求的格式规范，自动处理 Word 文档排版

import {
  Document,
  Packer,
  Paragraph,
  TextRun,
  HeadingLevel,
  AlignmentType,
  PageBreak,
  SectionType,
  BorderStyle,
  TabStopPosition,
  TabStopType,
  convertInchesToTwip,
  LevelFormat,
  ParagraphChild,
} from 'docx';
import { saveAs } from 'file-saver';

// ============ 格式定义 ============

export interface ThesisFormat {
  name: string;                    // 格式名称
  description: string;             // 格式描述
  
  // 页面设置
  page: {
    width: number;                 // 页面宽度 (cm)
    height: number;                // 页面高度 (cm)
    marginTop: number;             // 上边距 (cm)
    marginBottom: number;          // 下边距 (cm)
    marginLeft: number;            // 左边距 (cm)
    marginRight: number;           // 右边距 (cm)
  };
  
  // 正文格式
  body: {
    fontFamily: string;            // 字体
    fontSize: number;              // 字号 (pt)
    lineSpacing: number;           // 行距 (倍数)
    firstLineIndent: number;       // 首行缩进 (字符)
    paragraphSpacing: number;      // 段后间距 (pt)
  };
  
  // 标题格式
  headings: {
    h1: HeadingStyle;             // 一级标题
    h2: HeadingStyle;             // 二级标题
    h3: HeadingStyle;             // 三级标题
  };
  
  // 摘要格式
  abstract: {
    titleFontFamily: string;       // 摘要标题字体
    titleFontSize: number;         // 摘要标题字号
    contentFontFamily: string;     // 摘要内容字体
    contentFontSize: number;       // 摘要内容字号
    lineSpacing: number;           // 行距
    keywords: string;              // 关键词提示
  };
  
  // 参考文献格式
  references: {
    style: 'gb-t-7714' | 'apa' | 'mla' | 'custom';  // 引用格式
    fontFamily: string;
    fontSize: number;
    lineSpacing: number;
  };
  
  // 页码
  pageNumber: {
    position: 'bottom-center' | 'bottom-right' | 'top-center';
    format: '1' | '-1-' | '1/N';
  };
}

export interface HeadingStyle {
  fontFamily: string;
  fontSize: number;
  bold: boolean;
  alignment: 'left' | 'center' | 'right';
  spacingBefore: number;           // 段前间距 (pt)
  spacingAfter: number;            // 段后间距 (pt)
}

// ============ 预设格式模板 ============

export const formatPresets: Record<string, ThesisFormat> = {
  'general-cn': {
    name: '通用本科论文格式',
    description: '适用于大多数中国高校本科毕业论文',
    page: {
      width: 21,
      height: 29.7,
      marginTop: 2.54,
      marginBottom: 2.54,
      marginLeft: 3.17,
      marginRight: 3.17,
    },
    body: {
      fontFamily: '宋体',
      fontSize: 12,
      lineSpacing: 1.5,
      firstLineIndent: 2,
      paragraphSpacing: 0,
    },
    headings: {
      h1: {
        fontFamily: '黑体',
        fontSize: 16,
        bold: true,
        alignment: 'center',
        spacingBefore: 24,
        spacingAfter: 12,
      },
      h2: {
        fontFamily: '黑体',
        fontSize: 14,
        bold: true,
        alignment: 'left',
        spacingBefore: 18,
        spacingAfter: 6,
      },
      h3: {
        fontFamily: '黑体',
        fontSize: 12,
        bold: true,
        alignment: 'left',
        spacingBefore: 12,
        spacingAfter: 6,
      },
    },
    abstract: {
      titleFontFamily: '黑体',
      titleFontSize: 14,
      contentFontFamily: '宋体',
      contentFontSize: 12,
      lineSpacing: 1.5,
      keywords: '关键词：',
    },
    references: {
      style: 'gb-t-7714',
      fontFamily: '宋体',
      fontSize: 10.5,
      lineSpacing: 1.5,
    },
    pageNumber: {
      position: 'bottom-center',
      format: '1',
    },
  },
  
  'tsinghua': {
    name: '清华大学格式',
    description: '清华大学本科毕业论文格式',
    page: {
      width: 21,
      height: 29.7,
      marginTop: 2.5,
      marginBottom: 2.5,
      marginLeft: 2.5,
      marginRight: 2.5,
    },
    body: {
      fontFamily: '宋体',
      fontSize: 12,
      lineSpacing: 1.5,
      firstLineIndent: 2,
      paragraphSpacing: 0,
    },
    headings: {
      h1: {
        fontFamily: '黑体',
        fontSize: 16,
        bold: true,
        alignment: 'center',
        spacingBefore: 24,
        spacingAfter: 12,
      },
      h2: {
        fontFamily: '黑体',
        fontSize: 14,
        bold: true,
        alignment: 'left',
        spacingBefore: 18,
        spacingAfter: 6,
      },
      h3: {
        fontFamily: '黑体',
        fontSize: 12,
        bold: true,
        alignment: 'left',
        spacingBefore: 12,
        spacingAfter: 6,
      },
    },
    abstract: {
      titleFontFamily: '黑体',
      titleFontSize: 14,
      contentFontFamily: '宋体',
      contentFontSize: 12,
      lineSpacing: 1.5,
      keywords: '关键词：',
    },
    references: {
      style: 'gb-t-7714',
      fontFamily: '宋体',
      fontSize: 10.5,
      lineSpacing: 1.5,
    },
    pageNumber: {
      position: 'bottom-center',
      format: '1',
    },
  },
  
  'pku': {
    name: '北京大学格式',
    description: '北京大学本科毕业论文格式',
    page: {
      width: 21,
      height: 29.7,
      marginTop: 2.54,
      marginBottom: 2.54,
      marginLeft: 3.17,
      marginRight: 3.17,
    },
    body: {
      fontFamily: '宋体',
      fontSize: 12,
      lineSpacing: 1.5,
      firstLineIndent: 2,
      paragraphSpacing: 0,
    },
    headings: {
      h1: {
        fontFamily: '黑体',
        fontSize: 18,
        bold: true,
        alignment: 'center',
        spacingBefore: 24,
        spacingAfter: 18,
      },
      h2: {
        fontFamily: '黑体',
        fontSize: 15,
        bold: true,
        alignment: 'left',
        spacingBefore: 18,
        spacingAfter: 12,
      },
      h3: {
        fontFamily: '黑体',
        fontSize: 12,
        bold: true,
        alignment: 'left',
        spacingBefore: 12,
        spacingAfter: 6,
      },
    },
    abstract: {
      titleFontFamily: '黑体',
      titleFontSize: 16,
      contentFontFamily: '宋体',
      contentFontSize: 12,
      lineSpacing: 1.5,
      keywords: '关键词：',
    },
    references: {
      style: 'gb-t-7714',
      fontFamily: '宋体',
      fontSize: 10.5,
      lineSpacing: 1.5,
    },
    pageNumber: {
      position: 'bottom-center',
      format: '1',
    },
  },
  
  'zju': {
    name: '浙江大学格式',
    description: '浙江大学本科毕业论文格式',
    page: {
      width: 21,
      height: 29.7,
      marginTop: 2.5,
      marginBottom: 2.5,
      marginLeft: 2.8,
      marginRight: 2.8,
    },
    body: {
      fontFamily: '宋体',
      fontSize: 12,
      lineSpacing: 1.5,
      firstLineIndent: 2,
      paragraphSpacing: 0,
    },
    headings: {
      h1: {
        fontFamily: '黑体',
        fontSize: 16,
        bold: true,
        alignment: 'center',
        spacingBefore: 24,
        spacingAfter: 12,
      },
      h2: {
        fontFamily: '黑体',
        fontSize: 14,
        bold: true,
        alignment: 'left',
        spacingBefore: 18,
        spacingAfter: 6,
      },
      h3: {
        fontFamily: '黑体',
        fontSize: 12,
        bold: true,
        alignment: 'left',
        spacingBefore: 12,
        spacingAfter: 6,
      },
    },
    abstract: {
      titleFontFamily: '黑体',
      titleFontSize: 14,
      contentFontFamily: '宋体',
      contentFontSize: 12,
      lineSpacing: 1.5,
      keywords: '关键词：',
    },
    references: {
      style: 'gb-t-7714',
      fontFamily: '宋体',
      fontSize: 10.5,
      lineSpacing: 1.5,
    },
    pageNumber: {
      position: 'bottom-center',
      format: '1',
    },
  },
};

// ============ 文档解析 ============

export interface ParsedDocument {
  title: string;
  sections: DocumentSection[];
}

export interface DocumentSection {
  type: 'title' | 'heading1' | 'heading2' | 'heading3' | 'abstract' | 'keywords' | 'body' | 'references';
  content: string;
}

/** 解析文档结构 */
export function parseDocumentStructure(text: string): ParsedDocument {
  const lines = text.split('\n').map(l => l.trim()).filter(l => l.length > 0);
  const sections: DocumentSection[] = [];
  
  let title = '';
  
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    
    // 检测标题
    if (i === 0 || (!title && line.length < 30 && !line.match(/^[0-9.]/))) {
      title = line;
      sections.push({ type: 'title', content: line });
      continue;
    }
    
    // 检测一级标题（如 "1 引言", "第一章"）
    if (line.match(/^(第[一二三四五六七八九十]+章|[0-9]+\s+[^\s]{2,}|[一二三四五六七八九十]+、)/)) {
      sections.push({ type: 'heading1', content: line });
      continue;
    }
    
    // 检测二级标题（如 "1.1", "2.1"）
    if (line.match(/^[0-9]+\.[0-9]+\s+[^\s]{2,}/)) {
      sections.push({ type: 'heading2', content: line });
      continue;
    }
    
    // 检测三级标题（如 "1.1.1", "2.1.1"）
    if (line.match(/^[0-9]+\.[0-9]+\.[0-9]+\s+[^\s]{2,}/)) {
      sections.push({ type: 'heading3', content: line });
      continue;
    }
    
    // 检测摘要
    if (line.match(/^摘\s*要[:：]/) || line === '摘要') {
      sections.push({ type: 'abstract', content: line.replace(/^摘\s*要[:：]?\s*/, '') });
      continue;
    }
    
    // 检测关键词
    if (line.match(/^关键词[:：]/)) {
      sections.push({ type: 'keywords', content: line });
      continue;
    }
    
    // 检测参考文献
    if (line.match(/^参考文献/) || line.match(/^\[[0-9]+\]/)) {
      sections.push({ type: 'references', content: line });
      continue;
    }
    
    // 默认为正文
    sections.push({ type: 'body', content: line });
  }
  
  return { title: title || '未命名论文', sections };
}

// ============ 文档生成 ============

/** 将厘米转换为 twip (Word 内部单位) */
function cmToTwip(cm: number): number {
  return Math.round(cm * 567);
}

/** 生成格式化的 Word 文档 */
export function generateFormattedDocument(
  parsed: ParsedDocument,
  format: ThesisFormat
): Document {
  const children: Paragraph[] = [];
  
  // 页面配置
  const pageConfig = {
    width: cmToTwip(format.page.width),
    height: cmToTwip(format.page.height),
    margin: {
      top: cmToTwip(format.page.marginTop),
      bottom: cmToTwip(format.page.marginBottom),
      left: cmToTwip(format.page.marginLeft),
      right: cmToTwip(format.page.marginRight),
    },
  };
  
  // 处理各个段落
  for (const section of parsed.sections) {
    const paragraph = createParagraph(section, format);
    if (paragraph) {
      children.push(paragraph);
    }
  }
  
  // 创建文档
  const doc = new Document({
    sections: [{
      properties: {
        page: {
          size: {
            width: pageConfig.width,
            height: pageConfig.height,
          },
          margin: pageConfig.margin,
        },
      },
      children,
    }],
  });
  
  return doc;
}

/** 创建格式化的段落 */
function createParagraph(section: DocumentSection, format: ThesisFormat): Paragraph | null {
  const { type, content } = section;
  
  if (!content) return null;
  
  let runs: TextRun[] = [];
  let alignment: typeof AlignmentType[keyof typeof AlignmentType] = AlignmentType.LEFT;
  let spacing = { before: 0, after: 0, line: format.body.lineSpacing * 240 };
  let indent: { firstLine?: number } | undefined;
  let headingLevel: typeof HeadingLevel[keyof typeof HeadingLevel] | undefined;
  
  switch (type) {
    case 'title':
      runs = [
        new TextRun({
          text: content,
          font: format.headings.h1.fontFamily,
          size: format.headings.h1.fontSize * 2,
          bold: true,
        }),
      ];
      alignment = AlignmentType.CENTER;
      spacing = {
        before: format.headings.h1.spacingBefore * 20,
        after: format.headings.h1.spacingAfter * 20,
        line: format.body.lineSpacing * 240,
      };
      break;
      
    case 'heading1':
      runs = [
        new TextRun({
          text: content,
          font: format.headings.h1.fontFamily,
          size: format.headings.h1.fontSize * 2,
          bold: format.headings.h1.bold,
        }),
      ];
      alignment = format.headings.h1.alignment === 'center' ? AlignmentType.CENTER : AlignmentType.LEFT;
      spacing = {
        before: format.headings.h1.spacingBefore * 20,
        after: format.headings.h1.spacingAfter * 20,
        line: format.body.lineSpacing * 240,
      };
      headingLevel = HeadingLevel.HEADING_1;
      break;
      
    case 'heading2':
      runs = [
        new TextRun({
          text: content,
          font: format.headings.h2.fontFamily,
          size: format.headings.h2.fontSize * 2,
          bold: format.headings.h2.bold,
        }),
      ];
      alignment = format.headings.h2.alignment === 'center' ? AlignmentType.CENTER : AlignmentType.LEFT;
      spacing = {
        before: format.headings.h2.spacingBefore * 20,
        after: format.headings.h2.spacingAfter * 20,
        line: format.body.lineSpacing * 240,
      };
      headingLevel = HeadingLevel.HEADING_2;
      break;
      
    case 'heading3':
      runs = [
        new TextRun({
          text: content,
          font: format.headings.h3.fontFamily,
          size: format.headings.h3.fontSize * 2,
          bold: format.headings.h3.bold,
        }),
      ];
      alignment = format.headings.h3.alignment === 'center' ? AlignmentType.CENTER : AlignmentType.LEFT;
      spacing = {
        before: format.headings.h3.spacingBefore * 20,
        after: format.headings.h3.spacingAfter * 20,
        line: format.body.lineSpacing * 240,
      };
      headingLevel = HeadingLevel.HEADING_3;
      break;
      
    case 'abstract':
      runs = [
        new TextRun({
          text: content,
          font: format.abstract.contentFontFamily,
          size: format.abstract.contentFontSize * 2,
        }),
      ];
      spacing = {
        before: 0,
        after: 0,
        line: format.abstract.lineSpacing * 240,
      };
      indent = { firstLine: format.body.firstLineIndent * 240 };
      break;
      
    case 'keywords':
      runs = [
        new TextRun({
          text: content,
          font: format.abstract.contentFontFamily,
          size: format.abstract.contentFontSize * 2,
          bold: true,
        }),
      ];
      spacing = {
        before: 120,
        after: 120,
        line: format.abstract.lineSpacing * 240,
      };
      break;
      
    case 'references':
      runs = [
        new TextRun({
          text: content,
          font: format.references.fontFamily,
          size: format.references.fontSize * 2,
        }),
      ];
      spacing = {
        before: 0,
        after: 0,
        line: format.references.lineSpacing * 240,
      };
      break;
      
    case 'body':
    default:
      runs = [
        new TextRun({
          text: content,
          font: format.body.fontFamily,
          size: format.body.fontSize * 2,
        }),
      ];
      spacing = {
        before: 0,
        after: format.body.paragraphSpacing * 20,
        line: format.body.lineSpacing * 240,
      };
      indent = { firstLine: format.body.firstLineIndent * 240 };
      break;
  }
  
  return new Paragraph({
    children: runs,
    alignment,
    spacing,
    indent,
    heading: headingLevel,
  });
}

// ============ 导出功能 ============

/** 导出为 Word 文件 */
export async function exportToWord(
  parsed: ParsedDocument,
  format: ThesisFormat,
  filename?: string
): Promise<void> {
  const doc = generateFormattedDocument(parsed, format);
  const blob = await Packer.toBlob(doc);
  const name = filename || `${parsed.title || '论文'}_格式化.docx`;
  saveAs(blob, name);
}

/** 导出为 Blob（用于下载） */
export async function exportToBlob(
  parsed: ParsedDocument,
  format: ThesisFormat
): Promise<Blob> {
  const doc = generateFormattedDocument(parsed, format);
  return await Packer.toBlob(doc);
}
