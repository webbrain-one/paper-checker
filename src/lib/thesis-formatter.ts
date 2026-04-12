// 山西大学毕业论文格式化引擎
// 严格按照化学化工学院本科毕业论文模板

import {
  Document,
  Packer,
  Paragraph,
  TextRun,
  AlignmentType,
  PageNumber,
  Footer,
  Header,
  PageBreak,
  Tab,
  TabStopType,
  TabStopPosition,
  convertInchesToTwip,
} from 'docx';
import { saveAs } from 'file-saver';

// ============ 格式定义 ============

export interface ThesisFormat {
  name: string;
  description: string;
  page: PageFormat;
  titlePage: TitlePageFormat;
  abstract: AbstractFormat;
  body: BodyFormat;
  headings: HeadingFormat;
  references: ReferencesFormat;
  acknowledgments: AcknowledgmentsFormat;
  pageNumber: PageNumberFormat;
}

export interface PageFormat {
  width: number;          // cm
  height: number;         // cm
  marginTop: number;      // cm
  marginBottom: number;   // cm
  marginLeft: number;     // cm (内侧/装订侧)
  marginRight: number;    // cm (外侧)
}

export interface TitlePageFormat {
  yearLabel: {
    fontFamily: string;   // 仿宋GB
    fontSize: number;     // 三号 = 16pt
    bold: boolean;
  };
  fieldLabel: {
    fontFamily: string;   // 仿宋GB
    fontSize: number;     // 三号 = 16pt
    bold: boolean;
  };
  fieldContent: {
    fontFamily: string;   // 仿宋
    fontSize: number;     // 小三 = 15pt
  };
  date: {
    fontFamily: string;   // 宋体
    fontSize: number;     // 小三 = 15pt
  };
}

export interface AbstractFormat {
  chineseTitle: {
    fontFamily: string;   // 黑体
    fontSize: number;     // 二号 = 22pt
    bold: boolean;
    spacingBefore: number; // 段前 (行)
    spacingAfter: number;  // 段后 (行)
  };
  chineseAbstract: {
    fontFamily: string;   // 楷体
    fontSize: number;     // 五号 = 10.5pt
  };
  chineseKeywords: {
    labelFont: string;    // 黑体
    labelSize: number;    // 五号 = 10.5pt
    contentFont: string;  // 楷体
    contentSize: number;  // 五号 = 10.5pt
  };
  englishTitle: {
    fontFamily: string;   // Times New Roman
    fontSize: number;     // 四号 = 14pt
    bold: boolean;
    spacingBefore: number; // 段前 (行)
    spacingAfter: number;  // 段后 (行)
  };
  englishAbstract: {
    fontFamily: string;   // Times New Roman
    fontSize: number;     // 五号 = 10.5pt
  };
  englishKeywords: {
    labelFont: string;
    labelSize: number;
    contentFont: string;
    contentSize: number;
  };
}

export interface BodyFormat {
  fontFamily: string;     // 宋体
  fontSize: number;       // 五号 = 10.5pt
  lineSpacing: number;    // 1.5倍行距
  chineseFont: string;    // 宋体
  englishFont: string;    // Times New Roman
}

export interface HeadingFormat {
  h1: {
    fontFamily: string;   // 黑体
    fontSize: number;     // 五号 = 10.5pt
    bold: boolean;
    spacingBefore: number; // 段前 (行)
    spacingAfter: number;  // 段后
  };
  h2: {
    fontFamily: string;   // 楷体
    fontSize: number;     // 五号 = 10.5pt
    bold: boolean;
    spacingBefore: number;
    spacingAfter: number;
  };
  h3: {
    fontFamily: string;
    fontSize: number;
    bold: boolean;
  };
}

export interface ReferencesFormat {
  titleFont: string;      // 黑体
  titleSize: number;      // 五号 = 10.5pt
  titleSpacingBefore: number; // 段前 (行)
  titleSpacingAfter: number;  // 段后 (行)
  contentFont: string;    // 宋体
  contentSize: number;    // 五号 = 10.5pt
  lineSpacing: number;
}

export interface AcknowledgmentsFormat {
  titleFont: string;      // 黑体
  titleSize: number;      // 五号 = 10.5pt
  titleSpacingBefore: number;
  titleSpacingAfter: number;
  contentFont: string;    // 宋体
  contentSize: number;    // 五号 = 10.5pt
}

