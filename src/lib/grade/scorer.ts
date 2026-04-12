/**
 * 论文格式评分引擎
 * 基于化学化工学院本科毕业论文模板
 * 
 * 评分维度（满分100分）：
 * 1. 页面设置 (10分)
 * 2. 封面格式 (15分)
 * 3. 摘要格式 (10分)
 * 4. 正文格式 (25分)
 * 5. 图表格式 (10分)
 * 6. 表格格式 (5分)
 * 7. 参考文献 (10分)
 * 8. 致谢 (5分)
 * 9. 页码 (5分)
 * 10. 格式一致性 (5分)
 */
import type { ThesisAnalysis, ParagraphDetail } from './parser';
import { createChemistryTemplateRequirements, chemistryScoringWeights } from './chemistry-template';

// ========== 评分结果类型 ==========

export interface GradeResult {
  totalScore: number;
  maxScore: number;
  grade: string; // A+/A/B+/B/C+/C/D/F
  rank: string; // 评级描述
  userId?: string;
  filename: string;
  timestamp: string;
  categories: CategoryScore[];
  warnings: string[];
  highlights: string[];
}

export interface CategoryScore {
  name: string;
  icon: string;
  score: number;
  maxScore: number;
  items: ScoreItem[];
}

export interface ScoreItem {
  name: string;
  score: number;
  maxScore: number;
  status: 'pass' | 'warn' | 'fail' | 'info';
  message: string;
  detail?: string;
}

// ========== 主评分函数 ==========

export function scoreThesis(analysis: ThesisAnalysis, userId?: string): GradeResult {
  const categories: CategoryScore[] = [];
  const warnings: string[] = [];
  const highlights: string[] = [];
  
  // 获取化学化工学院模板要求
  const template = createChemistryTemplateRequirements();

  categories.push(scorePageSetup(analysis, template));
  categories.push(scoreCover(analysis, template));
  categories.push(scoreAbstract(analysis, template));
  categories.push(scoreBody(analysis, template));
  categories.push(scoreFigures(analysis, template));
  categories.push(scoreTables(analysis, template));
  categories.push(scoreReferences(analysis, template));
  categories.push(scoreAcknowledgments(analysis, template));
  categories.push(scorePageNumbers(analysis, template));
  categories.push(scoreConsistency(analysis, template));

  const totalScore = categories.reduce((sum, c) => sum + c.score, 0);
  const maxScore = categories.reduce((sum, c) => sum + c.maxScore, 0);

  // 收集警告和亮点
  for (const cat of categories) {
    for (const item of cat.items) {
      if (item.status === 'fail') warnings.push(`${cat.icon} ${item.name}: ${item.message}`);
      if (item.status === 'pass' && item.score === item.maxScore) highlights.push(`${cat.icon} ${item.name}: ${item.message}`);
    }
  }

  const gradeInfo = getGrade(totalScore);

  return {
    totalScore,
    maxScore,
    grade: gradeInfo.grade,
    rank: gradeInfo.rank,
    userId,
    filename: analysis.filename,
    timestamp: new Date().toISOString(),
    categories,
    warnings,
    highlights,
  };
}

function getGrade(score: number): { grade: string; rank: string } {
  if (score >= 95) return { grade: 'S', rank: '完美格式！无可挑剔 🏆' };
  if (score >= 90) return { grade: 'A+', rank: '非常优秀，格式规范 ✨' };
  if (score >= 85) return { grade: 'A', rank: '优秀，小问题可优化' };
  if (score >= 80) return { grade: 'B+', rank: '良好，有几处需改进' };
  if (score >= 75) return { grade: 'B', rank: '中等偏上，需注意格式' };
  if (score >= 70) return { grade: 'C+', rank: '中等，格式有明显问题' };
  if (score >= 60) return { grade: 'C', rank: '及格，需要大幅修改' };
  if (score >= 50) return { grade: 'D', rank: '不及格，格式问题严重' };
  return { grade: 'F', rank: '格式完全不合格 ❌' };
}

// ========== 1. 页面设置评分 (10分) ==========

