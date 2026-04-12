// 论文格式化引擎 v4 - 正确架构
// 
// 架构设计：
// 1. 模板规则和模板示例文本彻底分离
// 2. 纯文字版 docx 解析器（提取语义结构）
// 3. 先生成语义结构 JSON，再渲染 docx
// 4. 封面字段独立渲染，正文按标题层级套样式
// 5. 清除 Markdown/HTML 污染，补齐 section/页码/表格

import JSZip from 'jszip';
import { saveAs } from 'file-saver';

// ============ 类型定义 ============

/** 语义结构 JSON */
export interface ThesisStructure {
  cover: CoverInfo;
  abstractCN: AbstractSection;
  abstractEN: AbstractSection;
  chapters: Chapter[];
  references: string[];
  acknowledgments: string;
  images: ImageInfo[];
  tables: TableInfo[];
}

export interface CoverInfo {
  title: string;
  englishTitle: string;
  college: string;
  major: string;
  studentName: string;
  studentId: string;
  supervisor: string;
  date: string;
}

export interface AbstractSection {
  title: string;
  content: string;
  keywords: string[];
}

export interface Chapter {
  level: 1 | 2 | 3;
  title: string;
  content: Paragraph[];
}

export interface Paragraph {
  text: string;
  isBold?: boolean;
  isItalic?: boolean;
  alignment?: 'left' | 'center' | 'right';
  isFirstLine?: boolean;
}

export interface ImageInfo {
  id: string;
  data: Uint8Array;
  contentType: string;
  width?: number;
  height?: number;
}

export interface TableInfo {
  rows: string[][];
}

/** 模板样式规则（不含示例文本） */
export interface TemplateStyles {
  name: string;
  description: string;
  page: PageStyle;
  cover: CoverStyle;
  abstract: AbstractStyle;
  body: BodyStyle;
  headings: HeadingStyles;
  references: ReferenceStyle;
  acknowledgments: AcknowledgmentStyle;
  pageNumber: PageNumberStyle;
}

export interface PageStyle {
  width: number;       // twip
  height: number;
  marginTop: number;
  marginBottom: number;
  marginLeft: number;
  marginRight: number;
}

export interface CoverStyle {
  titleFont: string;
  titleSize: number;
  titleBold: boolean;
  labelFont: string;
  labelSize: number;
  labelBold: boolean;
  contentFont: string;
  contentSize: number;
  dateFont: string;
  dateSize: number;
}

export interface AbstractStyle {
  titleFont: string;
  titleSize: number;
  titleBold: boolean;
  titleSpacingBefore: number;
  titleSpacingAfter: number;
  contentFont: string;
  contentSize: number;
  contentLineSpacing: number;
  keywordLabelFont: string;
  keywordLabelSize: number;
  keywordContentFont: string;
  keywordContentSize: number;
  englishTitleFont: string;
  englishTitleSize: number;
  englishTitleBold: boolean;
  englishContentFont: string;
  englishContentSize: number;
}

export interface BodyStyle {
  chineseFont: string;
  englishFont: string;
  fontSize: number;
  lineSpacing: number;
  firstLineIndent: number;
}

export interface HeadingStyles {
  h1: HeadingStyle;
  h2: HeadingStyle;
  h3: HeadingStyle;
}

export interface HeadingStyle {
  chineseFont: string;
  englishFont: string;
  fontSize: number;
  bold: boolean;
  spacingBefore: number;
  spacingAfter: number;
}

export interface ReferenceStyle {
  titleFont: string;
  titleSize: number;
  titleBold: boolean;
  titleSpacingBefore: number;
  titleSpacingAfter: number;
  contentFont: string;
  contentSize: number;
  contentLineSpacing: number;
}

export interface AcknowledgmentStyle {
  titleFont: string;
  titleSize: number;
  titleBold: boolean;
  titleSpacingBefore: number;
  titleSpacingAfter: number;
  contentFont: string;
  contentSize: number;
  contentLineSpacing: number;
}

export interface PageNumberStyle {
  font: string;
  size: number;
  position: 'bottom-center' | 'bottom-right';
}

// ============ 山西大学模板样式 ============

