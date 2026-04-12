/**
 * DOCX 论文深度解析器
 * 提取论文的完整骨架结构和格式信息
 */
import * as JSZip from 'jszip';

// ========== 类型定义 ==========

export interface ThesisAnalysis {
  filename: string;
  fileSize: number;
  pageSetup: PageSetup;
  sections: SectionInfo[];
  styles: StyleInfo[];
  structure: StructureInfo;
  images: MediaInfo[];
  tables: TableInfo[];
  crossRefs: CrossRefInfo;
  paragraphs: ParagraphDetail[];
}

export interface PageSetup {
  widthCm: number;
  heightCm: number;
  marginTopCm: number;
  marginRightCm: number;
  marginBottomCm: number;
  marginLeftCm: number;
  sectionCount: number;
  titlePg: boolean;
}

export interface SectionInfo {
  index: number;
  titlePg: boolean;
  pgNumStart?: number;
  hasHeader: boolean;
  hasFooter: boolean;
}

export interface StyleInfo {
  styleId: string;
  name: string;
  type: string;
  asciiFont?: string;
  eastAsiaFont?: string;
  sizePt?: number;
  bold: boolean;
  lineSpacing?: number;
  firstLineChars?: number;
  align?: string;
}

export interface StructureInfo {
  cover: CoverInfo;
  abstractCN: AbstractInfo;
  abstractEN: AbstractInfo;
  toc: TocInfo;
  chapters: ChapterInfo[];
  references: ReferenceInfo;
  acknowledgments: AcknowledgmentInfo;
}

export interface CoverInfo {
  found: boolean;
  title?: string;
  schoolName?: string;
  fields: { key: string; value: string; font?: string; size?: number; bold?: boolean; align?: string }[];
}

export interface AbstractInfo {
  found: boolean;
  title?: string;
  titleFont?: string;
  titleSize?: number;
  bodyFont?: string;
  bodyFirstLineIndent?: boolean;
  keywords?: string;
  keywordFont?: string;
}

export interface TocInfo {
  found: boolean;
  hasTocField: boolean;
}

export interface ChapterInfo {
  level: number;
  text: string;
  font?: string;
  size?: number;
  bold: boolean;
  paragraphIndex: number;
}

export interface ReferenceInfo {
  found: boolean;
  titleStyle?: string;
  itemCount: number;
  numberingFormat: string; // '[N]' | 'N.' | 'N)' etc.
  hasHangingIndent: boolean;
  fonts: string[];
  consistent: boolean;
}

export interface AcknowledgmentInfo {
  found: boolean;
  titleStyle?: string;
  paragraphCount: number;
  bodyFont?: string;
}

export interface MediaInfo {
  path: string;
  extension: string;
  sizeBytes: number;
}

export interface TableInfo {
  index: number;
  caption?: string;
  rowCount: number;
  colCount: number;
}

export interface CrossRefInfo {
  refCount: number;
  seqCount: number;
  tocCount: number;
  hyperLinkCount: number;
  totalFields: number;
}

export interface ParagraphDetail {
  index: number;
  text: string;
  styleId?: string;
  styleName?: string;
  eastAsiaFonts: string[];
  sizes: number[];
  bold: boolean;
  italic: boolean;
  lineSpacing?: number;
  firstLineChars?: number;
  leftIndent?: number;
  align?: string;
  hasImage: boolean;
  hasField: boolean;
}

// ========== XML 辅助 ==========

function findAttr(xml: string, regex: RegExp): string | undefined {
  const m = xml.match(regex);
  return m ? m[1] : undefined;
}

function findAttrs(xml: string, regex: RegExp): string[] {
  const results: string[] = [];
  let m;
  while ((m = regex.exec(xml)) !== null) {
    results.push(m[1]);
  }
  return results;
}

// ========== 主解析函数 ==========

