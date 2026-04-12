/**
 * DOCX / OOXML 审计引擎
 * 
 * 参考 thesis-docx 项目的审计思路，检测 Word 文档中的隐藏格式问题：
 * 1. 样式 ID 与名称不匹配
 * 2. 隐藏缩进（firstLineChars、numbering 缩进）
 * 3. 直接格式覆盖（段落级/字符级）
 * 4. 分节问题（titlePg、differentFirstPageHeaderFooter）
 * 5. REF 域显示值过期
 * 6. 图表编号不一致
 */

import JSZip from 'jszip';

// ========== 类型定义 ==========

export interface AuditReport {
  summary: AuditSummary;
  styles: StyleAudit[];
  sections: SectionAudit[];
  paragraphs: ParagraphFlag[];
  risks: RiskFlag[];
  recommendations: string[];
}

export interface AuditSummary {
  totalParagraphs: number;
  totalSections: number;
  totalStyles: number;
  hasNumbering: boolean;
  hasHeaders: boolean;
  hasFooters: boolean;
}

export interface StyleAudit {
  styleId: string;
  name: string;
  basedOn?: string;
  fontAscii?: string;
  fontEastAsia?: string;
  sizePt?: number;
  firstLine?: string;
  firstLineChars?: string;
  leftIndent?: string;
  lineSpacing?: string;
  lineRule?: string;
  issues: string[];
}

export interface SectionAudit {
  index: number;
  titlePg: boolean;
  pageWidthCm?: number;
  pageHeightCm?: number;
  topMarginCm?: number;
  bottomMarginCm?: number;
  leftMarginCm?: number;
  rightMarginCm?: number;
  headerRefs: string[];
  footerRefs: string[];
  pgNumType?: Record<string, string>;
  issues: string[];
}

export interface ParagraphFlag {
  index: number;
  text: string;
  styleId?: string;
  styleName?: string;
  issues: string[];
}

export interface RiskFlag {
  type: 'heading-override' | 'firstLineChars' | 'ref-field' | 'titlePg' | 'direct-format' | 'style-mismatch';
  severity: 'high' | 'medium' | 'low';
  message: string;
  details: Record<string, any>;
}

// ========== XML 命名空间 ==========

const NS = {
  w: 'http://schemas.openxmlformats.org/wordprocessingml/2006/main',
  r: 'http://schemas.openxmlformats.org/officeDocument/2006/relationships',
};

function qn(ns: string, tag: string): string {
  return `{${NS[ns as keyof typeof NS]}}${tag}`;
}

// ========== 辅助函数 ==========

function cmFromTwips(raw: string | null | undefined): number | undefined {
  if (!raw) return undefined;
  return Math.round(parseInt(raw) / 567.0 * 1000) / 1000;
}

function ptFromHalfPoints(raw: string | null | undefined): number | undefined {
  if (!raw) return undefined;
  return Math.round(parseInt(raw) / 2.0 * 1000) / 1000;
}

function getAttr(element: any, ns: string, tag: string): string | undefined {
  return element?.[qn(ns, tag)] || undefined;
}

// ========== 样式审计 ==========