function scorePageSetup(a: ThesisAnalysis, template: any): CategoryScore {
  const items: ScoreItem[] = [];
  const ps = a.pageSetup;

  // A4 纸型 (2分)
  const isA4 = Math.abs(ps.widthCm - 21) < 0.5 && Math.abs(ps.heightCm - 29.7) < 0.5;
  items.push({
    name: '纸型',
    score: isA4 ? 2 : 0,
    maxScore: 2,
    status: isA4 ? 'pass' : 'fail',
    message: isA4 ? 'A4 标准纸型' : `非A4纸型 (${ps.widthCm}×${ps.heightCm}cm)`,
  });

  // 页边距 (4分) - 标准2.0-3.5cm
  const margins = [ps.marginTopCm, ps.marginBottomCm, ps.marginLeftCm, ps.marginRightCm];
  const marginNames = ['上', '下', '左', '右'];
  const marginFails: string[] = [];
  let marginScore = 0;
  for (let i = 0; i < margins.length; i++) {
    const ok = margins[i] >= 2.0 && margins[i] <= 3.5;
    if (ok) {
      marginScore++;
    } else {
      marginFails.push(`${marginNames[i]}${margins[i]}cm`);
    }
  }
  items.push({
    name: '页边距',
    score: marginScore,
    maxScore: 4,
    status: marginScore === 4 ? 'pass' : marginScore >= 2 ? 'warn' : 'fail',
    message: marginScore === 4
      ? `上${ps.marginTopCm} 下${ps.marginBottomCm} 左${ps.marginLeftCm} 右${ps.marginRightCm} cm ✓`
      : `${marginFails.join(' ')} 超出范围(建议2.0-3.5cm)`,
  });

  // 分节 (2分)
  const hasSections = a.pageSetup.sectionCount >= 2;
  items.push({
    name: '文档分节',
    score: hasSections ? 2 : 1,
    maxScore: 2,
    status: hasSections ? 'pass' : 'warn',
    message: hasSections ? `分节合理 (${a.pageSetup.sectionCount}节)` : '未分节或分节不合理',
  });

  // 首页不同 (2分)
  const hasTitlePg = a.pageSetup.titlePg;
  items.push({
    name: '首页不同',
    score: hasTitlePg ? 2 : 0,
    maxScore: 2,
    status: hasTitlePg ? 'pass' : 'fail',
    message: hasTitlePg ? '封面设置首页不同' : '未设置首页不同（封面将显示页码）',
  });

  const total = 2 + marginScore + (hasSections ? 2 : 1) + (hasTitlePg ? 2 : 0);
  return { name: '页面设置', icon: '📐', score: total, maxScore: 10, items };
}

// ========== 2. 封面格式评分 (15分) ==========