export interface PageNumberFormat {
  position: 'bottom-right' | 'bottom-left' | 'bottom-center';
  fontSize: number;
}

// ============ 山西大学预设格式 ============

export const shanxiUniversityFormat: ThesisFormat = {
  name: '山西大学化学化工学院毕业论文格式',
  description: '严格按照山西大学化学化工学院本科毕业论文模板',
  
  page: {
    width: 21,
    height: 29.7,
    marginTop: 2.5,
    marginBottom: 2.5,
    marginLeft: 2.5,      // 内侧（装订侧）
    marginRight: 2.0,     // 外侧
  },
  
  titlePage: {
    yearLabel: {
      fontFamily: '仿宋_GB2312',
      fontSize: 16,        // 三号
      bold: true,
    },
    fieldLabel: {
      fontFamily: '仿宋_GB2312',
      fontSize: 16,        // 三号
      bold: true,
    },
    fieldContent: {
      fontFamily: '仿宋',
      fontSize: 15,        // 小三
    },
    date: {
      fontFamily: '宋体',
      fontSize: 15,        // 小三
    },
  },
  
  abstract: {
    chineseTitle: {
      fontFamily: '黑体',
      fontSize: 22,        // 二号
      bold: true,
      spacingBefore: 1,
      spacingAfter: 1,
    },
    chineseAbstract: {
      fontFamily: '楷体',
      fontSize: 10.5,      // 五号
    },
    chineseKeywords: {
      labelFont: '黑体',
      labelSize: 10.5,     // 五号
      contentFont: '楷体',
      contentSize: 10.5,   // 五号
    },
    englishTitle: {
      fontFamily: 'Times New Roman',
      fontSize: 14,        // 四号
      bold: true,
      spacingBefore: 2,    // 段前空两行
      spacingAfter: 1,     // 段后空一行
    },
    englishAbstract: {
      fontFamily: 'Times New Roman',
      fontSize: 10.5,      // 五号
    },
    englishKeywords: {
      labelFont: 'Times New Roman',
      labelSize: 10.5,
      contentFont: 'Times New Roman',
      contentSize: 10.5,
    },
  },
  
  body: {
    fontFamily: '宋体',
    fontSize: 10.5,        // 五号
    lineSpacing: 1.5,
    chineseFont: '宋体',
    englishFont: 'Times New Roman',
  },
  
  headings: {
    h1: {
      fontFamily: '黑体',
      fontSize: 10.5,      // 五号
      bold: true,
      spacingBefore: 1,    // 段前空一行
      spacingAfter: 0,
    },
    h2: {
      fontFamily: '楷体',
      fontSize: 10.5,      // 五号
      bold: true,
      spacingBefore: 0,
      spacingAfter: 0,
    },
    h3: {
      fontFamily: '楷体',
      fontSize: 10.5,
      bold: true,
    },
  },
  
  references: {
    titleFont: '黑体',
    titleSize: 10.5,       // 五号
    titleSpacingBefore: 2, // 段前空两行
    titleSpacingAfter: 1,  // 段后空0.5-1行
    contentFont: '宋体',
    contentSize: 10.5,     // 五号
    lineSpacing: 1.5,
  },
  
  acknowledgments: {
    titleFont: '黑体',
    titleSize: 10.5,
    titleSpacingBefore: 2,
    titleSpacingAfter: 1,
    contentFont: '宋体',
    contentSize: 10.5,
  },
  
  pageNumber: {
    position: 'bottom-center',
    fontSize: 10.5,
  },
};

// ============ 自定义格式默认值 ============