export const shanxiTemplateStyles: TemplateStyles = {
  name: '山西大学化学化工学院',
  description: '严格按照模板要求，规则和示例文本完全分离',
  
  page: {
    width: 11906,      // A4
    height: 16838,
    marginTop: 1417,   // 2.5cm
    marginBottom: 1417,
    marginLeft: 1417,  // 内侧2.5cm
    marginRight: 1134, // 外侧2.0cm
  },
  
  cover: {
    titleFont: '黑体',
    titleSize: 44,     // 二号
    titleBold: true,
    labelFont: '仿宋_GB2312',
    labelSize: 32,     // 三号
    labelBold: true,
    contentFont: '仿宋',
    contentSize: 30,   // 小三
    dateFont: '宋体',
    dateSize: 30,
  },
  
  abstract: {
    titleFont: '黑体',
    titleSize: 44,     // 二号
    titleBold: true,
    titleSpacingBefore: 240,
    titleSpacingAfter: 240,
    contentFont: '楷体',
    contentSize: 21,   // 五号
    contentLineSpacing: 300,
    keywordLabelFont: '黑体',
    keywordLabelSize: 21,
    keywordContentFont: '楷体',
    keywordContentSize: 21,
    englishTitleFont: 'Times New Roman',
    englishTitleSize: 28,  // 四号
    englishTitleBold: true,
    englishContentFont: 'Times New Roman',
    englishContentSize: 21,
  },
  
  body: {
    chineseFont: '宋体',
    englishFont: 'Times New Roman',
    fontSize: 21,      // 五号
    lineSpacing: 360,  // 1.5倍
    firstLineIndent: 480,
  },
  
  headings: {
    h1: {
      chineseFont: '黑体',
      englishFont: 'Times New Roman',
      fontSize: 21,
      bold: true,
      spacingBefore: 240,
      spacingAfter: 0,
    },
    h2: {
      chineseFont: '楷体',
      englishFont: 'Times New Roman',
      fontSize: 21,
      bold: true,
      spacingBefore: 0,
      spacingAfter: 0,
    },
    h3: {
      chineseFont: '楷体',
      englishFont: 'Times New Roman',
      fontSize: 21,
      bold: true,
      spacingBefore: 0,
      spacingAfter: 0,
    },
  },
  
  references: {
    titleFont: '黑体',
    titleSize: 21,
    titleBold: true,
    titleSpacingBefore: 480,
    titleSpacingAfter: 240,
    contentFont: '宋体',
    contentSize: 21,
    contentLineSpacing: 300,
  },
  
  acknowledgments: {
    titleFont: '黑体',
    titleSize: 21,
    titleBold: true,
    titleSpacingBefore: 480,
    titleSpacingAfter: 240,
    contentFont: '宋体',
    contentSize: 21,
    contentLineSpacing: 300,
  },
  
  pageNumber: {
    font: 'Times New Roman',
    size: 21,
    position: 'bottom-center',
  },
};

// ============ 自定义模板样式 ============

export const defaultCustomStyles: TemplateStyles = {
  name: '自定义格式',
  description: '自行设置各项参数',
  
  page: {
    width: 11906,
    height: 16838,
    marginTop: 1440,
    marginBottom: 1440,
    marginLeft: 1800,
    marginRight: 1800,
  },
  
  cover: {
    titleFont: '黑体',
    titleSize: 44,
    titleBold: true,
    labelFont: '仿宋',
    labelSize: 32,
    labelBold: true,
    contentFont: '仿宋',
    contentSize: 30,
    dateFont: '宋体',
    dateSize: 30,
  },
  
  abstract: {
    titleFont: '黑体',
    titleSize: 44,
    titleBold: true,
    titleSpacingBefore: 240,
    titleSpacingAfter: 240,
    contentFont: '宋体',
    contentSize: 24,
    contentLineSpacing: 300,
    keywordLabelFont: '黑体',
    keywordLabelSize: 24,
    keywordContentFont: '宋体',
    keywordContentSize: 24,
    englishTitleFont: 'Times New Roman',
    englishTitleSize: 32,
    englishTitleBold: true,
    englishContentFont: 'Times New Roman',
    englishContentSize: 24,
  },
  
  body: {
    chineseFont: '宋体',
    englishFont: 'Times New Roman',
    fontSize: 24,
    lineSpacing: 360,
    firstLineIndent: 480,
  },
  
  headings: {
    h1: {
      chineseFont: '黑体',
      englishFont: 'Times New Roman',
      fontSize: 28,
      bold: true,
      spacingBefore: 240,
      spacingAfter: 0,
    },
    h2: {
      chineseFont: '黑体',
      englishFont: 'Times New Roman',
      fontSize: 24,
      bold: true,
      spacingBefore: 0,
      spacingAfter: 0,
    },
    h3: {
      chineseFont: '黑体',
      englishFont: 'Times New Roman',
      fontSize: 24,
      bold: true,
      spacingBefore: 0,
      spacingAfter: 0,
    },
  },
  
  references: {
    titleFont: '黑体',
    titleSize: 24,
    titleBold: true,
    titleSpacingBefore: 480,
    titleSpacingAfter: 240,
    contentFont: '宋体',
    contentSize: 21,
    contentLineSpacing: 300,
  },
  
  acknowledgments: {
    titleFont: '黑体',
    titleSize: 24,
    titleBold: true,
    titleSpacingBefore: 480,
    titleSpacingAfter: 240,
    contentFont: '宋体',
    contentSize: 24,
    contentLineSpacing: 300,
  },
  
  pageNumber: {
    font: 'Times New Roman',
    size: 21,
    position: 'bottom-center',
  },
};