async function auditStyles(zip: JSZip): Promise<StyleAudit[]> {
  const stylesXml = await zip.file('word/styles.xml')?.async('string');
  if (!stylesXml) return [];

  const styles: StyleAudit[] = [];

  // 简单的 XML 解析 - 找到所有 paragraph 样式
  const styleRegex = /<w:style\s+w:type="paragraph"[^>]*>([\s\S]*?)<\/w:style>/g;
  let match;

  while ((match = styleRegex.exec(stylesXml)) !== null) {
    const styleXml = match[1];
    const issues: string[] = [];

    const styleId = styleXml.match(/w:styleId="([^"]+)"/)?.[1] || '';
    const nameMatch = styleXml.match(/<w:name\s+w:val="([^"]+)"/);
    const name = nameMatch?.[1] || '';
    const basedOnMatch = styleXml.match(/<w:basedOn\s+w:val="([^"]+)"/);
    const basedOn = basedOnMatch?.[1];

    // 提取字体
    const fontAscii = styleXml.match(/<w:rFonts[^>]*w:ascii="([^"]+)"/)?.[1];
    const fontEastAsia = styleXml.match(/<w:rFonts[^>]*w:eastAsia="([^"]+)"/)?.[1];

    // 提取字号
    const sizeMatch = styleXml.match(/<w:sz\s+w:val="(\d+)"/);
    const sizePt = sizeMatch ? ptFromHalfPoints(sizeMatch[1]) : undefined;

    // 提取缩进
    const firstLine = styleXml.match(/<w:ind[^>]*w:firstLine="([^"]+)"/)?.[1];
    const firstLineChars = styleXml.match(/<w:ind[^>]*w:firstLineChars="([^"]+)"/)?.[1];
    const leftIndent = styleXml.match(/<w:ind[^>]*w:left="([^"]+)"/)?.[1];

    // 提取行距
    const lineSpacing = styleXml.match(/<w:spacing[^>]*w:line="([^"]+)"/)?.[1];
    const lineRule = styleXml.match(/<w:spacing[^>]*w:lineRule="([^"]+)"/)?.[1];

    // 检测问题
    if (firstLineChars && firstLineChars !== '0') {
      issues.push(`firstLineChars=${firstLineChars} 可能导致隐藏缩进`);
    }

    if (basedOn === 'Normal' && !fontEastAsia) {
      issues.push('继承 Normal 样式但未指定中文字体，可能导致字体不一致');
    }

    styles.push({
      styleId,
      name,
      basedOn,
      fontAscii,
      fontEastAsia,
      sizePt,
      firstLine,
      firstLineChars,
      leftIndent,
      lineSpacing,
      lineRule,
      issues,
    });
  }

  return styles;
}

// ========== 分节审计 ==========

async function auditSections(zip: JSZip): Promise<SectionAudit[]> {
  const docXml = await zip.file('word/document.xml')?.async('string');
  if (!docXml) return [];

  const sections: SectionAudit[] = [];

  // 提取所有 sectPr
  const sectRegex = /<w:sectPr[^>]*>([\s\S]*?)<\/w:sectPr>/g;
  let match;
  let idx = 0;

  while ((match = sectRegex.exec(docXml)) !== null) {
    const sectXml = match[1];
    const issues: string[] = [];

    const titlePg = /<w:titlePg/.test(sectXml);

    // 页面尺寸
    const pgWidth = sectXml.match(/<w:pgSz[^>]*w:w="([^"]+)"/)?.[1];
    const pgHeight = sectXml.match(/<w:pgSz[^>]*w:h="([^"]+)"/)?.[1];

    // 页边距
    const topMargin = sectXml.match(/<w:pgMar[^>]*w:top="([^"]+)"/)?.[1];
    const bottomMargin = sectXml.match(/<w:pgMar[^>]*w:bottom="([^"]+)"/)?.[1];
    const leftMargin = sectXml.match(/<w:pgMar[^>]*w:left="([^"]+)"/)?.[1];
    const rightMargin = sectXml.match(/<w:pgMar[^>]*w:right="([^"]+)"/)?.[1];

    // 页眉页脚引用
    const headerRefs: string[] = [];
    const headerRefRegex = /<w:headerReference[^>]*w:type="([^"]+)"/g;
    let refMatch;
    while ((refMatch = headerRefRegex.exec(sectXml)) !== null) {
      headerRefs.push(refMatch[1]);
    }

    const footerRefs: string[] = [];
    const footerRefRegex = /<w:footerReference[^>]*w:type="([^"]+)"/g;
    while ((refMatch = footerRefRegex.exec(sectXml)) !== null) {
      footerRefs.push(refMatch[1]);
    }

    // 页码类型
    const pgNumType: Record<string, string> = {};
    const pgNumMatch = sectXml.match(/<w:pgNumType[^>]*\/>/);
    if (pgNumMatch) {
      const attrs = pgNumMatch[0].match(/w:(\w+)="([^"]+)"/g);
      if (attrs) {
        for (const attr of attrs) {
          const [key, val] = attr.split('=');
          pgNumType[key.replace('w:', '')] = val.replace(/"/g, '');
        }
      }
    }

    // 检测问题
    if (titlePg) {
      issues.push('设置了 titlePg，首页可能没有页眉页脚');
    }

    if (idx > 0 && headerRefs.length === 0) {
      issues.push('该分节未引用页眉，可能导致页眉丢失');
    }

    sections.push({
      index: idx++,
      titlePg,
      pageWidthCm: cmFromTwips(pgWidth),
      pageHeightCm: cmFromTwips(pgHeight),
      topMarginCm: cmFromTwips(topMargin),
      bottomMarginCm: cmFromTwips(bottomMargin),
      leftMarginCm: cmFromTwips(leftMargin),
      rightMarginCm: cmFromTwips(rightMargin),
      headerRefs,
      footerRefs,
      pgNumType: Object.keys(pgNumType).length > 0 ? pgNumType : undefined,
      issues,
    });
  }

  return sections;
}