export async function parseThesis(buffer: ArrayBuffer, filename: string): Promise<ThesisAnalysis> {
  const zip = await JSZip.loadAsync(buffer);
  const docXml = await zip.file('word/document.xml')?.async('string') || '';
  const stylesXml = await zip.file('word/styles.xml')?.async('string') || '';
  const numberingXml = await zip.file('word/numbering.xml')?.async('string') || '';

  // 1. 页面设置
  const pageSetup = parsePageSetup(docXml);

  // 2. 分节信息
  const sections = parseSections(docXml);

  // 3. 样式定义
  const styles = parseStyles(stylesXml);

  // 4. 段落详情
  const paragraphs = parseParagraphs(docXml);

  // 5. 媒体文件
  const images = parseImages(zip);

  // 6. 表格
  const tables = parseTables(docXml);

  // 7. 交叉引用
  const crossRefs = parseCrossRefs(docXml);

  // 8. 文档结构
  const structure = parseStructure(paragraphs, docXml);

  return {
    filename,
    fileSize: buffer.byteLength,
    pageSetup,
    sections,
    styles,
    structure,
    images,
    tables,
    crossRefs,
    paragraphs,
  };
}

// ========== 页面设置 ==========

function parsePageSetup(docXml: string): PageSetup {
  const sectPrs = docXml.match(/<w:sectPr[^>]*>([\s\S]*?)<\/w:sectPr>/g) || [];
  const lastSect = sectPrs[sectPrs.length - 1] || '';
  const allSects = sectPrs.join('');

  const pgSz = lastSect.match(/<w:pgSz[^>]*/)?.[0] || '';
  const pgMar = lastSect.match(/<w:pgMar[^>]*/)?.[0] || '';

  return {
    widthCm: round2(parseInt(findAttr(pgSz, /w:w="(\d+)"/) || '0') / 567),
    heightCm: round2(parseInt(findAttr(pgSz, /w:h="(\d+)"/) || '0') / 567),
    marginTopCm: round2(parseInt(findAttr(pgMar, /w:top="(\d+)"/) || '0') / 567),
    marginRightCm: round2(parseInt(findAttr(pgMar, /w:right="(\d+)"/) || '0') / 567),
    marginBottomCm: round2(parseInt(findAttr(pgMar, /w:bottom="(\d+)"/) || '0') / 567),
    marginLeftCm: round2(parseInt(findAttr(pgMar, /w:left="(\d+)"/) || '0') / 567),
    sectionCount: sectPrs.length,
    titlePg: /<w:titlePg/.test(allSects),
  };
}

function round2(n: number): number { return Math.round(n * 100) / 100; }

// ========== 分节 ==========

function parseSections(docXml: string): SectionInfo[] {
  const sectPrs = docXml.match(/<w:sectPr[^>]*>([\s\S]*?)<\/w:sectPr>/g) || [];
  return sectPrs.map((sect, i) => {
    const pgNum = sect.match(/<w:pgNumType[^/]*/)?.[0] || '';
    return {
      index: i,
      titlePg: /<w:titlePg/.test(sect),
      pgNumStart: parseInt(findAttr(pgNum, /w:start="(\d+)"/) || '0') || undefined,
      hasHeader: /<w:headerReference/.test(sect),
      hasFooter: /<w:footerReference/.test(sect),
    };
  });
}

// ========== 样式 ==========

function parseStyles(stylesXml: string): StyleInfo[] {
  const styles: StyleInfo[] = [];
  const styleRegex = /<w:style\s+w:type="([^"]*)"[^>]*?>([\s\S]*?)<\/w:style>/g;
  let m;

  while ((m = styleRegex.exec(stylesXml)) !== null) {
    const type = m[1];
    const content = m[2];

    const styleId = findAttr(content, /w:styleId="([^"]*)"/) || '';
    const name = findAttr(content, /<w:name\s+w:val="([^"]*)"/) || '';
    const asciiFont = findAttr(content, /w:ascii="([^"]*)"/);
    const eaFont = findAttr(content, /w:eastAsia="([^"]*)"/);
    const sz = findAttr(content, /<w:sz\s+w:val="(\d+)"/);
    const bold = /<w:b\/>/.test(content) || /<w:b\s/.test(content);
    const line = findAttr(content, /<w:spacing[^>]*w:line="(\d+)"/);
    const flc = findAttr(content, /<w:ind[^>]*w:firstLineChars="(\d+)"/);
    const jc = findAttr(content, /<w:jc\s+w:val="(\w+)"/);

    styles.push({
      styleId, name, type,
      asciiFont, eastAsiaFont: eaFont,
      sizePt: sz ? parseInt(sz) / 2 : undefined,
      bold,
      lineSpacing: line ? parseInt(line) / 240 : undefined,
      firstLineChars: flc ? parseInt(flc) : undefined,
      align: jc,
    });
  }
  return styles;
}