export const defaultCustomFormat: ThesisFormat = {
  name: '自定义格式',
  description: '根据您的要求自定义各项格式参数',
  
  page: {
    width: 21,
    height: 29.7,
    marginTop: 2.54,
    marginBottom: 2.54,
    marginLeft: 3.17,
    marginRight: 3.17,
  },
  
  titlePage: {
    yearLabel: {
      fontFamily: '仿宋',
      fontSize: 16,
      bold: true,
    },
    fieldLabel: {
      fontFamily: '仿宋',
      fontSize: 16,
      bold: true,
    },
    fieldContent: {
      fontFamily: '仿宋',
      fontSize: 15,
    },
    date: {
      fontFamily: '宋体',
      fontSize: 15,
    },
  },
  
  abstract: {
    chineseTitle: {
      fontFamily: '黑体',
      fontSize: 22,
      bold: true,
      spacingBefore: 1,
      spacingAfter: 1,
    },
    chineseAbstract: {
      fontFamily: '宋体',
      fontSize: 12,
    },
    chineseKeywords: {
      labelFont: '黑体',
      labelSize: 12,
      contentFont: '宋体',
      contentSize: 12,
    },
    englishTitle: {
      fontFamily: 'Times New Roman',
      fontSize: 16,
      bold: true,
      spacingBefore: 2,
      spacingAfter: 1,
    },
    englishAbstract: {
      fontFamily: 'Times New Roman',
      fontSize: 12,
    },
    englishKeywords: {
      labelFont: 'Times New Roman',
      labelSize: 12,
      contentFont: 'Times New Roman',
      contentSize: 12,
    },
  },
  
  body: {
    fontFamily: '宋体',
    fontSize: 12,
    lineSpacing: 1.5,
    chineseFont: '宋体',
    englishFont: 'Times New Roman',
  },
  
  headings: {
    h1: {
      fontFamily: '黑体',
      fontSize: 14,
      bold: true,
      spacingBefore: 1,
      spacingAfter: 0,
    },
    h2: {
      fontFamily: '黑体',
      fontSize: 12,
      bold: true,
      spacingBefore: 0,
      spacingAfter: 0,
    },
    h3: {
      fontFamily: '黑体',
      fontSize: 12,
      bold: true,
    },
  },
  
  references: {
    titleFont: '黑体',
    titleSize: 12,
    titleSpacingBefore: 2,
    titleSpacingAfter: 1,
    contentFont: '宋体',
    contentSize: 10.5,
    lineSpacing: 1.5,
  },
  
  acknowledgments: {
    titleFont: '黑体',
    titleSize: 12,
    titleSpacingBefore: 2,
    titleSpacingAfter: 1,
    contentFont: '宋体',
    contentSize: 12,
  },
  
  pageNumber: {
    position: 'bottom-center',
    fontSize: 10.5,
  },
};

// ============ 工具函数 ============

function cmToTwip(cm: number): number {
  return Math.round(cm * 567);
}

function ptToHalfPoint(pt: number): number {
  return Math.round(pt * 2);
}

// ============ 文档结构解析 ============

export interface ParsedThesis {
  title: string;
  englishTitle: string;
  studentName: string;
  supervisorName: string;
  college: string;
  major: string;
  studentId: string;
  abstractChinese: string;
  keywordsChinese: string[];
  abstractEnglish: string;
  keywordsEnglish: string[];
  sections: ThesisSection[];
  references: string[];
  acknowledgments: string;
}

export interface ThesisSection {
  type: 'heading1' | 'heading2' | 'heading3' | 'body' | 'figure' | 'table';
  content: string;
}