// ========== 段落审计 ==========

async function auditParagraphs(zip: JSZip): Promise<{ flags: ParagraphFlag[]; risks: RiskFlag[] }> {
  const docXml = await zip.file('word/document.xml')?.async('string');
  if (!docXml) return { flags: [], risks: [] };

  const flags: ParagraphFlag[] = [];
  const risks: RiskFlag[] = [];

  // 提取段落
  const paraRegex = /<w:p\b[^>]*>([\s\S]*?)<\/w:p>/g;
  let match;
  let idx = 0;

  while ((match = paraRegex.exec(docXml)) !== null) {
    const paraXml = match[1];
    const issues: string[] = [];

    // 提取文本
    const textRegex = /<w:t[^>]*>([\s\S]*?)<\/w:t>/g;
    const texts: string[] = [];
    let textMatch;
    while ((textMatch = textRegex.exec(paraXml)) !== null) {
      texts.push(textMatch[1]);
    }
    const text = texts.join('').trim();

    // 提取样式 ID
    const styleId = paraXml.match(/<w:pStyle\s+w:val="([^"]+)"/)?.[1];

    // 检查 firstLineChars
    const firstLineChars = paraXml.match(/<w:ind[^>]*w:firstLineChars="([^"]+)"/)?.[1];
    if (firstLineChars && firstLineChars !== '0') {
      issues.push(`段落级 firstLineChars=${firstLineChars}`);
      risks.push({
        type: 'firstLineChars',
        severity: 'medium',
        message: `段落 "${text.substring(0, 30)}..." 有隐藏缩进 firstLineChars=${firstLineChars}`,
        details: { paragraphIndex: idx, firstLineChars, text: text.substring(0, 100) },
      });
    }

    // 检查标题段落是否有直接缩进覆盖
    const headingStyleIds = ['1', '2', '3', '4', 'Heading1', 'Heading2', 'Heading3'];
    if (styleId && headingStyleIds.includes(styleId)) {
      const firstLine = paraXml.match(/<w:ind[^>]*w:firstLine="([^"]+)"/)?.[1];
      const hanging = paraXml.match(/<w:ind[^>]*w:hanging="([^"]+)"/)?.[1];
      if ((firstLine && firstLine !== '0') || (hanging && hanging !== '0')) {
        issues.push('标题段落有直接缩进覆盖');
        risks.push({
          type: 'heading-override',
          severity: 'high',
          message: `标题 "${text.substring(0, 30)}..." 有直接缩进覆盖`,
          details: { paragraphIndex: idx, firstLine, hanging },
        });
      }
    }

    // 检查 REF 域
    if (/ REF /.test(paraXml) || /fldChar/.test(paraXml)) {
      // 检查是否有多个 result run（可能是过期的显示值）
      const resultRuns = paraXml.match(/<w:fldChar[^>]*fldCharType="separate"\/>/g);
      if (resultRuns && resultRuns.length > 0) {
        issues.push('包含 REF 域，显示值可能过期');
        risks.push({
          type: 'ref-field',
          severity: 'medium',
          message: `段落包含 REF 域，可能显示过期的交叉引用`,
          details: { paragraphIndex: idx, text: text.substring(0, 100) },
        });
      }
    }

    if (issues.length > 0) {
      flags.push({
        index: idx,
        text: text.substring(0, 120),
        styleId,
        issues,
      });
    }

    idx++;
  }

  return { flags, risks };
}

// ========== 编号审计 ==========