// ========== 段落解析 ==========

function parseParagraphs(docXml: string): ParagraphDetail[] {
  const paras: ParagraphDetail[] = [];
  const paraRegex = /<w:p\b[^>]*>([\s\S]*?)<\/w:p>/g;
  let m;
  let idx = 0;

  while ((m = paraRegex.exec(docXml)) !== null) {
    const para = m[1];
    const texts = findAttrs(para, /<w:t[^>]*>([\s\S]*?)<\/w:t>/g);
    let text = texts.join('').trim();
    
    // 过滤掉包含XML标签的文本
    if (text.includes('<w:') || text.includes('</w:')) {
      text = '';
    }

    const styleId = findAttr(para, /<w:pStyle\s+w:val="([^"]*)"/);
    const eaFonts = [...new Set(findAttrs(para, /w:eastAsia="([^"]*)"/g))];
    const sizes = [...new Set(findAttrs(para, /<w:sz\s+w:val="(\d+)"/g).map(s => parseInt(s) / 2))];
    const bold = /<w:rPr[^>]*>[\s\S]*?<w:b\/>/.test(para);
    const italic = /<w:rPr[^>]*>[\s\S]*?<w:i\/>/.test(para);

    const lineAttr = findAttr(para, /<w:spacing[^>]*w:line="(\d+)"/);
    const flcAttr = findAttr(para, /<w:ind[^>]*w:firstLineChars="(\d+)"/);
    const leftAttr = findAttr(para, /<w:ind[^>]*w:left="(\d+)"/);
    const jcAttr = findAttr(para, /<w:jc\s+w:val="(\w+)"/);

    const hasImage = /<w:drawing|<w:pict/.test(para);
    const hasField = /<w:fldChar|<w:instrText/.test(para);

    paras.push({
      index: idx++,
      text: text.substring(0, 200),
      styleId: styleId || undefined,
      eastAsiaFonts: eaFonts,
      sizes,
      bold,
      italic,
      lineSpacing: lineAttr ? parseInt(lineAttr) / 240 : undefined,
      firstLineChars: flcAttr ? parseInt(flcAttr) : undefined,
      leftIndent: leftAttr ? parseInt(leftAttr) : undefined,
      align: jcAttr,
      hasImage,
      hasField,
    });
  }
  return paras;
}

// ========== 媒体 ==========

function parseImages(zip: any): MediaInfo[] {
  const images: MediaInfo[] = [];
  for (const [path, file] of Object.entries(zip.files || {})) {
    const f = file as any;
    if (path.startsWith('word/media/') && !f.dir) {
      images.push({
        path,
        extension: path.split('.').pop()?.toLowerCase() || '',
        sizeBytes: 0,
      });
    }
  }
  return images;
}

// ========== 表格 ==========

function parseTables(docXml: string): TableInfo[] {
  const tables: TableInfo[] = [];
  const tblRegex = /<w:tbl\b[^>]*>([\s\S]*?)<\/w:tbl>/g;
  let m;
  let idx = 0;

  while ((m = tblRegex.exec(docXml)) !== null) {
    const tbl = m[1];
    const rows = tbl.match(/<w:tr\b/g) || [];
    const firstRow = tbl.match(/<w:tr\b[^>]*>([\s\S]*?)<\/w:tr>/)?.[1] || '';
    const cols = firstRow.match(/<w:tc\b/g) || [];

    tables.push({
      index: idx++,
      rowCount: rows.length,
      colCount: cols.length,
    });
  }
  return tables;
}

// ========== 交叉引用 ==========

function parseCrossRefs(docXml: string): CrossRefInfo {
  const instrTexts = docXml.match(/<w:instrText[^>]*>([\s\S]*?)<\/w:instrText>/g) || [];
  const allInstr = instrTexts.join(' ');

  return {
    refCount: (allInstr.match(/REF\s/g) || []).length,
    seqCount: (allInstr.match(/SEQ\s/g) || []).length,
    tocCount: (allInstr.match(/TOC\s/g) || []).length,
    hyperLinkCount: (allInstr.match(/HYPERLINK/g) || []).length,
    totalFields: (docXml.match(/<w:fldChar\s+w:fldCharType="begin"/g) || []).length,
  };
}