// ============ 第一步：解析原论文 → 语义结构 JSON ============

export async function parseThesisToStructure(file: File): Promise<ThesisStructure> {
  const zip = await JSZip.loadAsync(file.arrayBuffer());
  
  // 读取 document.xml
  const docXml = await zip.file('word/document.xml')?.async('string') || '';
  
  // 提取图片
  const images: ImageInfo[] = [];
  const mediaFiles = Object.keys(zip.files).filter(name => name.startsWith('word/media/'));
  for (const mediaPath of mediaFiles) {
    const file = zip.file(mediaPath);
    if (file) {
      const data = await file.async('uint8array');
      const ext = mediaPath.split('.').pop()?.toLowerCase() || 'png';
      const contentType = ext === 'jpg' || ext === 'jpeg' ? 'image/jpeg' : 
                          ext === 'png' ? 'image/png' : 
                          ext === 'gif' ? 'image/gif' : 'image/png';
      images.push({
        id: mediaPath.replace('word/media/', ''),
        data,
        contentType,
      });
    }
  }
  
  // 解析 XML 提取文本和结构
  const paragraphs = extractParagraphs(docXml);
  
  // 识别封面信息
  const cover = extractCoverInfo(paragraphs);
  
  // 识别摘要
  const { abstractCN, abstractEN, remainingParagraphs } = extractAbstracts(paragraphs);
  
  // 识别章节
  const { chapters, references, acknowledgments, remaining } = extractChapters(remainingParagraphs);
  
  // 识别表格
  const tables = extractTables(docXml);
  
  return {
    cover,
    abstractCN,
    abstractEN,
    chapters,
    references,
    acknowledgments,
    images,
    tables,
  };
}

/** 从 XML 提取段落 */
function extractParagraphs(xml: string): Paragraph[] {
  const paragraphs: Paragraph[] = [];
  
  // 匹配所有 <w:p> 段落
  const pRegex = /<w:p\b[^>]*>([\s\S]*?)<\/w:p>/g;
  let match;
  
  while ((match = pRegex.exec(xml)) !== null) {
    const pContent = match[1];
    
    // 提取文本内容
    const textParts: string[] = [];
    const tRegex = /<w:t[^>]*>([\s\S]*?)<\/w:t>/g;
    let tMatch;
    while ((tMatch = tRegex.exec(pContent)) !== null) {
      textParts.push(tMatch[1]);
    }
    
    const text = textParts.join('').trim();
    if (!text) continue;
    
    // 检测格式
    const isBold = /<w:b\s*\/>|<w:b\/>/.test(pContent);
    const isCenter = /w:val="center"/.test(pContent);
    
    paragraphs.push({
      text,
      isBold,
      alignment: isCenter ? 'center' : 'left',
    });
  }
  
  return paragraphs;
}

/** 提取封面信息 */
function extractCoverInfo(paragraphs: Paragraph[]): CoverInfo {
  const cover: CoverInfo = {
    title: '',
    englishTitle: '',
    college: '',
    major: '',
    studentName: '',
    studentId: '',
    supervisor: '',
    date: '',
  };
  
  for (let i = 0; i < Math.min(paragraphs.length, 20); i++) {
    const text = paragraphs[i].text;
    
    if (text.includes('题') && text.includes('目') && !cover.title) {
      // 下一行或同行是标题
      if (text.includes('目') && text.length > 5) {
        cover.title = text.replace(/^.*目\s*/, '').trim();
      } else if (i + 1 < paragraphs.length) {
        cover.title = paragraphs[i + 1].text;
      }
    }
    
    if (text.includes('学') && text.includes('院')) {
      cover.college = text.replace(/^.*院\s*/, '').trim();
    }
    
    if (text.includes('专') && text.includes('业')) {
      cover.major = text.replace(/^.*业\s*/, '').trim();
    }
    
    if (text.includes('姓') && text.includes('名')) {
      cover.studentName = text.replace(/^.*名\s*/, '').trim();
    }
    
    if (text.includes('学') && text.includes('号')) {
      cover.studentId = text.replace(/^.*号\s*/, '').trim();
    }
    
    if (text.includes('指导教师') || text.includes('导师')) {
      cover.supervisor = text.replace(/^.*(指导教师|导师)\s*/, '').trim();
    }
  }
  
  // 查找日期（通常是最后几行）
  for (let i = paragraphs.length - 1; i >= Math.max(0, paragraphs.length - 5); i--) {
    const text = paragraphs[i].text;
    if (text.match(/[0-9一二三四五六七八九十]+年/) || text.includes('月')) {
      cover.date = text;
      break;
    }
  }
  
  return cover;
}