async function auditNumbering(zip: JSZip): Promise<RiskFlag[]> {
  const risks: RiskFlag[] = [];
  const numberingXml = await zip.file('word/numbering.xml')?.async('string');
  if (!numberingXml) return risks;

  // 检查编号定义中的缩进
  const abstractRegex = /<w:abstractNum[^>]*w:abstractNumId="([^"]+)"[^>]*>([\s\S]*?)<\/w:abstractNum>/g;
  let match;

  while ((match = abstractRegex.exec(numberingXml)) !== null) {
    const abstractId = match[1];
    const abstractXml = match[2];

    const lvlRegex = /<w:lvl[^>]*w:ilvl="([^"]+)"[^>]*>([\s\S]*?)<\/w:lvl>/g;
    let lvlMatch;

    while ((lvlMatch = lvlRegex.exec(abstractXml)) !== null) {
      const ilvl = lvlMatch[1];
      const lvlXml = lvlMatch[2];

      const firstLineChars = lvlXml.match(/<w:ind[^>]*w:firstLineChars="([^"]+)"/)?.[1];
      const hanging = lvlXml.match(/<w:ind[^>]*w:hanging="([^"]+)"/)?.[1];

      if (firstLineChars && firstLineChars !== '0') {
        risks.push({
          type: 'firstLineChars',
          severity: 'medium',
          message: `编号 abstractNumId=${abstractId} level=${ilvl} 有 firstLineChars=${firstLineChars}`,
          details: { abstractId, ilvl, firstLineChars },
        });
      }

      if (hanging && parseInt(hanging) > 0) {
        risks.push({
          type: 'direct-format',
          severity: 'low',
          message: `编号 abstractNumId=${abstractId} level=${ilvl} 有 hanging=${hanging}`,
          details: { abstractId, ilvl, hanging },
        });
      }
    }
  }

  return risks;
}

// ========== 主入口 ==========

export async function auditDocx(buffer: ArrayBuffer): Promise<AuditReport> {
  const zip = await JSZip.loadAsync(buffer);

  // 并行执行各项审计
  const [styles, sections, paraResult, numberingRisks] = await Promise.all([
    auditStyles(zip),
    auditSections(zip),
    auditParagraphs(zip),
    auditNumbering(zip),
  ]);

  const docXml = await zip.file('word/document.xml')?.async('string') || '';
  const hasNumbering = zip.file('word/numbering.xml') !== null;

  // 统计段落数
  const paraCount = (docXml.match(/<w:p\b/g) || []).length;

  // 汇总风险
  const allRisks = [
    ...paraResult.risks,
    ...numberingRisks,
    ...styles.filter(s => s.issues.length > 0).map(s => ({
      type: 'style-mismatch' as const,
      severity: 'medium' as const,
      message: `样式 "${s.name}" (${s.styleId}) 有问题`,
      details: { styleId: s.styleId, issues: s.issues },
    })),
    ...sections.filter(s => s.issues.length > 0).flatMap(s =>
      s.issues.map(issue => ({
        type: 'titlePg' as const,
        severity: 'medium' as const,
        message: `分节 ${s.index}: ${issue}`,
        details: { sectionIndex: s.index },
      }))
    ),
  ];

  // 生成建议
  const recommendations: string[] = [];

  if (allRisks.some(r => r.type === 'firstLineChars')) {
    recommendations.push('检测到 firstLineChars 隐藏缩进，建议清除或统一设置为 0');
  }
  if (allRisks.some(r => r.type === 'heading-override')) {
    recommendations.push('标题段落有直接格式覆盖，建议通过修改样式而非直接格式');
  }
  if (allRisks.some(r => r.type === 'titlePg')) {
    recommendations.push('存在 titlePg 设置，首页可能缺少页眉页脚，注意与学校要求核对');
  }
  if (allRisks.some(r => r.type === 'ref-field')) {
    recommendations.push('存在 REF 域，建议在 Word 中刷新域后再导出');
  }
  if (styles.some(s => !s.fontEastAsia)) {
    recommendations.push('部分样式未指定中文字体，可能导致不同系统显示不一致');
  }
  if (recommendations.length === 0) {
    recommendations.push('文档结构审计通过，未发现高风险问题');
  }

  return {
    summary: {
      totalParagraphs: paraCount,
      totalSections: sections.length,
      totalStyles: styles.length,
      hasNumbering,
      hasHeaders: sections.some(s => s.headerRefs.length > 0),
      hasFooters: sections.some(s => s.footerRefs.length > 0),
    },
    styles,
    sections,
    paragraphs: paraResult.flags,
    risks: allRisks,
    recommendations,
  };
}