// ========== 文档结构 ==========

function parseStructure(paragraphs: ParagraphDetail[], docXml: string): StructureInfo {
  // 封面
  const cover = parseCover(paragraphs);

  // 摘要
  const abstractCN = parseAbstract(paragraphs, 'cn');
  const abstractEN = parseAbstract(paragraphs, 'en');

  // 目录
  const toc = { found: false, hasTocField: /TOC/.test(docXml) };

  // 章节
  const chapters = parseChapters(paragraphs);

  // 参考文献
  const references = parseReferences(paragraphs);

  // 致谢
  const acknowledgments = parseAcknowledgments(paragraphs);

  return { cover, abstractCN, abstractEN, toc, chapters, references, acknowledgments };
}

function parseCover(paragraphs: ParagraphDetail[]): CoverInfo {
  const cover: CoverInfo = { found: false, fields: [] };
  const coverRange = paragraphs.slice(0, 30);

  // 调试信息：记录前10个段落
  console.log('=== 封面解析调试 ===');
  for (let i = 0; i < Math.min(10, coverRange.length); i++) {
    const p = coverRange[i];
    console.log(`段落${i}: "${p.text}"`);
    console.log(`  长度: ${p.text.length}`);
    console.log(`  包含制表符: ${p.text.includes('\t')}`);
    console.log(`  包含空格: ${p.text.includes(' ')}`);
    // 显示字符编码
    const charCodes = [];
    for (let j = 0; j < Math.min(20, p.text.length); j++) {
      charCodes.push(p.text.charCodeAt(j));
    }
    console.log(`  前20个字符编码: ${charCodes.join(', ')}`);
  }

  // 已知标签
  const knownLabels = ['学院', '专业', '姓名', '学号', '指导教师', '导师', '学习年限', '完成日期', '申请学位', '题目'];
  const labelSet = new Set(knownLabels);

  // 标题收集（处理多行标题）
  let titleLines: string[] = [];
  let titleStarted = false;

  for (let i = 0; i < coverRange.length; i++) {
    const p = coverRange[i];
    if (!p.text) continue;

    // 学校名称
    if (!cover.schoolName && /大学$/.test(p.text) && p.text.length < 30) {
      cover.schoolName = p.text;
      cover.found = true;
      continue;
    }

    // 论文类型（如"2026届本科生毕业论文（设计）"）
    if (/(本科|硕士|博士)?(毕业|学位)论文/.test(p.text) && p.text.length < 40) {
      cover.found = true;
      continue;
    }

    // 格式1：同行格式 "学院：化学化工学院"
    const fieldMatch = p.text.match(/^(学院|专业|姓名|学号|指导教师|导师|学习年限|完成日期|申请学位|题目)\s*[：:]\s*(.+)$/);
    if (fieldMatch) {
      cover.fields.push({
        key: fieldMatch[1],
        value: fieldMatch[2].trim(),
        font: p.eastAsiaFonts[0],
        size: p.sizes[0],
        bold: p.bold,
        align: p.align,
      });
      cover.found = true;
      continue;
    }

    // 格式2：分离格式 - 标签单独一段，值在下一段
    if (labelSet.has(p.text.trim()) && i + 1 < coverRange.length) {
      const nextP = coverRange[i + 1];
      if (nextP.text && nextP.text.length > 0 && !labelSet.has(nextP.text.trim())) {
        cover.fields.push({
          key: p.text.trim(),
          value: nextP.text.trim(),
          font: nextP.eastAsiaFonts[0],
          size: nextP.sizes[0],
          bold: nextP.bold,
          align: nextP.align,
        });
        cover.found = true;
        continue;
      }
    }

    // 格式3：空格分隔格式 "学    院          自动化与软件学院"
    // 支持制表符和多个空格
    const spaceMatch = p.text.match(/^(学院|专业|姓名|学号|指导教师|导师|学习年限|完成日期|申请学位|题目)[\s\t]{2,}(.+)$/);
    if (spaceMatch) {
      cover.fields.push({
        key: spaceMatch[1],
        value: spaceMatch[2].trim(),
        font: p.eastAsiaFonts[0],
        size: p.sizes[0],
        bold: p.bold,
        align: p.align,
      });
      cover.found = true;
      continue;
    }

    // 格式4：题目格式 "题    目    基于SpringBoot的支教管理系统"
    // 支持制表符和多个空格
    const titleMatch = p.text.match(/^题[\s\t]*目[\s\t]{2,}(.+)$/);
    if (titleMatch) {
      titleLines.push(titleMatch[1].trim());
      titleStarted = true;
      cover.found = true;
      continue;
    }

    // 收集标题的后续行（缩进的行）
    if (titleStarted && /^\s{5,}/.test(p.text) && p.text.trim().length > 0) {
      titleLines.push(p.text.trim());
      continue;
    } else if (titleStarted) {
      titleStarted = false;
    }

    // 标题（较长、非标签、非学校名、非类型、字号较大）
    if (!cover.title && p.text.length > 8 && p.text.length < 100 &&
      !p.text.includes('：') && !p.text.includes(':') &&
      !labelSet.has(p.text.trim()) &&
      !/^(20\d{2}届|本科|硕士|博士|毕业|学位|论文|设计)/.test(p.text) &&
      !/大学$/.test(p.text) &&
      p.sizes.length > 0 && Math.max(...p.sizes) >= 14 &&
      !/^\d+$/.test(p.text)) {
      cover.title = p.text;
    }
  }

  // 处理收集到的多行标题
  if (titleLines.length > 0 && !cover.title) {
    cover.title = titleLines.join(' ').replace(/\s+/g, ' ').trim();
  }

  return cover;
}