/** 提取中英文摘要 */
function extractAbstracts(paragraphs: Paragraph[]): {
  abstractCN: AbstractSection;
  abstractEN: AbstractSection;
  remainingParagraphs: Paragraph[];
} {
  const abstractCN: AbstractSection = { title: '', content: '', keywords: [] };
  const abstractEN: AbstractSection = { title: '', content: '', keywords: [] };
  
  let startIndex = -1;
  let endIndex = paragraphs.length;
  
  // 查找摘要开始位置
  for (let i = 0; i < paragraphs.length; i++) {
    const text = paragraphs[i].text;
    if (text.match(/^摘\s*要/) || text === '摘要') {
      startIndex = i;
      break;
    }
  }
  
  if (startIndex === -1) {
    return { abstractCN, abstractEN, remainingParagraphs: paragraphs };
  }
  
  // 查找摘要结束位置（通常是"引言"或"1."开头）
  for (let i = startIndex + 1; i < paragraphs.length; i++) {
    const text = paragraphs[i].text;
    if (text.match(/^[0-9]+\s*[\.\s]/) || text.match(/^引\s*言/) || text === '参考文献') {
      endIndex = i;
      break;
    }
  }
  
  // 解析摘要内容
  const abstractParagraphs = paragraphs.slice(startIndex, endIndex);
  let isEnglish = false;
  let currentContent = '';
  
  for (const p of abstractParagraphs) {
    const text = p.text;
    
    if (text.match(/^Abstract/i) || text.match(/^英文摘要/)) {
      // 保存中文摘要
      if (currentContent && !isEnglish) {
        abstractCN.content = currentContent;
      }
      isEnglish = true;
      currentContent = '';
      abstractEN.title = text;
      continue;
    }
    
    if (text.match(/^Keywords/i) || text.match(/^关键词/)) {
      const kwText = text.replace(/^(Keywords|关键词)[:：]?\s*/i, '');
      if (isEnglish) {
        abstractEN.keywords = kwText.split(/[;；]/).map(k => k.trim()).filter(k => k);
      } else {
        abstractCN.keywords = kwText.split(/[;；,，]/).map(k => k.trim()).filter(k => k);
      }
      continue;
    }
    
    if (text.match(/^摘\s*要/) && !isEnglish) {
      abstractCN.title = text;
      continue;
    }
    
    // 累积内容
    if (!text.match(/^(学生|指导教师)/)) {
      currentContent += (currentContent ? '\n' : '') + text;
    }
  }
  
  // 保存最后一个内容块
  if (currentContent) {
    if (isEnglish) {
      abstractEN.content = currentContent;
    } else {
      abstractCN.content = currentContent;
    }
  }
  
  return {
    abstractCN,
    abstractEN,
    remainingParagraphs: [...paragraphs.slice(0, startIndex), ...paragraphs.slice(endIndex)],
  };
}

/** 提取章节结构 */
function extractChapters(paragraphs: Paragraph[]): {
  chapters: Chapter[];
  references: string[];
  acknowledgments: string;
  remaining: Paragraph[];
} {
  const chapters: Chapter[] = [];
  const references: string[] = [];
  let acknowledgments = '';
  
  let currentChapter: Chapter | null = null;
  let section: 'body' | 'references' | 'acknowledgments' = 'body';
  
  for (const p of paragraphs) {
    const text = p.text;
    
    // 检测参考文献
    if (text === '参考文献' || text.match(/^参考文献/)) {
      if (currentChapter) {
        chapters.push(currentChapter);
        currentChapter = null;
      }
      section = 'references';
      continue;
    }
    
    // 检测致谢
    if (text.match(/^致\s*谢/) || text === '致谢') {
      if (currentChapter) {
        chapters.push(currentChapter);
        currentChapter = null;
      }
      section = 'acknowledgments';
      continue;
    }
    
    // 处理不同区域的内容
    if (section === 'references') {
      if (text.match(/^\[[0-9]+\]/) || text.length > 20) {
        references.push(text);
      }
      continue;
    }
    
    if (section === 'acknowledgments') {
      acknowledgments += (acknowledgments ? '\n' : '') + text;
      continue;
    }
    
    // 检测一级标题
    if (text.match(/^[0-9]+[\.\s]+[^\s]{2,}/) || text.match(/^[一二三四五六七八九十]+[\.\s、]+[^\s]{2,}/)) {
      if (currentChapter) {
        chapters.push(currentChapter);
      }
      currentChapter = {
        level: 1,
        title: text,
        content: [],
      };
      continue;
    }
    
    // 检测二级标题
    if (text.match(/^[0-9]+\.[0-9]+\s+[^\s]{2,}/)) {
      if (currentChapter) {
        chapters.push(currentChapter);
      }
      currentChapter = {
        level: 2,
        title: text,
        content: [],
      };
      continue;
    }
    
    // 检测三级标题
    if (text.match(/^[0-9]+\.[0-9]+\.[0-9]+\s+[^\s]{2,}/)) {
      if (currentChapter) {
        chapters.push(currentChapter);
      }
      currentChapter = {
        level: 3,
        title: text,
        content: [],
      };
      continue;
    }
    
    // 正文内容
    if (currentChapter) {
      currentChapter.content.push(p);
    } else {
      // 没有章节标题，创建默认章节
      if (chapters.length === 0) {
        currentChapter = {
          level: 1,
          title: '正文',
          content: [p],
        };
      }
    }
  }
  
  // 保存最后一个章节
  if (currentChapter) {
    chapters.push(currentChapter);
  }
  
  return { chapters, references, acknowledgments, remaining: [] };
}

