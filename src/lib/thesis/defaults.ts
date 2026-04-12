/**
 * 毕业论文格式化 - 默认配置预设
 */
import { convertInchesToTwip } from 'docx';
import type { TemplateConfig } from './types';

const cn = (pt: number) => pt * 2; // pt to half-points

// ========== 通用默认 ==========

const defaultBodyFont = { ascii: 'Times New Roman', eastAsia: '宋体', size: cn(12) };
const defaultHeadingFont = { ascii: 'Times New Roman', eastAsia: '黑体', size: cn(14), bold: true };
const defaultLineSpacing = 1.5;

const bodySpacing = {
  line: Math.round(defaultLineSpacing * 240),
  before: 0,
  after: 0,
  firstLineIndent: convertInchesToTwip(0.39),
};

// ========== 山西大学预设 ==========

const shanxi: TemplateConfig = {
  preset: 'shanxi',
  page: {
    width: convertInchesToTwip(8.27),
    height: convertInchesToTwip(11.69),
    marginTop: convertInchesToTwip(0.98),
    marginBottom: convertInchesToTwip(0.98),
    marginLeft: convertInchesToTwip(0.98),
    marginRight: convertInchesToTwip(0.79),
  },
  cover: {
    enabled: true,
    schoolName: { ascii: 'Times New Roman', eastAsia: '黑体', size: cn(26), bold: true },
    thesisType: { ascii: 'Times New Roman', eastAsia: '黑体', size: cn(22), bold: true },
    title: { ascii: 'Times New Roman', eastAsia: '黑体', size: cn(22), bold: true },
    fields: [
      { key: 'college', label: '学院', labelFont: { ...defaultBodyFont, size: cn(16) }, valueFont: { ...defaultBodyFont, size: cn(16) }, labelWidth: convertInchesToTwip(1.2), separator: '：' },
      { key: 'major', label: '专业', labelFont: { ...defaultBodyFont, size: cn(16) }, valueFont: { ...defaultBodyFont, size: cn(16) }, labelWidth: convertInchesToTwip(1.2), separator: '：' },
      { key: 'name', label: '姓名', labelFont: { ...defaultBodyFont, size: cn(16) }, valueFont: { ...defaultBodyFont, size: cn(16) }, labelWidth: convertInchesToTwip(1.2), separator: '：' },
      { key: 'studentId', label: '学号', labelFont: { ...defaultBodyFont, size: cn(16) }, valueFont: { ...defaultBodyFont, size: cn(16) }, labelWidth: convertInchesToTwip(1.2), separator: '：' },
      { key: 'advisor', label: '指导教师', labelFont: { ...defaultBodyFont, size: cn(16) }, valueFont: { ...defaultBodyFont, size: cn(16) }, labelWidth: convertInchesToTwip(1.2), separator: '：' },
      { key: 'date', label: '完成日期', labelFont: { ...defaultBodyFont, size: cn(16) }, valueFont: { ...defaultBodyFont, size: cn(16) }, labelWidth: convertInchesToTwip(1.2), separator: '：' },
    ],
    spacing: { schoolToType: convertInchesToTwip(0.8), typeToTitle: convertInchesToTwip(0.6), titleToFields: convertInchesToTwip(0.5), fieldGap: convertInchesToTwip(0.25) },
    preserveImages: true,
  },
  toc: {
    enabled: true,
    title: { ascii: 'Times New Roman', eastAsia: '黑体', size: cn(16), bold: true },
    titleSpacing: { line: 240, before: convertInchesToTwip(0.2), after: convertInchesToTwip(0.3) },
    includeHeading1: true,
    includeHeading2: true,
    includeHeading3: false,
    dotLeader: true,
    indentPerLevel: convertInchesToTwip(0.3),
  },
  title: { ascii: 'Times New Roman', eastAsia: '黑体', size: cn(22), bold: true },
  abstract: {
    enabled: true,
    title: { ascii: 'Times New Roman', eastAsia: '黑体', size: cn(16), bold: true },
    contentFont: { ...defaultBodyFont },
    spacing: { ...bodySpacing, firstLineIndent: convertInchesToTwip(0.39) },
    keywordLabel: '关键词：',
    keywordFont: { ascii: 'Times New Roman', eastAsia: '宋体', size: cn(12), bold: true },
    keywordValueFont: { ...defaultBodyFont },
    showChinese: true,
    showEnglish: true,
    pageBreakBetween: true,
  },
  keywords: {
    chinese: { label: '关键词：', labelFont: { ...defaultBodyFont, bold: true }, valueFont: { ...defaultBodyFont } },
    english: { label: 'Keywords: ', labelFont: { ...defaultBodyFont, bold: true }, valueFont: { ...defaultBodyFont } },
  },
  introduction: {
    enabled: false,
    showChinese: false,
    showEnglish: false,
    titleFont: defaultHeadingFont,
    titleSpacing: { line: 240, before: convertInchesToTwip(0.2), after: convertInchesToTwip(0.1) },
    contentFont: { ...defaultBodyFont },
    contentSpacing: { ...bodySpacing },
  },
  headings: {
    h1: {
      font: { ascii: 'Times New Roman', eastAsia: '黑体', size: cn(16), bold: true },
      spacing: { line: 240, before: convertInchesToTwip(0.3), after: convertInchesToTwip(0.15) },
      alignment: 'left',
      numberingFormat: '第{0}章',
      numberingStyle: 'chinese',
    },
    h2: {
      font: { ascii: 'Times New Roman', eastAsia: '黑体', size: cn(14), bold: true },
      spacing: { line: 240, before: convertInchesToTwip(0.2), after: convertInchesToTwip(0.1) },
      alignment: 'left',
      numberingFormat: '{0}.{1}',
      numberingStyle: 'arabic',
    },
    h3: {
      font: { ascii: 'Times New Roman', eastAsia: '黑体', size: cn(13), bold: true },
      spacing: { line: 240, before: convertInchesToTwip(0.15), after: convertInchesToTwip(0.08) },
      alignment: 'left',
      numberingFormat: '{0}.{1}.{2}',
      numberingStyle: 'arabic',
    },
  },
  body: {
    font: { ...defaultBodyFont },
    spacing: { ...bodySpacing },
    alignment: 'both',
  },
  image: {
    enabled: true,
    alignment: 'center',
    maxWidth: convertInchesToTwip(5.5),
    captionPosition: 'below',
    captionFont: { ascii: 'Times New Roman', eastAsia: '宋体', size: cn(10.5) },
    captionPrefix: '图',
    captionNumbering: 'chapter-dot',
    spacing: { line: 240, before: convertInchesToTwip(0.15), after: convertInchesToTwip(0.15) },
  },
  table: {
    enabled: true,
    captionPosition: 'above',
    captionFont: { ascii: 'Times New Roman', eastAsia: '宋体', size: cn(10.5) },
    captionPrefix: '表',
    captionNumbering: 'chapter-dot',
    headerFont: { ...defaultBodyFont, bold: true },
    bodyFont: { ...defaultBodyFont },
    borderWidth: 4,
    spacing: { line: 240, before: convertInchesToTwip(0.15), after: convertInchesToTwip(0.15) },
  },
  reference: {
    enabled: true,
    title: { ascii: 'Times New Roman', eastAsia: '黑体', size: cn(16), bold: true },
    titleSpacing: { line: 240, before: convertInchesToTwip(0.3), after: convertInchesToTwip(0.15) },
    contentFont: { ...defaultBodyFont },
    contentSpacing: { line: Math.round(1.2 * 240), before: 0, after: 0 },
    numberingFormat: '[{0}]',
    indentHanging: convertInchesToTwip(0.4),
  },
  acknowledgment: {
    enabled: true,
    title: { ascii: 'Times New Roman', eastAsia: '黑体', size: cn(16), bold: true },
    titleSpacing: { line: 240, before: convertInchesToTwip(0.3), after: convertInchesToTwip(0.15) },
    contentFont: { ...defaultBodyFont },
    contentSpacing: { ...bodySpacing },
  },
  footer: {
    pageNumberFont: { ascii: 'Times New Roman', eastAsia: '宋体', size: cn(10.5) },
    pageNumberPosition: 'center',
  },
};