function parseAbstract(paragraphs: ParagraphDetail[], lang: 'cn' | 'en'): AbstractInfo {
  const info: AbstractInfo = { found: false };
  const keywordsLabel = lang === 'cn' ? '关键词' : 'Key.?words|Keywords';
  const abstractTitle = lang === 'cn' ? /摘\s*要/ : /Abstract|ABSTRACT/;
  const kwRegex = new RegExp(keywordsLabel + '\\s*[：:]\\s*(.+)$', 'i');

  let inAbstract = false;
  let bodyCount = 0;

  for (const p of paragraphs) {
    if (!p.text) continue;
    const text = (p.text || '').trim();
    if (!text) continue;

    // 关键词行（优先检测，不管 inAbstract 状态）
    if (!info.keywords) {
      const kwMatch = text.match(kwRegex);
      if (kwMatch && kwMatch[1]) {
        info.keywords = kwMatch[1].trim();
        info.keywordFont = p.eastAsiaFonts[0];
        if (!info.found) info.found = true;
        inAbstract = false;
        continue;
      }
    }

    // 检测摘要标题（独立的"摘要"或"Abstract"段落，不含冒号）
    if (abstractTitle.test(text) && text.length < 30 && !text.includes('：') && !text.includes(':')) {
      info.found = true;
      info.title = text;
      info.titleFont = p.eastAsiaFonts[0];
      info.titleSize = p.sizes[0];
      inAbstract = true;
      continue;
    }

    // "摘要: xxx" 格式（摘要标题和内容同行）
    if (!info.found && /^(摘要|Abstract)\s*[：:].{10,}/i.test(text)) {
      info.found = true;
      info.title = lang === 'cn' ? '摘要' : 'Abstract';
      inAbstract = true;
      if (p.eastAsiaFonts.length > 0) info.bodyFont = p.eastAsiaFonts[0];
      if (p.firstLineChars && p.firstLineChars > 0) info.bodyFirstLineIndent = true;
      bodyCount++;
      continue;
    }

    if (inAbstract) {
      // 遇到下一个大标题就停止（但不包括关键词，上面已处理）
      if (/^(摘\s*要|Abstract|引\s*言|第[一二三四五六七八九十]+章|参考文献|致\s*谢|附\s*录)/i.test(text) && text.length < 30) {
        inAbstract = false;
        continue;
      }

      // 摘要正文
      if (text.length > 3) {
        if (!info.bodyFont && p.eastAsiaFonts.length > 0) {
          info.bodyFont = p.eastAsiaFonts[0];
        }
        if (p.firstLineChars && p.firstLineChars > 0) {
          info.bodyFirstLineIndent = true;
        }
        bodyCount++;
      }
    }
  }

  return info;
}

