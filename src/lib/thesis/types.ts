/**
 * 毕业论文格式化 - 模块化配置系统
 * 
 * 每个模块独立配置，最后整合输出
 */

// ========== 页面设置 ==========

export interface PageConfig {
  width: number;    // twips
  height: number;   // twips
  marginTop: number;
  marginBottom: number;
  marginLeft: number;
  marginRight: number;
}

// ========== 字体配置 ==========

export interface FontConfig {
  ascii: string;
  eastAsia: string;
  size: number;     // half-points
  bold?: boolean;
  color?: string;
}

// ========== 间距配置 ==========

export interface SpacingConfig {
  line: number;     // 240 = 1倍
  before: number;   // twips
  after: number;    // twips
  firstLineIndent?: number; // twips
}

// ========== 封面配置 ==========

export interface CoverConfig {
  enabled: boolean;
  schoolName: FontConfig;
  thesisType: FontConfig;     // "毕业论文" / "本科毕业论文"
  title: FontConfig;
  fields: CoverFieldConfig[];
  spacing: {
    schoolToType: number;
    typeToTitle: number;
    titleToFields: number;
    fieldGap: number;
  };
  preserveImages: boolean;    // 保留模板中的校徽等图片
}

export interface CoverFieldConfig {
  key: string;           // 对应论文数据中的字段
  label: string;         // 显示的标签
  labelFont: FontConfig;
  valueFont: FontConfig;
  labelWidth: number;    // 标签宽度（twips）
  separator: string;     // 分隔符，默认 "："
}

// ========== 摘要配置 ==========

export interface AbstractConfig {
  enabled: boolean;
  title: FontConfig;     // "摘要" / "Abstract"
  contentFont: FontConfig;
  spacing: SpacingConfig;
  keywordLabel: string;  // "关键词：" / "Keywords: "
  keywordFont: FontConfig;
  keywordValueFont: FontConfig;
  showChinese: boolean;
  showEnglish: boolean;
  pageBreakBetween: boolean; // 中英文之间分页
}

// ========== 章节标题配置 ==========

export interface HeadingConfig {
  font: FontConfig;
  spacing: SpacingConfig;
  alignment: 'left' | 'center' | 'right';
  numberingFormat?: string;  // "第{0}章" / "{0}.{1}" / "一、"
  numberingStyle?: 'chinese' | 'arabic' | 'roman' | 'none';
}

// ========== 正文配置 ==========

export interface BodyConfig {
  font: FontConfig;
  spacing: SpacingConfig;
  alignment: 'left' | 'center' | 'right' | 'both';
}

// ========== 图片配置 ==========

export interface ImageConfig {
  enabled: boolean;
  alignment: 'center' | 'left' | 'right';
  maxWidth: number;      // EMUs (English Metric Units)
  captionPosition: 'below' | 'above';
  captionFont: FontConfig;
  captionPrefix: string; // "图" / "Figure "
  captionNumbering: 'chapter-dot' | 'continuous';  // "图3-1" / "图1"
  spacing: SpacingConfig;
}

// ========== 表格配置 ==========

export interface TableConfig {
  enabled: boolean;
  captionPosition: 'above' | 'below';
  captionFont: FontConfig;
  captionPrefix: string; // "表" / "Table "
  captionNumbering: 'chapter-dot' | 'continuous';
  headerFont: FontConfig;
  bodyFont: FontConfig;
  borderWidth: number;   // eighths of a point
  spacing: SpacingConfig;
}

// ========== 参考文献配置 ==========

export interface ReferenceConfig {
  enabled: boolean;
  title: FontConfig;
  titleSpacing: SpacingConfig;
  contentFont: FontConfig;
  contentSpacing: SpacingConfig;
  numberingFormat: string;  // "[{0}]" / "{0}."
  indentHanging: number;    // 悬挂缩进（twips）
}

// ========== 致谢配置 ==========

export interface AcknowledgmentConfig {
  enabled: boolean;
  title: FontConfig;
  titleSpacing: SpacingConfig;
  contentFont: FontConfig;
  contentSpacing: SpacingConfig;
}

// ========== 目录配置 ==========

export interface TocConfig {
  enabled: boolean;
  title: FontConfig;
  titleSpacing: SpacingConfig;
  includeHeading1: boolean;
  includeHeading2: boolean;
  includeHeading3: boolean;
  dotLeader: boolean;
  indentPerLevel: number;  // twips per level
}

// ========== 引言配置 ==========

export interface IntroductionConfig {
  enabled: boolean;
  showChinese: boolean;
  showEnglish: boolean;
  titleFont: FontConfig;
  titleSpacing: SpacingConfig;
  contentFont: FontConfig;
  contentSpacing: SpacingConfig;
}

// ========== 关键词配置 ==========

export interface KeywordConfig {
  label: string;
  labelFont: FontConfig;
  valueFont: FontConfig;
}

// ========== 完整模板配置 ==========

export interface TemplateConfig {
  preset: string;
  page: PageConfig;
  cover: CoverConfig;
  toc: TocConfig;
  title: FontConfig;
  abstract: AbstractConfig;
  keywords: {
    chinese: KeywordConfig;
    english: KeywordConfig;
  };
  introduction: IntroductionConfig;
  headings: {
    h1: HeadingConfig;
    h2: HeadingConfig;
    h3: HeadingConfig;
  };
  body: BodyConfig;
  image: ImageConfig;
  table: TableConfig;
  reference: ReferenceConfig;
  acknowledgment: AcknowledgmentConfig;
  footer: {
    pageNumberFont: FontConfig;
    pageNumberPosition: 'center' | 'right' | 'left';
  };
}

// ========== 论文内容结构 ==========

export interface ThesisStructure {
  cover: {
    title: string;
    subtitle?: string;
    schoolName?: string;
    thesisType?: string;
    fields: { key: string; value: string }[];
    imageData?: { data: ArrayBuffer; ext: string }[];
  };
  abstractCN: {
    title: string;
    content: string;
    keywords: string;
  };
  abstractEN: {
    title: string;
    content: string;
    keywords: string;
  };
  introduction?: {
    chinese?: string;
    english?: string;
  };
  chapters: ChapterStructure[];
  images: ImageStructure[];
  tables: TableStructure[];
  references: string[];
  acknowledgments: string;
}

export interface ChapterStructure {
  level: number;
  title: string;
  paragraphs: string[];
  subChapters?: ChapterStructure[];
}

export interface ImageStructure {
  index: number;
  data: ArrayBuffer;
  ext: string;
  caption?: string;
  width?: number;
  height?: number;
  alignment?: 'center' | 'left' | 'right';
}

export interface TableStructure {
  index: number;
  caption?: string;
  rows: string[][];
}

// ========== 格式化结果 ==========

export interface FormatResult {
  buffer: ArrayBuffer;
  stats: {
    pages: number;
    chapters: number;
    images: number;
    tables: number;
    references: number;
    sectionsProcessed: string[];
  };
  warnings: string[];
}