// ========== 通用预设 ==========

const general: TemplateConfig = {
  ...shanxi,
  preset: 'general',
  cover: {
    ...shanxi.cover,
    fields: [
      { key: 'college', label: '学院', labelFont: { ...defaultBodyFont, size: cn(14) }, valueFont: { ...defaultBodyFont, size: cn(14) }, labelWidth: convertInchesToTwip(1), separator: '：' },
      { key: 'major', label: '专业', labelFont: { ...defaultBodyFont, size: cn(14) }, valueFont: { ...defaultBodyFont, size: cn(14) }, labelWidth: convertInchesToTwip(1), separator: '：' },
      { key: 'name', label: '姓名', labelFont: { ...defaultBodyFont, size: cn(14) }, valueFont: { ...defaultBodyFont, size: cn(14) }, labelWidth: convertInchesToTwip(1), separator: '：' },
      { key: 'studentId', label: '学号', labelFont: { ...defaultBodyFont, size: cn(14) }, valueFont: { ...defaultBodyFont, size: cn(14) }, labelWidth: convertInchesToTwip(1), separator: '：' },
      { key: 'advisor', label: '指导教师', labelFont: { ...defaultBodyFont, size: cn(14) }, valueFont: { ...defaultBodyFont, size: cn(14) }, labelWidth: convertInchesToTwip(1), separator: '：' },
      { key: 'date', label: '日期', labelFont: { ...defaultBodyFont, size: cn(14) }, valueFont: { ...defaultBodyFont, size: cn(14) }, labelWidth: convertInchesToTwip(1), separator: '：' },
    ],
  },
};