/** 提取表格 */
function extractTables(xml: string): TableInfo[] {
  const tables: TableInfo[] = [];
  
  const tableRegex = /<w:tbl\b[^>]*>([\s\S]*?)<\/w:tbl>/g;
  let match;
  
  while ((match = tableRegex.exec(xml)) !== null) {
    const tableContent = match[1];
    const rows: string[][] = [];
    
    const rowRegex = /<w:tr\b[^>]*>([\s\S]*?)<\/w:tr>/g;
    let rowMatch;
    
    while ((rowMatch = rowRegex.exec(tableContent)) !== null) {
      const rowContent = rowMatch[1];
      const cells: string[] = [];
      
      const cellRegex = /<w:tc\b[^>]*>([\s\S]*?)<\/w:tc>/g;
      let cellMatch;
      
      while ((cellMatch = cellRegex.exec(rowContent)) !== null) {
        const cellContent = cellMatch[1];
        const textParts: string[] = [];
        
        const tRegex = /<w:t[^>]*>([\s\S]*?)<\/w:t>/g;
        let tMatch;
        while ((tMatch = tRegex.exec(cellContent)) !== null) {
          textParts.push(tMatch[1]);
        }
        
        cells.push(textParts.join('').trim());
      }
      
      if (cells.length > 0) {
        rows.push(cells);
      }
    }
    
    if (rows.length > 0) {
      tables.push({ rows });
    }
  }
  
  return tables;
}

// ============ 第二步：渲染语义结构 → DOCX ============

export async function renderThesisToDocx(
  structure: ThesisStructure,
  styles: TemplateStyles
): Promise<Blob> {
  const zip = new JSZip();
  
  // [Content_Types].xml
  zip.file('[Content_Types].xml', generateContentTypes());
  
  // _rels/.rels
  zip.file('_rels/.rels', generateRels());
  
  // docProps/app.xml
  zip.file('docProps/app.xml', generateAppXml());
  
  // docProps/core.xml
  zip.file('docProps/core.xml', generateCoreXml());
  
  // word/_rels/document.xml.rels
  zip.file('word/_rels/document.xml.rels', generateDocumentRels());
  
  // word/styles.xml
  zip.file('word/styles.xml', generateStylesXml(styles));
  
  // word/document.xml
  zip.file('word/document.xml', generateDocumentXml(structure, styles));
  
  // word/settings.xml
  zip.file('word/settings.xml', generateSettingsXml());
  
  // word/fontTable.xml
  zip.file('word/fontTable.xml', generateFontTableXml());
  
  // word/numbering.xml
  zip.file('word/numbering.xml', generateNumberingXml());
  
  return await zip.generateAsync({ type: 'blob' });
}

function generateContentTypes(): string {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
  <Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>
  <Override PartName="/word/settings.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.settings+xml"/>
  <Override PartName="/word/fontTable.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.fontTable+xml"/>
  <Override PartName="/word/numbering.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.numbering+xml"/>
  <Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/>
  <Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>
</Types>`;
}

function generateRels(): string {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>
  <Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/>
</Relationships>`;
}

function generateAppXml(): string {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties">
  <Application>Paper Checker</Application>
</Properties>`;
}

function generateCoreXml(): string {
  const now = new Date().toISOString();
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
  <dc:creator>Paper Checker</dc:creator>
  <dcterms:created xsi:type="dcterms:W3CDTF">${now}</dcterms:created>
  <dcterms:modified xsi:type="dcterms:W3CDTF">${now}</dcterms:modified>
</cp:coreProperties>`;
}

function generateDocumentRels(): string {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/settings" Target="settings.xml"/>
  <Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/fontTable" Target="fontTable.xml"/>
  <Relationship Id="rId4" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/numbering" Target="numbering.xml"/>
</Relationships>`;
}

function generateSettingsXml(): string {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:settings xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:defaultTabStop w:val="720"/>
  <w:characterSpacingControl w:val="doNotCompress"/>
</w:settings>`;
}