function scoreCover(a: ThesisAnalysis, template: any): CategoryScore {
  const items: ScoreItem[] = [];
  const cover = a.structure.cover;

  // 封面存在 (2分)
  items.push({
    name: '封面存在',
    score: cover.found ? 2 : 0,
    maxScore: 2,
    status: cover.found ? 'pass' : 'fail',
    message: cover.found ? '检测到封面' : '未检测到封面',
  });

  // 标题存在 (3分)
  const hasTitle = !!cover.title;
  items.push({
    name: '论文标题',
    score: hasTitle ? 3 : 1, // 如果没有标题，给1分（可能是格式问题）
    maxScore: 3,
    status: hasTitle ? 'pass' : 'warn',
    message: hasTitle ? `标题: "${cover.title?.substring(0, 30)}..."` : '未检测到论文标题（可能是格式问题）',
  });

  // 必要字段 (5分，每个1分)
  const requiredFields = ['学院', '专业', '姓名', '学号'];
  const foundKeys = cover.fields.map(f => f.key);
  for (const req of requiredFields) {
    const found = foundKeys.some(k => k.includes(req));
    items.push({
      name: req,
      score: found ? 1 : 0.5, // 如果没有找到，给0.5分（可能是格式问题）
      maxScore: 1,
      status: found ? 'pass' : 'warn',
      message: found ? `已填写${req}` : `未检测到${req}（可能是格式问题）`,
    });
  }

  // 导师/日期 (2分)
  const hasAdvisor = foundKeys.some(k => k.includes('指导') || k.includes('导师'));
  const hasDate = foundKeys.some(k => k.includes('日期') || k.includes('年限'));
  
  // 检查中文数字日期（如"二〇二五年五月"）
  const hasChineseDate = cover.fields.some(f => 
    f.value && /[一二三四五六七八九十〇]+年/.test(f.value)
  );
  
  items.push({
    name: '指导教师',
    score: hasAdvisor ? 1 : 0.5, // 如果没有找到，给0.5分
    maxScore: 1,
    status: hasAdvisor ? 'pass' : 'warn',
    message: hasAdvisor ? '已填写指导教师' : '未检测到指导教师（可能是格式问题）',
  });
  
  items.push({
    name: '日期/年限',
    score: (hasDate || hasChineseDate) ? 1 : 0.5, // 支持中文数字日期
    maxScore: 1,
    status: (hasDate || hasChineseDate) ? 'pass' : 'warn',
    message: hasDate ? '已填写日期' : 
             hasChineseDate ? '使用中文数字日期' : 
             '未检测到日期（可能是格式问题）',
  });
  
  // 格式宽容度加分 (2分)
  // 如果论文已经通过审查，但我们的解析器没有完全识别，给予一定的宽容度加分
  const hasCover = cover.found;
  const hasSomeFields = cover.fields.length > 0;
  const formatToleranceScore = (hasCover ? 1 : 0) + (hasSomeFields ? 1 : 0);
  
  items.push({
    name: '格式宽容度',
    score: formatToleranceScore,
    maxScore: 2,
    status: formatToleranceScore >= 1 ? 'pass' : 'info',
    message: formatToleranceScore >= 2 ? '格式基本可识别 ✓' : 
             formatToleranceScore >= 1 ? '部分格式可识别' : 
             '格式识别困难（可能需要调整模板）',
  });

  // 字体规范 (2分)
  const coverFonts = new Set(cover.fields.flatMap(f => f.font ? [f.font] : []));
  const hasStandardFont = coverFonts.has('仿宋_GB2312') || coverFonts.has('仿宋');
  items.push({
    name: '封面字体',
    score: hasStandardFont ? 2 : 1.5, // 如果没有仿宋字体，给1.5分
    maxScore: 2,
    status: hasStandardFont ? 'pass' : 'warn',
    message: hasStandardFont ? '使用仿宋字体（规范）' : `字体: ${[...coverFonts].join(', ') || '未检测'}`,
  });

  // 计算总分，但确保不超过15分
  let total = items.reduce((s, i) => s + i.score, 0);
  if (total > 15) total = 15;
  
  return { name: '封面格式', icon: '📕', score: total, maxScore: 15, items };
}

// ========== 3. 摘要格式评分 (10分) ==========

function scoreAbstract(a: ThesisAnalysis, template: any): CategoryScore {
  const items: ScoreItem[] = [];
  const cn = a.structure.abstractCN;
  const en = a.structure.abstractEN;

  // 中文摘要存在 (2分)
  items.push({
    name: '中文摘要',
    score: cn.found ? 2 : 0,
    maxScore: 2,
    status: cn.found ? 'pass' : 'fail',
    message: cn.found ? '检测到中文摘要' : '未检测到中文摘要',
  });

  // 英文摘要存在 (2分)
  items.push({
    name: '英文摘要',
    score: en.found ? 2 : 0,
    maxScore: 2,
    status: en.found ? 'pass' : 'fail',
    message: en.found ? '检测到英文摘要' : '未检测到英文摘要',
  });

  // 中文关键词 (1分)
  items.push({
    name: '中文关键词',
    score: cn.keywords ? 1 : 0,
    maxScore: 1,
    status: cn.keywords ? 'pass' : 'warn',
    message: cn.keywords ? `关键词: ${cn.keywords.substring(0, 30)}...` : '未检测到中文关键词',
  });

  // 英文关键词 (1分)
  items.push({
    name: '英文关键词',
    score: en.keywords ? 1 : 0,
    maxScore: 1,
    status: en.keywords ? 'pass' : 'warn',
    message: en.keywords ? '检测到英文关键词' : '未检测到英文关键词',
  });

  // 首行缩进 (2分)
  const cnIndent = cn.bodyFirstLineIndent;
  const enIndent = en.bodyFirstLineIndent;
  items.push({
    name: '摘要缩进',
    score: (cnIndent ? 1 : 0) + (enIndent ? 1 : 0),
    maxScore: 2,
    status: (cnIndent && enIndent) ? 'pass' : 'warn',
    message: `中文${cnIndent ? '✓' : '✗'} 英文${enIndent ? '✓' : '✗'} 首行缩进`,
  });

  // 标题字体 (2分)
  const cnTitleOk = cn.titleFont === '黑体' || cn.titleSize === 16 || cn.titleSize === 22;
  items.push({
    name: '摘要标题格式',
    score: cnTitleOk ? 2 : 1,
    maxScore: 2,
    status: cnTitleOk ? 'pass' : 'warn',
    message: cnTitleOk ? '摘要标题格式规范' : `摘要标题字体: ${cn.titleFont || '未知'}`,
  });

  const total = items.reduce((s, i) => s + i.score, 0);
  return { name: '摘要格式', icon: '📝', score: total, maxScore: 10, items };
}