export function parseThesisStructure(text: string): ParsedThesis {
  const lines = text.split('\n').map(l => l.trim()).filter(l => l.length > 0);
  
  const thesis: ParsedThesis = {
    title: '',
    englishTitle: '',
    studentName: '',
    supervisorName: '',
    college: '',
    major: '',
    studentId: '',
    abstractChinese: '',
    keywordsChinese: [],
    abstractEnglish: '',
    keywordsEnglish: [],
    sections: [],
    references: [],
    acknowledgments: '',
  };
  
  let currentSection: 'title' | 'info' | 'abstract-cn' | 'abstract-en' | 'body' | 'references' | 'acknowledgments' = 'title';
  
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    
    // 检测摘要
    if (line.match(/^摘\s*要/) || line.match(/^内容提要/)) {
      currentSection = 'abstract-cn';
      continue;
    }
    
    // 检测关键词
    if (line.match(/^关键词[:：]/)) {
      const kw = line.replace(/^关键词[:：]\s*/, '');
      thesis.keywordsChinese = kw.split(/[;；,，]/).map(k => k.trim()).filter(k => k);
      continue;
    }
    
    // 检测英文摘要
    if (line.match(/^Abstract[:：]/i) || line.match(/^英文摘要/)) {
      currentSection = 'abstract-en';
      thesis.abstractEnglish = line.replace(/^Abstract[:：]?\s*/i, '').replace(/^英文摘要\s*/, '');
      continue;
    }
    
    // 检测英文关键词
    if (line.match(/^Keywords[:：]/i)) {
      const kw = line.replace(/^Keywords[:：]\s*/i, '');
      thesis.keywordsEnglish = kw.split(/[;；,，]/).map(k => k.trim()).filter(k => k);
      continue;
    }
    
    // 检测参考文献
    if (line.match(/^参考文献/)) {
      currentSection = 'references';
      continue;
    }
    
    // 检测致谢
    if (line.match(/^致\s*谢/) || line.match(/^致谢/)) {
      currentSection = 'acknowledgments';
      continue;
    }
    
    // 检测一级标题
    if (line.match(/^[0-9]+[\.\s]+[^\s]{2,}/) || line.match(/^[一二三四五六七八九十]+[\.\s、]+[^\s]{2,}/)) {
      thesis.sections.push({ type: 'heading1', content: line });
      currentSection = 'body';
      continue;
    }
    
    // 检测二级标题
    if (line.match(/^[0-9]+\.[0-9]+\s+[^\s]{2,}/)) {
      thesis.sections.push({ type: 'heading2', content: line });
      continue;
    }
    
    // 检测三级标题
    if (line.match(/^[0-9]+\.[0-9]+\.[0-9]+\s+[^\s]{2,}/)) {
      thesis.sections.push({ type: 'heading3', content: line });
      continue;
    }
    
    // 检测参考文献条目
    if (line.match(/^\[[0-9]+\]/) || (currentSection === 'references' && line.length > 20)) {
      thesis.references.push(line);
      continue;
    }
    
    // 根据当前区域处理内容
    switch (currentSection) {
      case 'title':
        if (!thesis.title && line.length < 50) {
          thesis.title = line;
        } else if (line.match(/^题\s*目/)) {
          thesis.title = line.replace(/^题\s*目\s*/, '');
        } else if (line.match(/^学\s*院/)) {
          thesis.college = line.replace(/^学\s*院\s*/, '');
        } else if (line.match(/^专\s*业/)) {
          thesis.major = line.replace(/^专\s*业\s*/, '');
        } else if (line.match(/^姓\s*名/)) {
          thesis.studentName = line.replace(/^姓\s*名\s*/, '');
        } else if (line.match(/^指导教师/)) {
          thesis.supervisorName = line.replace(/^指导教师\s*/, '');
        } else if (line.match(/^学\s*号/)) {
          thesis.studentId = line.replace(/^学\s*号\s*/, '');
        }
        break;
        
      case 'abstract-cn':
        thesis.abstractChinese += (thesis.abstractChinese ? '\n' : '') + line;
        break;
        
      case 'abstract-en':
        if (!line.match(/^Keywords/i)) {
          thesis.abstractEnglish += ' ' + line;
        }
        break;
        
      case 'body':
        thesis.sections.push({ type: 'body', content: line });
        break;
        
      case 'acknowledgments':
        thesis.acknowledgments += (thesis.acknowledgments ? '\n' : '') + line;
        break;
    }
  }
  
  return thesis;
}

// ============ Word 文档生成 ============

export function generateThesisDocument(
  thesis: ParsedThesis,
  format: ThesisFormat
): Document {
  const children: Paragraph[] = [];
  
  // ===== 封面 =====
  children.push(...generateTitlePage(thesis, format));
  
  // ===== 换页 =====
  children.push(new Paragraph({ children: [new PageBreak()] }));
  
  // ===== 中文摘要 =====
  children.push(...generateChineseAbstract(thesis, format));
  
  // ===== 英文摘要 =====
  children.push(...generateEnglishAbstract(thesis, format));
  
  // ===== 换页 =====
  children.push(new Paragraph({ children: [new PageBreak()] }));
  
  // ===== 正文 =====
  children.push(...generateBody(thesis, format));
  
  // ===== 参考文献 =====
  children.push(...generateReferences(thesis, format));
  
  // ===== 致谢 =====
  children.push(...generateAcknowledgments(thesis, format));
  
  // 创建文档
  const doc = new Document({
    sections: [{
      properties: {
        page: {
          size: {
            width: cmToTwip(format.page.width),
            height: cmToTwip(format.page.height),
          },
          margin: {
            top: cmToTwip(format.page.marginTop),
            bottom: cmToTwip(format.page.marginBottom),
            left: cmToTwip(format.page.marginLeft),
            right: cmToTwip(format.page.marginRight),
          },
        },
      },
      children,
    }],
  });
  
  return doc;
}