// ========== 清华预设 ==========

const tsinghua: TemplateConfig = {
  ...shanxi,
  preset: 'tsinghua',
  page: {
    ...shanxi.page,
    marginTop: convertInchesToTwip(1.18),
    marginBottom: convertInchesToTwip(1.18),
    marginLeft: convertInchesToTwip(1.18),
    marginRight: convertInchesToTwip(1.18),
  },
  cover: {
    ...shanxi.cover,
    thesisType: { ascii: 'Times New Roman', eastAsia: '黑体', size: cn(22), bold: true },
    fields: [
      { key: 'name', label: '姓名', labelFont: { ...defaultBodyFont, size: cn(14) }, valueFont: { ...defaultBodyFont, size: cn(14) }, labelWidth: convertInchesToTwip(1), separator: '：' },
      { key: 'studentId', label: '学号', labelFont: { ...defaultBodyFont, size: cn(14) }, valueFont: { ...defaultBodyFont, size: cn(14) }, labelWidth: convertInchesToTwip(1), separator: '：' },
      { key: 'advisor', label: '指导教师', labelFont: { ...defaultBodyFont, size: cn(14) }, valueFont: { ...defaultBodyFont, size: cn(14) }, labelWidth: convertInchesToTwip(1), separator: '：' },
    ],
  },
};

// ========== 导出 ==========

export const PRESETS: Record<string, TemplateConfig> = {
  general,
  shanxi,
  tsinghua,
};

export function getPresetConfig(preset: string): TemplateConfig {
  return PRESETS[preset] || PRESETS.general;
}

export function getPresetList() {
  return [
    { id: 'general', name: '通用格式', desc: '适用于大多数高校' },
    { id: 'shanxi', name: '山西大学', desc: '黑体标题 + 宋体正文 + 1.5倍行距' },
    { id: 'tsinghua', name: '清华大学', desc: '清华本科毕业论文格式' },
  ];
}