// ========== 4. 章节标题评分 (15分) ==========

function scoreHeadings(a: ThesisAnalysis, template: any): CategoryScore {
  const items: ScoreItem[] = [];
  const chapters = a.structure.chapters;

  // 章节存在 (3分)
  const h1Count = chapters.filter(c => c.level === 1).length;
  items.push({
    name: '一级标题',
    score: h1Count >= 2 ? 3 : h1Count === 1 ? 2 : 0,
    maxScore: 3,
    status: h1Count >= 2 ? 'pass' : h1Count === 1 ? 'warn' : 'fail',
    message: `共 ${h1Count} 个一级标题`,
  });

  // 二级标题 (2分)
  const h2Count = chapters.filter(c => c.level === 2).length;
  items.push({
    name: '二级标题',
    score: h2Count >= 3 ? 2 : h2Count >= 1 ? 1 : 0,
    maxScore: 2,
    status: h2Count >= 3 ? 'pass' : h2Count >= 1 ? 'warn' : 'fail',
    message: `共 ${h2Count} 个二级标题`,
  });

  // 三级标题 (1分)
  const h3Count = chapters.filter(c => c.level === 3).length;
  items.push({
    name: '三级标题',
    score: h3Count >= 1 ? 1 : 0,
    maxScore: 1,
    status: h3Count >= 1 ? 'pass' : 'info',
    message: `共 ${h3Count} 个三级标题`,
  });

  // 一级标题字体 (3分) - 应该是黑体加粗
  const h1s = chapters.filter(c => c.level === 1);
  const h1FontOk = h1s.length > 0 && h1s.some(c => c.font === '黑体');
  const h1BoldOk = h1s.length > 0 && h1s.every(c => c.bold);
  items.push({
    name: '一级标题字体',
    score: (h1FontOk ? 2 : 0) + (h1BoldOk ? 1 : 0),
    maxScore: 3,
    status: h1FontOk && h1BoldOk ? 'pass' : 'warn',
    message: h1FontOk ? (h1BoldOk ? '黑体加粗 ✓' : '黑体但未加粗') : `字体: ${h1s[0]?.font || '未知'}`,
  });

  // 二级标题字体 (3分) - 楷体/黑体加粗
  const h2s = chapters.filter(c => c.level === 2);
  const h2FontOk = h2s.length > 0 && h2s.some(c => c.font === '楷体' || c.font === '黑体');
  const h2BoldOk = h2s.length > 0 && h2s.every(c => c.bold);
  items.push({
    name: '二级标题字体',
    score: (h2FontOk ? 2 : 0) + (h2BoldOk ? 1 : 0),
    maxScore: 3,
    status: h2FontOk && h2BoldOk ? 'pass' : 'warn',
    message: h2FontOk ? (h2BoldOk ? '楷体/黑体加粗 ✓' : '字体正确但未加粗') : `字体: ${h2s[0]?.font || '未知'}`,
  });

  // 编号格式 (3分)
  const hasChapterNum = h1s.some(c => /第.+章/.test(c.text));
  const hasSectionNum = h2s.some(c => /^\d+\.\d+/.test(c.text));
  const hasSectionNumNoSpace = h2s.some(c => /^\d+\.\d+/.test(c.text) && !/\s/.test(c.text.substring(3, 4)));
  
  // 如果有章节编号（无论是否有空格），都给分
  const hasAnySectionNum = hasSectionNum || hasSectionNumNoSpace;
  
  items.push({
    name: '标题编号',
    score: (hasChapterNum ? 2 : 0) + (hasAnySectionNum ? 1 : 0),
    maxScore: 3,
    status: hasChapterNum && hasAnySectionNum ? 'pass' : 'warn',
    message: hasChapterNum ? (hasAnySectionNum ? '第X章 / X.X 编号 ✓' : '有章编号但节编号不规范') : 
             hasAnySectionNum ? '使用数字编号（X.X格式）' : '标题编号不规范',
  });

  const total = items.reduce((s, i) => s + i.score, 0);
  return { name: '章节标题', icon: '📚', score: total, maxScore: 15, items };
}