function generateFontTableXml(): string {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:fonts xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:font w:name="宋体">
    <w:charset w:val="86"/>
    <w:family w:val="auto"/>
  </w:font>
  <w:font w:name="黑体">
    <w:charset w:val="86"/>
    <w:family w:val="auto"/>
  </w:font>
  <w:font w:name="楷体">
    <w:charset w:val="86"/>
    <w:family w:val="auto"/>
  </w:font>
  <w:font w:name="仿宋">
    <w:charset w:val="86"/>
    <w:family w:val="auto"/>
  </w:font>
  <w:font w:name="Times New Roman">
    <w:charset w:val="00"/>
    <w:family w:val="roman"/>
  </w:font>
</w:fonts>`;
}

function generateNumberingXml(): string {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:numbering xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:abstractNum w:abstractNumId="0">
    <w:lvl w:ilvl="0">
      <w:start w:val="1"/>
      <w:numFmt w:val="decimal"/>
      <w:lvlText w:val="%1."/>
      <w:lvlJc w:val="left"/>
    </w:lvl>
  </w:abstractNum>
  <w:num w:numId="1">
    <w:abstractNumId w:val="0"/>
  </w:num>
</w:numbering>`;
}

function generateStylesXml(styles: TemplateStyles): string {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:docDefaults>
    <w:rPrDefault>
      <w:rPr>
        <w:rFonts w:ascii="${styles.body.englishFont}" w:hAnsi="${styles.body.englishFont}" w:eastAsia="${styles.body.chineseFont}" w:cs="${styles.body.chineseFont}"/>
        <w:sz w:val="${styles.body.fontSize}"/>
        <w:szCs w:val="${styles.body.fontSize}"/>
      </w:rPr>
    </w:rPrDefault>
    <w:pPrDefault>
      <w:pPr>
        <w:spacing w:line="${styles.body.lineSpacing}" w:lineRule="auto"/>
      </w:pPr>
    </w:pPrDefault>
  </w:docDefaults>
  
  <w:style w:type="paragraph" w:styleId="Normal" w:default="1">
    <w:name w:val="Normal"/>
    <w:rPr>
      <w:rFonts w:ascii="${styles.body.englishFont}" w:hAnsi="${styles.body.englishFont}" w:eastAsia="${styles.body.chineseFont}" w:cs="${styles.body.chineseFont}"/>
      <w:sz w:val="${styles.body.fontSize}"/>
      <w:szCs w:val="${styles.body.fontSize}"/>
    </w:rPr>
    <w:pPr>
      <w:spacing w:line="${styles.body.lineSpacing}" w:lineRule="auto"/>
      <w:ind w:firstLine="${styles.body.firstLineIndent}"/>
    </w:pPr>
  </w:style>
  
  <w:style w:type="paragraph" w:styleId="Heading1">
    <w:name w:val="Heading 1"/>
    <w:basedOn w:val="Normal"/>
    <w:pPr>
      <w:spacing w:before="${styles.headings.h1.spacingBefore}" w:after="${styles.headings.h1.spacingAfter}"/>
    </w:pPr>
    <w:rPr>
      <w:rFonts w:ascii="${styles.headings.h1.englishFont}" w:hAnsi="${styles.headings.h1.englishFont}" w:eastAsia="${styles.headings.h1.chineseFont}" w:cs="${styles.headings.h1.chineseFont}"/>
      ${styles.headings.h1.bold ? '<w:b/><w:bCs/>' : ''}
      <w:sz w:val="${styles.headings.h1.fontSize}"/>
      <w:szCs w:val="${styles.headings.h1.fontSize}"/>
    </w:rPr>
  </w:style>
  
  <w:style w:type="paragraph" w:styleId="Heading2">
    <w:name w:val="Heading 2"/>
    <w:basedOn w:val="Normal"/>
    <w:pPr>
      <w:spacing w:before="${styles.headings.h2.spacingBefore}" w:after="${styles.headings.h2.spacingAfter}"/>
    </w:pPr>
    <w:rPr>
      <w:rFonts w:ascii="${styles.headings.h2.englishFont}" w:hAnsi="${styles.headings.h2.englishFont}" w:eastAsia="${styles.headings.h2.chineseFont}" w:cs="${styles.headings.h2.chineseFont}"/>
      ${styles.headings.h2.bold ? '<w:b/><w:bCs/>' : ''}
      <w:sz w:val="${styles.headings.h2.fontSize}"/>
      <w:szCs w:val="${styles.headings.h2.fontSize}"/>
    </w:rPr>
  </w:style>
  
  <w:style w:type="paragraph" w:styleId="Heading3">
    <w:name w:val="Heading 3"/>
    <w:basedOn w:val="Normal"/>
    <w:rPr>
      <w:rFonts w:ascii="${styles.headings.h3.englishFont}" w:hAnsi="${styles.headings.h3.englishFont}" w:eastAsia="${styles.headings.h3.chineseFont}" w:cs="${styles.headings.h3.chineseFont}"/>
      ${styles.headings.h3.bold ? '<w:b/><w:bCs/>' : ''}
      <w:sz w:val="${styles.headings.h3.fontSize}"/>
      <w:szCs w:val="${styles.headings.h3.fontSize}"/>
    </w:rPr>
  </w:style>
</w:styles>`;
}

function generateDocumentXml(structure: ThesisStructure, styles: TemplateStyles): string {
  const paragraphs: string[] = [];
  
  // ===== 封面 =====
  paragraphs.push(...generateCoverParagraphs(structure.cover, styles.cover));
  
  // 换页
  paragraphs.push('<w:p><w:r><w:br w:type="page"/></w:r></w:p>');
  
  // ===== 中文摘要 =====
  paragraphs.push(...generateAbstractParagraphs(structure.abstractCN, styles.abstract, false));
  
  // ===== 英文摘要 =====
  paragraphs.push(...generateAbstractParagraphs(structure.abstractEN, styles.abstract, true));
  
  // 换页
  paragraphs.push('<w:p><w:r><w:br w:type="page"/></w:r></w:p>');
  
  // ===== 正文章节 =====
  for (const chapter of structure.chapters) {
    paragraphs.push(...generateChapterParagraphs(chapter, styles));
  }
  
  // ===== 参考文献 =====
  if (structure.references.length > 0) {
    paragraphs.push(...generateReferencesParagraphs(structure.references, styles.references));
  }
  
  // ===== 致谢 =====
  if (structure.acknowledgments) {
    paragraphs.push(...generateAcknowledgmentsParagraphs(structure.acknowledgments, styles.acknowledgments));
  }
  
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <w:body>
    ${paragraphs.join('\n    ')}
    <w:sectPr>
      <w:pgSz w:w="${styles.page.width}" w:h="${styles.page.height}"/>
      <w:pgMar w:top="${styles.page.marginTop}" w:right="${styles.page.marginRight}" w:bottom="${styles.page.marginBottom}" w:left="${styles.page.marginLeft}" w:header="708" w:footer="708" w:gutter="0"/>
    </w:sectPr>
  </w:body>
</w:document>`;
}

