/**
 * 化学化工学院本科毕业论文模板要求
 * 基于《化学化工学院本科毕业论文模板_1_.docx》
 */

export interface ChemistryTemplateRequirements {
  pageSetup: {
    paperSize: 'A4';
    margins: {
      top: 2.5;      // cm
      bottom: 2.5;   // cm
      inner: 2.5;    // cm (装订侧)
      outer: 2.0;    // cm
    };
  };

  cover: {
    // 封面格式要求
    labelFont: '仿宋_GB2312';  // 横线前字体
    labelSize: 16;             // 三号字体 (16pt)
    labelBold: true;           // 加粗
    
    contentFont: '仿宋_GB2312'; // 内容字体
    contentSize: 15;           // 小三号字体 (15pt)
    contentBold: false;        // 不加粗
    
    // 下划线要求
    underlineLengthConsistent: true; // 下划线长度一致
    contentCentered: true;           // 内容居中
    
    // 必填字段
    requiredFields: [
      '题目', '学院', '专业', '姓名', '学号', 
      '学习年限', '指导教师', '申请学位'
    ];
  };

  abstract: {
    // 中文摘要
    cnTitle: '摘 要';
    cnTitleFont: '黑体';
    cnTitleSize: 15;           // 五号 (15pt)
    cnTitleBold: true;
    
    cnBodyFont: '楷体';
    cnBodySize: 15;            // 五号 (15pt)
    cnBodyBold: false;
    
    cnKeywordsLabel: '关键词';
    cnKeywordsSeparator: '；'; // 中文分号
    
    // 英文摘要
    enTitle: 'Abstract';
    enTitleFont: 'Times New Roman';
    enTitleSize: 15;           // 五号 (15pt)
    enTitleBold: true;
    
    enBodyFont: 'Times New Roman';
    enBodySize: 15;            // 五号 (15pt)
    enBodyBold: false;
    
    enKeywordsLabel: 'Keywords';
    enKeywordsSeparator: '; '; // 英文分号+空格
    enKeywordsCapitalization: 'first'; // 首字母大写
  };

  body: {
    // 正文格式
    bodyFont: '宋体';
    bodySize: 15;              // 五号 (15pt)
    bodyBold: false;
    
    // 字母数字
    alphanumericFont: 'Times New Roman';
    alphanumericSize: 15;      // 五号 (15pt)
    
    // 行距
    lineSpacing: 1.5;          // 1.5倍行距
    
    // 标题格式
    h1: {
      font: '黑体';
      size: 15;                // 五号 (15pt)
      bold: true;
      spacingBefore: 1;        // 段前空一行
      spacingAfter: 0;         // 段后不空
    };
    
    h2: {
      font: '楷体';
      size: 15;                // 五号 (15pt)
      bold: true;
      spacingBefore: 0;
      spacingAfter: 0;
    };
  };

  figures: {
    // 图注格式
    captionFont: '楷体';
    captionSize: 15;           // 五号 (15pt)
    captionBold: false;
    captionAlign: 'center';    // 居中
    captionPosition: 'below';  // 图名在图片下方
    
    // 多图格式
    multiFigureFormat: '(A) 标题；(B) 标题；(C) 标题';
  };

  tables: {
    // 表格格式
    captionFont: '宋体';
    captionSize: 15;           // 五号 (15pt)
    captionBold: false;
    captionAlign: 'center';    // 居中
    captionPosition: 'above';  // 表名在表格上方
  };

  references: {
    // 参考文献格式
    title: '参考文献';
    titleFont: '黑体';
    titleSize: 15;             // 五号 (15pt)
    titleBold: true;
    titleSpacingBefore: 2;     // 段前空两行
    titleSpacingAfter: 0.5;    // 段后空0.5-1行
    
    bodyFont: '宋体';
    bodySize: 15;              // 五号 (15pt)
    
    // 引用格式
    format: 'author. title[J]. journal. year, volume(issue): pages.';
    
    // 示例格式
    example: 'Bottrill M, Green M. Some aspects of quantum dot toxicity[J]. Chemical Communications, 2011, 47(25): 7039–7050.';
  };

  acknowledgments: {
    // 致谢格式
    title: '致谢';
    titleFont: '黑体';
    titleSize: 15;             // 五号 (15pt)
    titleBold: true;
    titleSpacingBefore: 2;     // 段前空两行
    titleSpacingAfter: 1;      // 段后空一行
    
    bodyFont: '宋体';
    bodySize: 15;              // 五号 (15pt)
    bodyBold: false;
  };