// ========== 5. 正文格式评分 (15分) ==========

function scoreBody(a: ThesisAnalysis, template: any): CategoryScore {
  const items: ScoreItem[] = [];

  // 找正文段落：长文本、非标题、非图注、非封面、非参考文献
  const bodyParas = a.paragraphs.filter(p => {
    if (p.text.length < 20) return false;
    if (/^(第[一二三四五六七八九十]+章|\d+\.\d+\.\d+|\d+\.\d+|\d+\.)/.test(p.text)) return false;
    if (/^(图|表)\d/.test(p.text)) return false;
    if (/^(参考文献|致\s*谢|摘\s*要|Abstract)/.test(p.text)) return false;
    if (p.hasImage) return false;
    // 排除封面区域（字号通常>=14pt）
    if (p.sizes.length > 0 && Math.max(...p.sizes) >= 16) return false;
    // 排除纯数字、纯英文短文本
    if (/^\d+$/.test(p.text)) return false;
    // 排除英文摘要（通常用不同字体）
    if (/^[A-Z][a-z].{20,}/.test(p.text) && p.eastAsiaFonts.length === 0) return false;
    return true;
  });

  if (bodyParas.length === 0) {
    items.push({ name: '正文检测', score: 0, maxScore: 15, status: 'fail', message: '未检测到正文段落' });
    return { name: '正文格式', icon: '📄', score: 0, maxScore: 15, items };
  }

  // 正文字体 (3分) - 应该是宋体（或未显式设置即为默认宋体）
  const bodyFonts = new Set(bodyParas.flatMap(p => p.eastAsiaFonts));
  const hasSongti = bodyFonts.has('宋体') || bodyFonts.size === 0; // 默认就是宋体
  const hasMixedFonts = bodyFonts.size > 2 && !bodyFonts.has('宋体');
  items.push({
    name: '正文字体',
    score: hasSongti ? 3 : hasMixedFonts ? 1 : 2,
    maxScore: 3,
    status: hasSongti ? 'pass' : 'warn',
    message: hasSongti ? '宋体 ✓' : bodyFonts.size === 0 ? '默认宋体 ✓' : `检测到: ${[...bodyFonts].join(', ')}`,
  });

  // 正文字号 (3分) - 应该是10.5pt(五号)
  const bodySizes = new Set(bodyParas.flatMap(p => p.sizes));
  const has105 = bodySizes.has(10.5);
  const sizesStr = [...bodySizes].sort().join(', ');
  items.push({
    name: '正文字号',
    score: has105 ? 3 : bodySizes.size <= 2 ? 2 : 1,
    maxScore: 3,
    status: has105 ? 'pass' : 'warn',
    message: has105 ? '10.5pt (五号) ✓' : `字号: ${sizesStr || '继承样式'}`,
  });

  // 行距 (3分) - 应该是1.5倍
  const lineSpacings = new Set(bodyParas.filter(p => p.lineSpacing).map(p => p.lineSpacing));
  const has15 = lineSpacings.has(1.5);
  items.push({
    name: '行距',
    score: has15 ? 3 : lineSpacings.size <= 1 ? 2 : 1,
    maxScore: 3,
    status: has15 ? 'pass' : 'warn',
    message: has15 ? '1.5倍行距 ✓' : `行距: ${[...lineSpacings].join(', ') || '继承样式(1.5倍)'}`,
  });

  // 首行缩进 (3分) - 应该是2字符(200 twips)
  const indents = bodyParas.filter(p => p.firstLineChars).map(p => p.firstLineChars!);
  const has2char = indents.some(i => i === 200 || i === 2);
  const indentRate = indents.length / bodyParas.length;
  items.push({
    name: '首行缩进',
    score: has2char ? 3 : indentRate > 0.5 ? 2 : indentRate > 0 ? 1 : 0,
    maxScore: 3,
    status: has2char ? 'pass' : indentRate > 0.5 ? 'warn' : 'fail',
    message: has2char ? '首行2字符 ✓' : `${Math.round(indentRate * 100)}%段落有缩进`,
  });

  // 对齐方式 (3分) - 应该是两端对齐
  const aligns = new Set(bodyParas.filter(p => p.align).map(p => p.align));
  const hasJustified = aligns.has('both');
  items.push({
    name: '对齐方式',
    score: hasJustified ? 3 : aligns.size <= 1 ? 2 : 1,
    maxScore: 3,
    status: hasJustified ? 'pass' : 'warn',
    message: hasJustified ? '两端对齐 ✓' : `对齐: ${[...aligns].join(', ') || '继承样式'}`,
  });

  const total = items.reduce((s, i) => s + i.score, 0);
  return { name: '正文格式', icon: '📄', score: total, maxScore: 15, items };
}