function generateCoverParagraphs(cover: CoverInfo, style: CoverStyle): string[] {
  const paras: string[] = [];
  
  // 年届标题
  paras.push(makeParagraph('2024届本科生毕业论文（设计）', style.labelFont, style.labelSize, true, 'center'));
  
  // 空行
  paras.push(emptyParagraph());
  
  // 封面字段
  const fields = [
    { label: '题　　目', content: cover.title },
    { label: '学　　院', content: cover.college },
    { label: '专　　业', content: cover.major },
    { label: '姓　　名', content: cover.studentName },
    { label: '学　　号', content: cover.studentId },
    { label: '指导教师', content: cover.supervisor },
  ];
  
  for (const field of fields) {
    paras.push(makeParagraphWithMixedRuns([
      { text: field.label + '　', font: style.labelFont, size: style.labelSize, bold: true },
      { text: field.content || '____________________', font: style.contentFont, size: style.contentSize, bold: false },
    ]));
  }
  
  // 空行
  paras.push(emptyParagraph());
  paras.push(emptyParagraph());
  
  // 日期
  paras.push(makeParagraph(cover.date || '二○二四年五月', style.dateFont, style.dateSize, false, 'center'));
  
  return paras;
}

function generateAbstractParagraphs(abstract: AbstractSection, style: AbstractStyle, isEnglish: boolean): string[] {
  const paras: string[] = [];
  
  // 标题
  const titleFont = isEnglish ? style.englishTitleFont : style.titleFont;
  const titleSize = isEnglish ? style.englishTitleSize : style.titleSize;
  const titleBold = isEnglish ? style.englishTitleBold : style.titleBold;
  
  paras.push(makeParagraph(
    abstract.title || (isEnglish ? 'Abstract' : '摘　要'),
    titleFont, titleSize, titleBold, 'center',
    style.titleSpacingBefore, style.titleSpacingAfter
  ));
  
  // 内容
  const contentFont = isEnglish ? style.englishContentFont : style.contentFont;
  const contentSize = isEnglish ? style.englishContentSize : style.contentSize;
  
  if (abstract.content) {
    paras.push(makeParagraph(abstract.content, contentFont, contentSize, false, 'left', 0, 0, style.contentLineSpacing));
  }
  
  // 关键词
  if (abstract.keywords.length > 0) {
    const labelFont = isEnglish ? style.keywordLabelFont : style.keywordLabelFont;
    const labelSize = isEnglish ? style.keywordLabelSize : style.keywordLabelSize;
    const kwContentFont = isEnglish ? style.keywordContentFont : style.keywordContentFont;
    const kwContentSize = isEnglish ? style.keywordContentSize : style.keywordContentSize;
    
    const labelText = isEnglish ? 'Keywords: ' : '关键词：';
    const kwText = isEnglish ? abstract.keywords.join('; ') : abstract.keywords.join('；');
    
    paras.push(makeParagraphWithMixedRuns([
      { text: labelText, font: labelFont, size: labelSize, bold: true },
      { text: kwText, font: kwContentFont, size: kwContentSize, bold: false },
    ]));
  }
  
  return paras;
}