function generateTitlePage(thesis: ParsedThesis, format: ThesisFormat): Paragraph[] {
  const paras: Paragraph[] = [];
  const lineSpacing = 360; // 1.5倍行距
  
  // 年届标题
  paras.push(new Paragraph({
    children: [
      new TextRun({
        text: '2024届本科生毕业论文（设计）',
        font: format.titlePage.yearLabel.fontFamily,
        size: ptToHalfPoint(format.titlePage.yearLabel.fontSize),
        bold: format.titlePage.yearLabel.bold,
      }),
    ],
    alignment: AlignmentType.CENTER,
    spacing: { after: 600 },
  }));
  
  // 各字段
  const fields = [
    { label: '题　　目', content: thesis.title || '____________________' },
    { label: '学　　院', content: thesis.college || '____________________' },
    { label: '专　　业', content: thesis.major || '____________________' },
    { label: '姓　　名', content: thesis.studentName || '____________________' },
    { label: '学　　号', content: thesis.studentId || '____________________' },
    { label: '指导教师', content: thesis.supervisorName || '____________________' },
  ];
  
  for (const field of fields) {
    paras.push(new Paragraph({
      children: [
        new TextRun({
          text: field.label + '　',
          font: format.titlePage.fieldLabel.fontFamily,
          size: ptToHalfPoint(format.titlePage.fieldLabel.fontSize),
          bold: format.titlePage.fieldLabel.bold,
        }),
        new TextRun({
          text: field.content,
          font: format.titlePage.fieldContent.fontFamily,
          size: ptToHalfPoint(format.titlePage.fieldContent.fontSize),
        }),
      ],
      spacing: { line: lineSpacing, after: 100 },
    }));
  }
  
  // 日期
  paras.push(new Paragraph({
    children: [
      new TextRun({
        text: '二○二四年五月',
        font: format.titlePage.date.fontFamily,
        size: ptToHalfPoint(format.titlePage.date.fontSize),
      }),
    ],
    alignment: AlignmentType.CENTER,
    spacing: { before: 600 },
  }));
  
  return paras;
}

function generateChineseAbstract(thesis: ParsedThesis, format: ThesisFormat): Paragraph[] {
  const paras: Paragraph[] = [];
  
  // 标题：论文题目
  paras.push(new Paragraph({
    children: [
      new TextRun({
        text: thesis.title || '论文题目',
        font: format.abstract.chineseTitle.fontFamily,
        size: ptToHalfPoint(format.abstract.chineseTitle.fontSize),
        bold: format.abstract.chineseTitle.bold,
      }),
    ],
    alignment: AlignmentType.CENTER,
    spacing: {
      before: format.abstract.chineseTitle.spacingBefore * 240,
      after: format.abstract.chineseTitle.spacingAfter * 240,
    },
  }));
  
  // 学生和指导教师
  paras.push(new Paragraph({
    children: [
      new TextRun({
        text: `学生：${thesis.studentName || 'XXX'}  指导教师：${thesis.supervisorName || 'XXX'}`,
        font: '楷体',
        size: ptToHalfPoint(16),
      }),
    ],
    alignment: AlignmentType.CENTER,
    spacing: { after: 240 },
  }));
  
  // 摘要内容
  paras.push(new Paragraph({
    children: [
      new TextRun({
        text: '摘　要：',
        font: format.abstract.chineseKeywords.labelFont,
        size: ptToHalfPoint(format.abstract.chineseKeywords.labelSize),
        bold: true,
      }),
      new TextRun({
        text: thesis.abstractChinese || '在此输入中文摘要内容',
        font: format.abstract.chineseAbstract.fontFamily,
        size: ptToHalfPoint(format.abstract.chineseAbstract.fontSize),
      }),
    ],
    spacing: { line: 300 },
  }));
  
  // 关键词
  paras.push(new Paragraph({
    children: [
      new TextRun({
        text: '关键词：',
        font: format.abstract.chineseKeywords.labelFont,
        size: ptToHalfPoint(format.abstract.chineseKeywords.labelSize),
        bold: true,
      }),
      new TextRun({
        text: thesis.keywordsChinese.length > 0 ? thesis.keywordsChinese.join('；') : '关键词1；关键词2',
        font: format.abstract.chineseKeywords.contentFont,
        size: ptToHalfPoint(format.abstract.chineseKeywords.contentSize),
      }),
    ],
    spacing: { line: 300 },
  }));
  
  return paras;
}