  pageNumbers: {
    // 页码要求
    position: 'bottom';
    oddPages: 'right';         // 奇数页右下角
    evenPages: 'left';         // 偶数页左下角
    format: 'number';          // 纯数字
  };
}

/**
 * 根据化学化工学院模板创建默认要求
 */
export function createChemistryTemplateRequirements(): ChemistryTemplateRequirements {
  return {
    pageSetup: {
      paperSize: 'A4',
      margins: {
        top: 2.5,
        bottom: 2.5,
        inner: 2.5,
        outer: 2.0,
      },
    },
    
    cover: {
      labelFont: '仿宋_GB2312',
      labelSize: 16,
      labelBold: true,
      
      contentFont: '仿宋_GB2312',
      contentSize: 15,
      contentBold: false,
      
      underlineLengthConsistent: true,
      contentCentered: true,
      
      requiredFields: [
        '题目', '学院', '专业', '姓名', '学号', 
        '学习年限', '指导教师', '申请学位'
      ],
    },
    
    abstract: {
      cnTitle: '摘 要',
      cnTitleFont: '黑体',
      cnTitleSize: 15,
      cnTitleBold: true,
      
      cnBodyFont: '楷体',
      cnBodySize: 15,
      cnBodyBold: false,
      
      cnKeywordsLabel: '关键词',
      cnKeywordsSeparator: '；',
      
      enTitle: 'Abstract',
      enTitleFont: 'Times New Roman',
      enTitleSize: 15,
      enTitleBold: true,
      
      enBodyFont: 'Times New Roman',
      enBodySize: 15,
      enBodyBold: false,
      
      enKeywordsLabel: 'Keywords',
      enKeywordsSeparator: '; ',
      enKeywordsCapitalization: 'first',
    },
    
    body: {
      bodyFont: '宋体',
      bodySize: 15,
      bodyBold: false,
      
      alphanumericFont: 'Times New Roman',
      alphanumericSize: 15,
      
      lineSpacing: 1.5,
      
      h1: {
        font: '黑体',
        size: 15,
        bold: true,
        spacingBefore: 1,
        spacingAfter: 0,
      },
      
      h2: {
        font: '楷体',
        size: 15,
        bold: true,
        spacingBefore: 0,
        spacingAfter: 0,
      },
    },
    
    figures: {
      captionFont: '楷体',
      captionSize: 15,
      captionBold: false,
      captionAlign: 'center',
      captionPosition: 'below',
      
      multiFigureFormat: '(A) 标题；(B) 标题；(C) 标题',
    },
    
    tables: {
      captionFont: '宋体',
      captionSize: 15,
      captionBold: false,
      captionAlign: 'center',
      captionPosition: 'above',
    },
    
    references: {
      title: '参考文献',
      titleFont: '黑体',
      titleSize: 15,
      titleBold: true,
      titleSpacingBefore: 2,
      titleSpacingAfter: 0.5,
      
      bodyFont: '宋体',
      bodySize: 15,
      
      format: 'author. title[J]. journal. year, volume(issue): pages.',
      
      example: 'Bottrill M, Green M. Some aspects of quantum dot toxicity[J]. Chemical Communications, 2011, 47(25): 7039–7050.',
    },
    
    acknowledgments: {
      title: '致谢',
      titleFont: '黑体',
      titleSize: 15,
      titleBold: true,
      titleSpacingBefore: 2,
      titleSpacingAfter: 1,
      
      bodyFont: '宋体',
      bodySize: 15,
      bodyBold: false,
    },
    
    pageNumbers: {
      position: 'bottom',
      oddPages: 'right',
      evenPages: 'left',
      format: 'number',
    },
  };
}

/**
 * 评分权重分配
 */
export const chemistryScoringWeights = {
  pageSetup: 10,      // 页面设置 (10分)
  cover: 15,          // 封面格式 (15分)
  abstract: 10,       // 摘要格式 (10分)
  body: 25,           // 正文格式 (25分) - 增加权重
  figures: 10,        // 图表格式 (10分)
  tables: 5,          // 表格格式 (5分)
  references: 10,     // 参考文献 (10分)
  acknowledgments: 5, // 致谢 (5分)
  pageNumbers: 5,     // 页码 (5分)
  consistency: 5,     // 格式一致性 (5分)
  total: 100,         // 总分 (100分)
};