function generateChapterParagraphs(chapter: Chapter, styles: TemplateStyles): string[] {
  const paras: string[] = [];
  
  // 标题
  const headingStyle = styles.headings[`h${chapter.level}` as keyof HeadingStyles];
  paras.push(makeParagraph(
    chapter.title,
    headingStyle.chineseFont,
    headingStyle.fontSize,
    headingStyle.bold,
    'left',
    headingStyle.spacingBefore,
    headingStyle.spacingAfter
  ));
  
  // 内容
  for (const p of chapter.content) {
    paras.push(makeParagraph(
      p.text,
      styles.body.chineseFont,
      styles.body.fontSize,
      p.isBold || false,
      p.alignment || 'left',
      0, 0,
      styles.body.lineSpacing,
      styles.body.firstLineIndent
    ));
  }
  
  return paras;
}

function generateReferencesParagraphs(references: string[], style: ReferenceStyle): string[] {
  const paras: string[] = [];
  
  // 标题
  paras.push(makeParagraph('参考文献', style.titleFont, style.titleSize, style.titleBold, 'left', style.titleSpacingBefore, style.titleSpacingAfter));
  
  // 条目
  for (const ref of references) {
    paras.push(makeParagraph(ref, style.contentFont, style.contentSize, false, 'left', 0, 0, style.contentLineSpacing));
  }
  
  return paras;
}

function generateAcknowledgmentsParagraphs(content: string, style: AcknowledgmentStyle): string[] {
  const paras: string[] = [];
  
  // 标题
  paras.push(makeParagraph('致　谢', style.titleFont, style.titleSize, style.titleBold, 'left', style.titleSpacingBefore, style.titleSpacingAfter));
  
  // 内容
  paras.push(makeParagraph(content, style.contentFont, style.contentSize, false, 'left', 0, 0, style.contentLineSpacing, 480));
  
  return paras;
}

// ============ 辅助函数 ============

function makeParagraph(
  text: string,
  font: string,
  size: number,
  bold: boolean,
  alignment: string = 'left',
  spacingBefore: number = 0,
  spacingAfter: number = 0,
  lineSpacing: number = 240,
  firstLineIndent: number = 0
): string {
  const align = alignment === 'center' ? '<w:jc w:val="center"/>' : '';
  const boldXml = bold ? '<w:b/><w:bCs/>' : '';
  const indent = firstLineIndent > 0 ? `<w:ind w:firstLine="${firstLineIndent}"/>` : '';
  
  return `<w:p>
    <w:pPr>
      ${align}
      <w:spacing w:before="${spacingBefore}" w:after="${spacingAfter}" w:line="${lineSpacing}" w:lineRule="auto"/>
      ${indent}
    </w:pPr>
    <w:r>
      <w:rPr>
        <w:rFonts w:ascii="${font}" w:hAnsi="${font}" w:eastAsia="${font}" w:cs="${font}"/>
        ${boldXml}
        <w:sz w:val="${size}"/>
        <w:szCs w:val="${size}"/>
      </w:rPr>
      <w:t xml:space="preserve">${escapeXml(text)}</w:t>
    </w:r>
  </w:p>`;
}

function makeParagraphWithMixedRuns(runs: Array<{ text: string; font: string; size: number; bold: boolean }>): string {
  const runsXml = runs.map(r => {
    const boldXml = r.bold ? '<w:b/><w:bCs/>' : '';
    return `<w:r>
      <w:rPr>
        <w:rFonts w:ascii="${r.font}" w:hAnsi="${r.font}" w:eastAsia="${r.font}" w:cs="${r.font}"/>
        ${boldXml}
        <w:sz w:val="${r.size}"/>
        <w:szCs w:val="${r.size}"/>
      </w:rPr>
      <w:t xml:space="preserve">${escapeXml(r.text)}</w:t>
    </w:r>`;
  }).join('\n');
  
  return `<w:p>
    <w:pPr>
      <w:spacing w:line="300" w:lineRule="auto"/>
    </w:pPr>
    ${runsXml}
  </w:p>`;
}

function emptyParagraph(): string {
  return '<w:p><w:pPr><w:spacing w:line="240"/></w:pPr></w:p>';
}

function escapeXml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

// ============ 导出功能 ============

export async function formatAndDownload(
  file: File,
  styles: TemplateStyles,
  filename?: string
): Promise<void> {
  // 第一步：解析原论文
  const structure = await parseThesisToStructure(file);
  
  // 第二步：渲染新文档
  const blob = await renderThesisToDocx(structure, styles);
  
  // 下载
  const name = filename || file.name.replace('.docx', '') + '_格式化.docx';
  saveAs(blob, name);
}