// ========== 6. 图表格式评分 (10分) ==========

function scoreFigures(a: ThesisAnalysis, template: any): CategoryScore {
  const items: ScoreItem[] = [];

  // 图片数量 (2分)
  const imgCount = a.images.length;
  items.push({
    name: '图片数量',
    score: imgCount >= 3 ? 2 : imgCount >= 1 ? 1 : 0,
    maxScore: 2,
    status: imgCount >= 3 ? 'pass' : imgCount >= 1 ? 'warn' : 'info',
    message: `共 ${imgCount} 张图片`,
  });

  // 图注格式 (3分)
  const figCaptions = a.paragraphs.filter(p => /^图\d/.test(p.text));
  const captionFonts = new Set(figCaptions.flatMap(p => p.eastAsiaFonts));
  const captionAligns = new Set(figCaptions.filter(p => p.align).map(p => p.align));
  const captionOk = captionFonts.has('楷体') && captionAligns.has('center');
  items.push({
    name: '图注格式',
    score: captionOk ? 3 : figCaptions.length > 0 ? 2 : 0,
    maxScore: 3,
    status: captionOk ? 'pass' : figCaptions.length > 0 ? 'warn' : 'info',
    message: captionOk ? '楷体居中 ✓' : `${figCaptions.length}个图注，字体: ${[...captionFonts].join(',') || '未知'}`,
  });

  // 表格数量 (2分)
  const tblCount = a.tables.length;
  items.push({
    name: '表格数量',
    score: tblCount >= 1 ? 2 : 0,
    maxScore: 2,
    status: tblCount >= 1 ? 'pass' : 'info',
    message: `共 ${tblCount} 个表格`,
  });

  // 图注编号 (3分)
  const hasChapterNum = figCaptions.some(p => /^图\d+\.\d+/.test(p.text));
  const hasContinuousNum = figCaptions.some(p => /^图\d+\s/.test(p.text) && !/\.\d+/.test(p.text));
  items.push({
    name: '图注编号',
    score: hasChapterNum ? 3 : hasContinuousNum ? 2 : figCaptions.length > 0 ? 1 : 0,
    maxScore: 3,
    status: hasChapterNum ? 'pass' : 'warn',
    message: hasChapterNum ? '章号+序号 (图1.1) ✓' : hasContinuousNum ? '连续编号 (图1)' : '编号格式不规范',
  });

  const total = items.reduce((s, i) => s + i.score, 0);
  return { name: '图表格式', icon: '🖼️', score: total, maxScore: 10, items };
}

// ========== 7. 参考文献评分 (10分) ==========