function parseChapters(paragraphs: ParagraphDetail[]): ChapterInfo[] {
  const chapters: ChapterInfo[] = [];

  const patterns = [
    { regex: /^第\s*[一二三四五六七八九十]+\\s*[章节]/, level: 1 },
    { regex: /^\d+\.[\s\S]*[^\d]/, level: 1 },  // 匹配"1. 标题"或"1.标题"
    { regex: /^\d+\.\d+[\s\S]*[^\d]/, level: 2 },  // 匹配"1.1 标题"或"1.1标题"
    { regex: /^\d+\.\d+\.\d+[\s\S]*[^\d]/, level: 3 },  // 匹配"1.1.1 标题"或"1.1.1标题"
  ];

  // 找到摘要结束位置（跳过摘要区域的假标题）
  let abstractEnd = 0;
  let foundAbstract = false;
  for (let i = 0; i < paragraphs.length; i++) {
    if (/摘\s*要|Abstract/i.test(paragraphs[i].text) && paragraphs[i].text.length < 30) {
      foundAbstract = true;
    }
    if (foundAbstract && /关键词|Keywords/i.test(paragraphs[i].text)) {
      abstractEnd = i + 1;
      break;
    }
  }

  for (const p of paragraphs) {
    if (!p.text) continue;
    // 跳过摘要区域的假标题
    if (p.index < abstractEnd) continue;

    for (const { regex, level } of patterns) {
      if (regex.test(p.text)) {
        chapters.push({
          level,
          text: p.text.substring(0, 80),
          font: p.eastAsiaFonts[0],
          size: p.sizes[0],
          bold: p.bold,
          paragraphIndex: p.index,
        });
        break;
      }
    }
  }

  return chapters;
}

function parseReferences(paragraphs: ParagraphDetail[]): ReferenceInfo {
  const info: ReferenceInfo = {
    found: false,
    itemCount: 0,
    numberingFormat: 'unknown',
    hasHangingIndent: false,
    fonts: [],
    consistent: true,
  };

  let inRefs = false;
  const refParas: ParagraphDetail[] = [];

  for (const p of paragraphs) {
    if (/^参考文献/.test(p.text) && p.text.length < 20) {
      inRefs = true;
      info.found = true;
      info.titleStyle = p.styleId;
      continue;
    }
    if (inRefs && (/^致谢$/.test(p.text) || /^致 谢$/.test(p.text) || /^附录/.test(p.text))) break;
    if (inRefs && p.text.length > 5) {
      // 参考文献条目：有编号开头 或 无编号（直接以作者名开头，含[J][M]等标识）
      const hasNumbering = /^\[?\d+\]?[.)\s]/.test(p.text) || /^\[\d+\]/.test(p.text);
      const hasRefMarker = /\[J\]|\[M\]|\[C\]|\[D\]|\[EB\/OL\]|\[S\]/.test(p.text);
      const looksLikeRef = p.text.length > 20 && (hasNumbering || hasRefMarker || /^[A-Z]/.test(p.text));
      if (looksLikeRef) {
        refParas.push(p);
        info.itemCount++;
      }
    }
  }

  if (refParas.length > 0) {
    // 检测编号格式
    const firstRef = refParas[0].text;
    if (/^\[\d+\]/.test(firstRef)) info.numberingFormat = '[N]';
    else if (/^\d+[.)]/.test(firstRef)) info.numberingFormat = 'N.';
    else if (/^\d+\./.test(firstRef)) info.numberingFormat = 'N.';

    // 检查悬挂缩进
    info.hasHangingIndent = refParas.some(p => (p.leftIndent || 0) > 0);

    // 检查字体一致性
    info.fonts = [...new Set(refParas.flatMap(p => p.eastAsiaFonts))];
    info.consistent = info.fonts.length <= 1;
  }

  return info;
}

function parseAcknowledgments(paragraphs: ParagraphDetail[]): AcknowledgmentInfo {
  const info: AcknowledgmentInfo = { found: false, paragraphCount: 0 };

  let inAck = false;

  for (const p of paragraphs) {
    if (/^致\s*谢/.test(p.text) && p.text.length < 20) {
      info.found = true;
      info.titleStyle = p.styleId;
      inAck = true;
      continue;
    }
    if (inAck && p.text.length > 3) {
      info.paragraphCount++;
      if (!info.bodyFont && p.eastAsiaFonts.length > 0) {
        info.bodyFont = p.eastAsiaFonts[0];
      }
    }
  }

  return info;
}