function generateEnglishAbstract(thesis: ParsedThesis, format: ThesisFormat): Paragraph[] {
  const paras: Paragraph[] = [];
  
  // 英文标题
  paras.push(new Paragraph({
    children: [
      new TextRun({
        text: thesis.englishTitle || 'Dissertation Title',
        font: format.abstract.englishTitle.fontFamily,
        size: ptToHalfPoint(format.abstract.englishTitle.fontSize),
        bold: format.abstract.englishTitle.bold,
      }),
    ],
    alignment: AlignmentType.CENTER,
    spacing: {
      before: format.abstract.englishTitle.spacingBefore * 240,
      after: format.abstract.englishTitle.spacingAfter * 240,
    },
  }));
  
  // Abstract
  paras.push(new Paragraph({
    children: [
      new TextRun({
        text: 'Abstract: ',
        font: format.abstract.englishKeywords.labelFont,
        size: ptToHalfPoint(format.abstract.englishKeywords.labelSize),
        bold: true,
      }),
      new TextRun({
        text: thesis.abstractEnglish || 'Enter English abstract here',
        font: format.abstract.englishAbstract.fontFamily,
        size: ptToHalfPoint(format.abstract.englishAbstract.fontSize),
      }),
    ],
    spacing: { line: 300 },
  }));
  
  // Keywords
  paras.push(new Paragraph({
    children: [
      new TextRun({
        text: 'Keywords: ',
        font: format.abstract.englishKeywords.labelFont,
        size: ptToHalfPoint(format.abstract.englishKeywords.labelSize),
        bold: true,
      }),
      new TextRun({
        text: thesis.keywordsEnglish.length > 0 ? thesis.keywordsEnglish.join('; ') : 'Keyword 1; Keyword 2',
        font: format.abstract.englishKeywords.contentFont,
        size: ptToHalfPoint(format.abstract.englishKeywords.contentSize),
      }),
    ],
    spacing: { line: 300 },
  }));
  
  return paras;
}

function generateBody(thesis: ParsedThesis, format: ThesisFormat): Paragraph[] {
  const paras: Paragraph[] = [];
  
  for (const section of thesis.sections) {
    let paragraph: Paragraph;
    
    switch (section.type) {
      case 'heading1':
        paragraph = new Paragraph({
          children: [
            new TextRun({
              text: section.content,
              font: format.headings.h1.fontFamily,
              size: ptToHalfPoint(format.headings.h1.fontSize),
              bold: format.headings.h1.bold,
            }),
          ],
          spacing: {
            before: format.headings.h1.spacingBefore * 240,
            after: format.headings.h1.spacingAfter * 240,
            line: ptToHalfPoint(format.body.lineSpacing * 12),
          },
        });
        break;
        
      case 'heading2':
        paragraph = new Paragraph({
          children: [
            new TextRun({
              text: section.content,
              font: format.headings.h2.fontFamily,
              size: ptToHalfPoint(format.headings.h2.fontSize),
              bold: format.headings.h2.bold,
            }),
          ],
          spacing: {
            before: format.headings.h2.spacingBefore * 240,
            after: format.headings.h2.spacingAfter * 240,
            line: ptToHalfPoint(format.body.lineSpacing * 12),
          },
        });
        break;
        
      case 'heading3':
        paragraph = new Paragraph({
          children: [
            new TextRun({
              text: section.content,
              font: format.headings.h3.fontFamily,
              size: ptToHalfPoint(format.headings.h3.fontSize),
              bold: format.headings.h3.bold,
            }),
          ],
          spacing: { line: ptToHalfPoint(format.body.lineSpacing * 12) },
        });
        break;
        
      case 'body':
      default:
        paragraph = new Paragraph({
          children: [
            new TextRun({
              text: section.content,
              font: format.body.fontFamily,
              size: ptToHalfPoint(format.body.fontSize),
            }),
          ],
          spacing: { line: ptToHalfPoint(format.body.lineSpacing * 12) },
          indent: { firstLine: 480 }, // 两个字符缩进
        });
        break;
    }
    
    paras.push(paragraph);
  }
  
  // 如果没有内容，添加示例
  if (thesis.sections.length === 0) {
    const sampleSections = [
      { type: 'heading1' as const, content: '1. 引言' },
      { type: 'body' as const, content: '在此输入引言内容...' },
      { type: 'heading1' as const, content: '2. 实验部分' },
      { type: 'heading2' as const, content: '2.1 试剂与仪器' },
      { type: 'body' as const, content: '在此输入实验试剂和仪器信息...' },
      { type: 'heading1' as const, content: '3. 结果与讨论' },
      { type: 'body' as const, content: '在此输入实验结果和讨论内容...' },
      { type: 'heading1' as const, content: '4. 结论' },
      { type: 'body' as const, content: '在此输入结论内容...' },
    ];
    
    for (const section of sampleSections) {
      paras.push(...generateBody({ ...thesis, sections: [section] }, format));
    }
  }
  
  return paras;
}