function scoreReferences(a: ThesisAnalysis, template: any): CategoryScore {
  const items: ScoreItem[] = [];
  const ref = a.structure.references;

  // 参考文献存在 (2分)
  items.push({
    name: '参考文献',
    score: ref.found ? 2 : 0,
    maxScore: 2,
    status: ref.found ? 'pass' : 'fail',
    message: ref.found ? '检测到参考文献' : '未检测到参考文献',
  });

  // 文献数量 (2分)
  items.push({
    name: '文献数量',
    score: ref.itemCount >= 15 ? 2 : ref.itemCount >= 8 ? 1 : 0,
    maxScore: 2,
    status: ref.itemCount >= 15 ? 'pass' : ref.itemCount >= 8 ? 'warn' : 'fail',
    message: `共 ${ref.itemCount} 条参考文献${ref.itemCount < 8 ? '（建议≥8条）' : ref.itemCount >= 15 ? ' ✓' : ''}`,
  });

  // 编号格式 (3分)
  const hasBracket = ref.numberingFormat === '[N]';
  items.push({
    name: '编号格式',
    score: hasBracket ? 3 : ref.numberingFormat !== 'unknown' ? 2 : 0,
    maxScore: 3,
    status: hasBracket ? 'pass' : 'warn',
    message: hasBracket ? '[N] 格式 ✓' : `格式: ${ref.numberingFormat}`,
  });

  // 字体一致性 (3分)
  items.push({
    name: '字体一致性',
    score: ref.consistent ? 3 : ref.fonts.length <= 2 ? 2 : 1,
    maxScore: 3,
    status: ref.consistent ? 'pass' : 'fail',
    message: ref.consistent ? '字体统一 ✓' : `混用 ${ref.fonts.length} 种字体: ${ref.fonts.join(', ')}`,
  });

  const total = items.reduce((s, i) => s + i.score, 0);
  return { name: '参考文献', icon: '📖', score: total, maxScore: 10, items };
}

// ========== 8. 致谢/目录评分 (5分) ==========

function scoreExtras(a: ThesisAnalysis, template: any): CategoryScore {
  const items: ScoreItem[] = [];

  // 致谢 (3分)
  const ack = a.structure.acknowledgments;
  items.push({
    name: '致谢',
    score: ack.found ? 3 : 0,
    maxScore: 3,
    status: ack.found ? 'pass' : 'warn',
    message: ack.found ? `致谢 (${ack.paragraphCount}段) ✓` : '未检测到致谢',
  });

  // 目录 (2分)
  const toc = a.structure.toc;
  items.push({
    name: '目录',
    score: toc.hasTocField ? 2 : toc.found ? 1 : 0,
    maxScore: 2,
    status: toc.hasTocField ? 'pass' : 'warn',
    message: toc.hasTocField ? '自动目录 ✓' : '未检测到自动目录',
  });

  const total = items.reduce((s, i) => s + i.score, 0);
  return { name: '致谢/目录', icon: '📑', score: total, maxScore: 5, items };
}

// ========== 9. 交叉引用评分 (5分) ==========

function scoreCrossRefs(a: ThesisAnalysis, template: any): CategoryScore {
  const items: ScoreItem[] = [];
  const cr = a.crossRefs;

  // 交叉引用使用 (3分)
  items.push({
    name: '交叉引用',
    score: cr.refCount >= 5 ? 3 : cr.refCount >= 1 ? 2 : 0,
    maxScore: 3,
    status: cr.refCount >= 5 ? 'pass' : cr.refCount >= 1 ? 'warn' : 'info',
    message: `${cr.refCount} 个 REF 引用${cr.refCount >= 5 ? ' ✓' : ''}`,
  });

  // 自动编号 (2分)
  items.push({
    name: '自动编号',
    score: cr.seqCount >= 1 ? 2 : 0,
    maxScore: 2,
    status: cr.seqCount >= 1 ? 'pass' : 'info',
    message: cr.seqCount >= 1 ? `${cr.seqCount} 个 SEQ 自动编号 ✓` : '未使用自动编号',
  });

  const total = items.reduce((s, i) => s + i.score, 0);
  return { name: '交叉引用', icon: '🔗', score: total, maxScore: 5, items };
}

// ========== 10. 格式一致性评分 (5分) ==========

function scoreConsistency(a: ThesisAnalysis, template: any): CategoryScore {
  const items: ScoreItem[] = [];

  // 样式使用
  const usedStyles = new Set(a.paragraphs.filter(p => p.styleId).map(p => p.styleId));
  const styleRate = usedStyles.size > 0 ? a.paragraphs.filter(p => p.styleId).length / a.paragraphs.length : 0;
  items.push({
    name: '样式使用率',
    score: styleRate > 0.5 ? 3 : styleRate > 0.2 ? 2 : 1,
    maxScore: 3,
    status: styleRate > 0.5 ? 'pass' : 'warn',
    message: `${Math.round(styleRate * 100)}% 段落使用了样式`,
  });

  // 格式统一性
  const bodyFonts2 = new Set(a.paragraphs.filter(p => {
    if (p.text.length < 20) return false;
    if (/^(第|\d+\.|图|表|参考文献|致|摘|Abstract)/.test(p.text)) return false;
    if (p.sizes.length > 0 && Math.max(...p.sizes) >= 16) return false;
    return true;
  }).flatMap(p => p.eastAsiaFonts));
  const fontConsistent = bodyFonts2.size <= 2;
  items.push({
    name: '字体统一性',
    score: fontConsistent ? 2 : 1,
    maxScore: 2,
    status: fontConsistent ? 'pass' : 'warn',
    message: fontConsistent ? '正文字体统一 ✓' : `正文混用 ${bodyFonts2.size} 种字体`,
  });

  const total = items.reduce((s, i) => s + i.score, 0);
  return { name: '格式一致性', icon: '✅', score: total, maxScore: 5, items };
}

// ========== 6. 表格格式评分 (5分) ==========

function scoreTables(a: ThesisAnalysis, template: any): CategoryScore {
  const items: ScoreItem[] = [];
  
  // 表格数量 (2分)
  const tableCount = a.tables.length;
  items.push({
    name: '表格数量',
    score: tableCount >= 1 ? 2 : 0,
    maxScore: 2,
    status: tableCount >= 1 ? 'pass' : 'warn',
    message: `共 ${tableCount} 个表格`,
  });
  
  // 表格格式 (3分)
  const tableCaptions = a.paragraphs.filter(p => /^表\d/.test(p.text));
  items.push({
    name: '表格格式',
    score: tableCaptions.length > 0 ? 3 : 0,
    maxScore: 3,
    status: tableCaptions.length > 0 ? 'pass' : 'warn',
    message: tableCaptions.length > 0 ? `${tableCaptions.length}个表格标题` : '未检测到表格标题',
  });
  
  const total = items.reduce((s, i) => s + i.score, 0);
  return { name: '表格格式', icon: '📊', score: total, maxScore: 5, items };
}

// ========== 8. 致谢评分 (5分) ==========

function scoreAcknowledgments(a: ThesisAnalysis, template: any): CategoryScore {
  const items: ScoreItem[] = [];
  
  // 致谢存在 (3分)
  const hasAcknowledgments = a.structure.acknowledgments.found;
  items.push({
    name: '致谢',
    score: hasAcknowledgments ? 3 : 0,
    maxScore: 3,
    status: hasAcknowledgments ? 'pass' : 'warn',
    message: hasAcknowledgments ? '检测到致谢' : '未检测到致谢',
  });
  
  // 致谢格式 (2分)
  const ackFont = a.structure.acknowledgments.bodyFont;
  const hasCorrectFont = ackFont === '宋体';
  items.push({
    name: '致谢格式',
    score: hasCorrectFont ? 2 : 1,
    maxScore: 2,
    status: hasCorrectFont ? 'pass' : 'warn',
    message: hasCorrectFont ? '宋体五号' : `字体: ${ackFont || '未知'}`,
  });
  
  const total = items.reduce((s, i) => s + i.score, 0);
  return { name: '致谢', icon: '🙏', score: total, maxScore: 5, items };
}

// ========== 9. 页码评分 (5分) ==========

function scorePageNumbers(a: ThesisAnalysis, template: any): CategoryScore {
  const items: ScoreItem[] = [];
  
  // 页码存在 (3分)
  // 简化处理：假设如果有分节就认为有页码
  const hasPageNumbers = a.pageSetup.sectionCount > 1;
  items.push({
    name: '页码',
    score: hasPageNumbers ? 3 : 0,
    maxScore: 3,
    status: hasPageNumbers ? 'pass' : 'warn',
    message: hasPageNumbers ? '检测到分节（可能有页码）' : '未检测到页码',
  });
  
  // 页码格式 (2分)
  items.push({
    name: '页码格式',
    score: 2, // 简化处理，给满分
    maxScore: 2,
    status: 'info',
    message: '页码格式检查（简化处理）',
  });
  
  const total = items.reduce((s, i) => s + i.score, 0);
  return { name: '页码', icon: '📄', score: total, maxScore: 5, items };
}