function generateReferences(thesis: ParsedThesis, format: ThesisFormat): Paragraph[] {
  const paras: Paragraph[] = [];
  
  // 标题
  paras.push(new Paragraph({
    children: [
      new TextRun({
        text: '参考文献',
        font: format.references.titleFont,
        size: ptToHalfPoint(format.references.titleSize),
        bold: true,
      }),
    ],
    spacing: {
      before: format.references.titleSpacingBefore * 240,
      after: format.references.titleSpacingAfter * 240,
    },
  }));
  
  // 参考文献条目
  if (thesis.references.length > 0) {
    for (const ref of thesis.references) {
      paras.push(new Paragraph({
        children: [
          new TextRun({
            text: ref,
            font: format.references.contentFont,
            size: ptToHalfPoint(format.references.contentSize),
          }),
        ],
        spacing: { line: ptToHalfPoint(format.references.lineSpacing * 12) },
      }));
    }
  } else {
    // 示例
    paras.push(new Paragraph({
      children: [
        new TextRun({
          text: '[1] 作者. 题目[J]. 期刊名, 年份, 卷(期): 页码.',
          font: format.references.contentFont,
          size: ptToHalfPoint(format.references.contentSize),
        }),
      ],
      spacing: { line: ptToHalfPoint(format.references.lineSpacing * 12) },
    }));
  }
  
  return paras;
}

function generateAcknowledgments(thesis: ParsedThesis, format: ThesisFormat): Paragraph[] {
  const paras: Paragraph[] = [];
  
  // 标题
  paras.push(new Paragraph({
    children: [
      new TextRun({
        text: '致　谢',
        font: format.acknowledgments.titleFont,
        size: ptToHalfPoint(format.acknowledgments.titleSize),
        bold: true,
      }),
    ],
    spacing: {
      before: format.acknowledgments.titleSpacingBefore * 240,
      after: format.acknowledgments.titleSpacingAfter * 240,
    },
  }));
  
  // 内容
  paras.push(new Paragraph({
    children: [
      new TextRun({
        text: thesis.acknowledgments || '在此输入致谢内容...',
        font: format.acknowledgments.contentFont,
        size: ptToHalfPoint(format.acknowledgments.contentSize),
      }),
    ],
    spacing: { line: 300 },
    indent: { firstLine: 480 },
  }));
  
  return paras;
}

// ============ 导出功能 ============

export async function exportThesisToBlob(
  thesis: ParsedThesis,
  format: ThesisFormat
): Promise<Blob> {
  const doc = generateThesisDocument(thesis, format);
  return await Packer.toBlob(doc);
}

export async function downloadThesis(
  thesis: ParsedThesis,
  format: ThesisFormat,
  filename?: string
): Promise<void> {
  const blob = await exportThesisToBlob(thesis, format);
  const name = filename || `${thesis.title || '毕业论文'}_格式化.docx`;
  saveAs(blob, name);
}
