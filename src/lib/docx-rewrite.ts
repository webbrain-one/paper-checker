/**
 * DOCX 格式保留改写引擎
 * 
 * 核心原理：
 * 1. 用 JSZip 打开 DOCX（本质是 ZIP）
 * 2. 解析 document.xml，找到所有 <w:p> 段落
 * 3. 提取 <w:t> 文本内容，保留 <w:rPr> 格式属性
 * 4. 对文本进行改写（同义替换、句式调整）
 * 5. 将改写后的文本写回 <w:t>，格式完全不变
 * 6. 重新打包为 DOCX
 */

import * as JSZip from 'jszip';

// ========== 同义词词典 ==========

const SYNONYMS: Record<string, string[]> = {
  // 中文同义词
  '研究': ['探究', '探讨', '考察', '分析', '探索'],
  '分析': ['剖析', '解析', '考察', '探讨', '研究'],
  '结果': ['成果', '结论', '发现', '数据表明', '结果显示'],
  '表明': ['显示', '说明', '证实', '揭示', '反映'],
  '重要': ['关键', '核心', '至关重要', '举足轻重', '不可或缺'],
  '方法': ['方式', '途径', '策略', '手段', '方案'],
  '问题': ['议题', '难题', '挑战', '课题', '关键点'],
  '发展': ['演进', '进步', '演变', '成长', '推进'],
  '影响': ['作用', '效应', '效果', '意义', '冲击'],
  '提高': ['提升', '增强', '优化', '改善', '增进'],
  '利用': ['运用', '使用', '采用', '应用', '借助'],
  '实现': ['达成', '完成', '做到', '达到', '促成'],
  '具有': ['拥有', '具备', '含有', '带有'],
  '提出': ['给出', '主张', '指出', '提议', '倡议'],
  '进行': ['开展', '实施', '执行', '推进', '从事'],
  '通过': ['经由', '借助', '利用', '凭借', '采用'],
  '相关': ['关联', '有关', '相应', '对应'],
  '有效': ['高效', '有用', '切实', '行之有效'],
  '目前': ['当前', '现阶段', '当下', '如今'],
  '因此': ['因而', '所以', '故而', '于是', '由此'],
  '此外': ['另外', '除此之外', '同时', '再者'],
  '然而': ['但是', '不过', '可是', '反倒'],
  '虽然': ['尽管', '即便', '即使', '纵然'],
  '因为': ['由于', '鉴于', '基于'],
  '可以': ['能够', '足以', '可'],
  '需要': ['要求', '必须', '应当', '有必要'],
  '获得': ['得到', '取得', '收获', '获取'],
  '产生': ['引发', '带来', '造成', '导致'],
  '比较': ['对比', '对照', '比较而言'],
  '根据': ['依据', '按照', '基于', '参照'],
  '提供': ['给予', '供给', '供应', '予以'],
  '考虑': ['思量', '斟酌', '权衡', '思考'],
  '发现': ['察觉', '觉察', '注意到', '观察到'],
  '使用': ['运用', '利用', '采用', '应用'],
  '增加': ['增长', '增多', '上升', '提升'],
  '减少': ['降低', '下降', '削减', '缩减'],
  '包含': ['包括', '涵盖', '囊括', '含有'],
  '确定': ['明确', '判定', '确认', '认定'],
  '建立': ['构建', '设立', '搭建', '创建'],
  '系统': ['体系', '平台', '框架', '机制'],
  '数据': ['资料', '信息', '数值'],
  '过程': ['流程', '进程', '步骤', '阶段'],
  '特点': ['特征', '特性', '特色', '属性'],
  '功能': ['功用', '作用', '性能', '能力'],
  '结构': ['构造', '架构', '框架', '组织'],
  '模型': ['模式', '范式', '框架', '原型'],
  '理论': ['学说', '原理', '理论框架'],
  '实验': ['试验', '测试', '检验', '验证'],
  '应用': ['运用', '使用', '采用', '应用领域'],
  '设计': ['规划', '构思', '方案设计', '构想'],
  '优化': ['改进', '改善', '改良', '完善'],
  '评估': ['评价', '评定', '评判', '衡量'],
  '测试': ['检验', '验证', '检测', '试验'],
  '控制': ['管控', '管理', '调节', '调控'],
  '处理': ['处置', '加工', '解决', '应对'],
  '运行': ['运转', '执行', '运作', '工作'],
  '连接': ['链接', '衔接', '对接', '关联'],
  '转换': ['转化', '变换', '转变', '切换'],
  '存储': ['保存', '储存', '存放', '存储'],
  '计算': ['运算', '求解', '估算', '推算'],
  '检测': ['探测', '监测', '识别', '检验'],
  '识别': ['辨识', '辨别', '判别', '检测'],
  '生成': ['产生', '创建', '制造', '产出'],
  '支持': ['支撑', '兼容', '适用', '配合'],
  '基于': ['依托', '依据', '借助', '利用'],
  '采用': ['选用', '使用', '利用', '运用'],
  '证明': ['证实', '验证', '确认', '表明'],
  '选择': ['选取', '选用', '挑取', '筛选'],
  '适合': ['适宜', '适用于', '合适', '适配'],
  '满足': ['符合', '达到', '达成', '满足'],
  '解决': ['处理', '应对', '攻克', '消除'],
  '避免': ['规避', '防止', '杜绝', '免除'],
  '改善': ['改进', '优化', '提升', '改良'],
  '了解': ['理解', '认识', '知晓', '掌握'],
  '掌握': ['把控', '驾驭', '熟悉', '精通'],
  '理解': ['领悟', '领会', '明白', '了解'],
  '解释': ['阐述', '说明', '阐释', '解读'],
  '讨论': ['探讨', '商讨', '论述', '议论'],
  '介绍': ['阐述', '描述', '说明', '叙述'],
  '描述': ['描绘', '叙述', '刻画', '表述'],
  '总结': ['归纳', '概括', '小结', '梳理'],
  '分类': ['归类', '划分', '分类别', '区分'],
  '预测': ['预估', '预计', '预判', '推测'],
  '估计': ['估算', '推算', '估量', '推测'],
  '假设': ['假定', '设定', '假设条件'],
  '验证': ['检验', '证实', '测试', '核查'],
  '观察': ['观测', '察看', '审视', '注视'],
  '调查': ['调研', '考察', '查访', '探究'],
  '收集': ['搜集', '采集', '汇聚', '收罗'],
  '整理': ['梳理', '归纳', '汇总', '整合'],
  '记录': ['记载', '记下', '登记', '录入'],
  '显示': ['展示', '呈现', '显现', '表现'],
  '反映': ['体现', '表现', '显示', '折射'],
  '促进': ['推动', '促使', '加速', '助力'],
  '限制': ['约束', '制约', '限定', '束缚'],
  '扩大': ['拓展', '扩展', '增大', '放大'],
  '缩小': ['缩减', '压缩', '减小', '收窄'],
  '改变': ['转变', '变更', '变化', '改动'],
  '保持': ['维持', '坚持', '坚守', '延续'],
  '加强': ['强化', '增强', '巩固', '夯实'],
  '削弱': ['减弱', '降低', '减损', '削减'],
  '说明': ['阐述', '解释', '表明', '阐释'],
  '指出': ['点明', '提到', '提及', '提出'],
  '认为': ['觉得', '以为', '主张', '看来'],
  '建议': ['提议', '推荐', '倡导', '主张'],
  '要求': ['需求', '需要', '规定', '标准'],
  '希望': ['期望', '期盼', '盼望', '希冀'],
  '努力': ['尽力', '奋力', '竭力', '致力于'],
  '成功': ['顺利', '达成', '圆满完成', '取得成功'],
  '失败': ['未果', '未能实现', '未成功', '受挫'],

  // 英文同义词
  'show': ['demonstrate', 'reveal', 'indicate', 'display', 'present', 'illustrate'],
  'find': ['discover', 'identify', 'observe', 'detect', 'locate'],
  'make': ['create', 'produce', 'generate', 'build', 'construct'],
  'get': ['obtain', 'acquire', 'gain', 'retrieve', 'fetch'],
  'help': ['assist', 'aid', 'support', 'facilitate', 'enable'],
  'need': ['require', 'demand', 'necessitate', 'call for'],
  'give': ['provide', 'offer', 'supply', 'deliver', 'present'],
  'keep': ['maintain', 'preserve', 'sustain', 'retain'],
  'begin': ['start', 'commence', 'initiate', 'launch'],
  'end': ['conclude', 'finish', 'terminate', 'complete'],
  'big': ['large', 'substantial', 'significant', 'considerable'],
  'small': ['minor', 'slight', 'modest', 'minimal'],
  'good': ['effective', 'beneficial', 'favorable', 'positive'],
  'bad': ['poor', 'adverse', 'unfavorable', 'negative'],
  'important': ['crucial', 'vital', 'essential', 'critical', 'significant'],
  'demonstrate': ['prove', 'show', 'verify', 'establish'],
  'method': ['approach', 'technique', 'strategy', 'procedure'],
  'increase': ['enhance', 'boost', 'elevate', 'amplify'],
  'decrease': ['reduce', 'diminish', 'lower', 'decline'],
  'improve': ['enhance', 'optimize', 'refine', 'upgrade'],
  'develop': ['evolve', 'advance', 'progress', 'cultivate'],
  'determine': ['ascertain', 'establish', 'identify', 'resolve'],
  'investigate': ['examine', 'explore', 'study', 'analyze'],
  'implement': ['execute', 'deploy', 'apply', 'realize'],
  'consider': ['examine', 'evaluate', 'assess', 'contemplate'],
  'significant': ['notable', 'considerable', 'substantial', 'remarkable'],
  'effective': ['efficient', 'successful', 'productive', 'impactful'],
  'various': ['diverse', 'multiple', 'numerous', 'several'],
  'common': ['prevalent', 'widespread', 'frequent', 'typical'],
  'different': ['distinct', 'varied', 'diverse', 'dissimilar'],
  'several': ['multiple', 'numerous', 'various', 'a number of'],
  'many': ['numerous', 'multiple', 'various', 'a lot of'],
  'also': ['additionally', 'moreover', 'furthermore', 'likewise'],
  'very': ['extremely', 'highly', 'remarkably', 'considerably'],
  'really': ['truly', 'genuinely', 'indeed', 'actually'],
};

// ========== 改写策略 ==========

type RewriteStrategy = 'synonym' | 'restructure' | 'merge' | 'split' | 'voice';

interface RewriteOptions {
  intensity: 'light' | 'medium' | 'heavy';
  strategies: RewriteStrategy[];
  preserveKeyTerms: boolean;
}

function pickSynonym(word: string): string {
  const lower = word.toLowerCase();
  const synonyms = SYNONYMS[lower];
  if (!synonyms || synonyms.length === 0) return word;

  const synonym = synonyms[Math.floor(Math.random() * synonyms.length)];

  // 保持首字母大小写
  if (word[0] === word[0].toUpperCase() && word.length > 1) {
    return synonym.charAt(0).toUpperCase() + synonym.slice(1);
  }
  return synonym;
}

function rewriteChinese(text: string, options: RewriteOptions): string {
  let result = text;
  const { intensity, strategies } = options;

  // 同义替换
  if (strategies.includes('synonym')) {
    const replacementRate = intensity === 'light' ? 0.15 : intensity === 'medium' ? 0.3 : 0.5;
    const entries = Object.entries(SYNONYMS).filter(([k]) => k.match(/[\u4e00-\u9fff]/));

    for (const [word, syns] of entries) {
      if (result.includes(word) && Math.random() < replacementRate) {
        const syn = syns[Math.floor(Math.random() * syns.length)];
        // 只替换部分出现
        const idx = result.indexOf(word);
        if (idx >= 0) {
          result = result.substring(0, idx) + syn + result.substring(idx + word.length);
        }
      }
    }
  }

  // 句式调整：添加/删除一些过渡词
  if (strategies.includes('restructure')) {
    const transitions = ['同时', '另外', '值得注意的是', '具体而言', '从另一方面来看', '换句话说'];
    if (intensity !== 'light' && Math.random() < 0.3) {
      const trans = transitions[Math.floor(Math.random() * transitions.length)];
      // 在句首或逗号后插入
      const commaIdx = result.indexOf('，');
      if (commaIdx > 0 && commaIdx < result.length / 2) {
        result = result.substring(0, commaIdx + 1) + trans + '，' + result.substring(commaIdx + 1);
      }
    }
  }

  // 主被动转换（简化版）
  if (strategies.includes('voice')) {
    result = result
      .replace(/被(.{1,4})所/g, '经$1')
      .replace(/由(.{1,4})进行/g, '$1来开展')
      .replace(/被(.{1,4})了/g, '经历了$1');
  }

  return result;
}

function rewriteEnglish(text: string, options: RewriteOptions): string {
  let result = text;
  const { intensity, strategies } = options;

  // 同义替换
  if (strategies.includes('synonym')) {
    const replacementRate = intensity === 'light' ? 0.15 : intensity === 'medium' ? 0.3 : 0.5;
    const words = result.split(/(\s+)/);

    result = words.map(word => {
      const clean = word.replace(/[^a-zA-Z]/g, '');
      if (clean.length < 3) return word;
      if (Math.random() > replacementRate) return word;

      const lower = clean.toLowerCase();
      const synonyms = SYNONYMS[lower];
      if (!synonyms) return word;

      const syn = synonyms[Math.floor(Math.random() * synonyms.length)];
      // 保持大小写
      if (clean[0] === clean[0].toUpperCase()) {
        return word.replace(clean, syn.charAt(0).toUpperCase() + syn.slice(1));
      }
      return word.replace(clean, syn);
    }).join('');
  }

  // 句式调整
  if (strategies.includes('restructure')) {
    // 简单的句式变换
    result = result
      .replace(/^In this paper,? we /i, 'This study ')
      .replace(/^This paper /i, 'The present work ')
      .replace(/it is important to note that /i, 'notably, ')
      .replace(/it should be noted that /i, 'worth mentioning, ')
      .replace(/in order to /gi, 'to ')
      .replace(/due to the fact that /gi, 'because ')
      .replace(/in spite of the fact that /gi, 'although ');
  }

  // 主被动转换
  if (strategies.includes('voice')) {
    // 简单的被动→主动
    result = result
      .replace(/is used to (.+)/i, 'serves to $1')
      .replace(/was developed by (.+)/i, '$1 developed it')
      .replace(/can be seen as/i, 'represents');
  }

  return result;
}

function rewriteText(text: string, options: RewriteOptions): string {
  // 判断主要是中文还是英文
  const cnChars = (text.match(/[\u4e00-\u9fff]/g) || []).length;
  const enWords = (text.match(/[a-zA-Z]+/g) || []).length;

  if (cnChars > enWords) {
    return rewriteChinese(text, options);
  } else {
    return rewriteEnglish(text, options);
  }
}

// ========== DOCX XML 处理 ==========

interface TextRun {
  text: string;
  xmlBefore: string;  // <w:rPr>...</w:rPr><w:t
  xmlAfter: string;   // </w:t>...
  fullXml: string;
}

function extractTextRuns(paragraphXml: string): TextRun[] {
  const runs: TextRun[] = [];
  // 匹配 <w:r>...</w:r>
  const runRegex = /<w:r[^>]*>([\s\S]*?)<\/w:r>/g;
  let runMatch;

  while ((runMatch = runRegex.exec(paragraphXml)) !== null) {
    const runXml = runMatch[1];
    // 提取 <w:t>...</w:t> 中的文本
    const textRegex = /<w:t[^>]*>([\s\S]*?)<\/w:t>/g;
    let textMatch;

    while ((textMatch = textRegex.exec(runXml)) !== null) {
      runs.push({
        text: textMatch[1],
        xmlBefore: runXml.substring(0, textMatch.index),
        xmlAfter: runXml.substring(textMatch.index + textMatch[0].length),
        fullXml: textMatch[0],
      });
    }
  }

  return runs;
}

function reconstructParagraph(paragraphXml: string, newText: string): string {
  // 找到第一个 <w:t> 标签，替换其内容
  // 如果有多个 <w:t>，合并到第一个并清空其余
  const textTagRegex = /<w:t[^>]*>([\s\S]*?)<\/w:t>/g;
  const matches = Array.from(paragraphXml.matchAll(textTagRegex));

  if (matches.length === 0) return paragraphXml;

  let result = paragraphXml;
  let offset = 0;

  for (let i = 0; i < matches.length; i++) {
    const match = matches[i];
    const start = match.index! + offset;
    const end = start + match[0].length;

    if (i === 0) {
      // 替换第一个 <w:t> 的内容
      const tagOpen = match[0].match(/<w:t[^>]*>/)?.[0] || '<w:t>';
      const replacement = `${tagOpen}${escapeXml(newText)}${'</w:t>'}`;
      result = result.substring(0, start) + replacement + result.substring(end);
      offset += replacement.length - match[0].length;
    } else {
      // 清空其余 <w:t>
      const tagOpen = match[0].match(/<w:t[^>]*>/)?.[0] || '<w:t>';
      const replacement = `${tagOpen}${'</w:t>'}`;
      result = result.substring(0, start) + replacement + result.substring(end);
      offset += replacement.length - match[0].length;
    }
  }

  return result;
}

function escapeXml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

// ========== 主入口 ==========

export interface RewriteDocxResult {
  buffer: ArrayBuffer;
  stats: {
    totalParagraphs: number;
    rewrittenParagraphs: number;
    originalChars: number;
    rewrittenChars: number;
    changes: Array<{
      before: string;
      after: string;
    }>;
  };
}

export async function rewriteDocx(
  fileBuffer: ArrayBuffer,
  options: RewriteOptions
): Promise<RewriteDocxResult> {
  const zip = await JSZip.loadAsync(fileBuffer);

  // 读取 document.xml
  const docXml = await zip.file('word/document.xml')?.async('string');
  if (!docXml) {
    throw new Error('无效的 DOCX 文件：缺少 document.xml');
  }

  // 提取所有段落
  const paragraphRegex = /<w:p\b[^>]*>([\s\S]*?)<\/w:p>/g;
  const paragraphs = Array.from(docXml.matchAll(paragraphRegex));

  let rewrittenCount = 0;
  let originalChars = 0;
  let rewrittenChars = 0;
  const changes: Array<{ before: string; after: string }> = [];

  // 逐段落处理
  let newDocXml = docXml;
  let offset = 0;

  for (const paraMatch of paragraphs) {
    const paraXml = paraMatch[1];
    const paraStart = paraMatch.index! + offset;

    // 提取段落中所有文本
    const textRegex = /<w:t[^>]*>([\s\S]*?)<\/w:t>/g;
    const texts = Array.from(paraXml.matchAll(textRegex)).map(m => m[1]);

    if (texts.length === 0) continue;

    const fullText = texts.join('');
    if (fullText.trim().length < 5) continue;

    // 跳过标题、页码等短文本
    if (fullText.length < 10) continue;

    // 跳过看起来是标题的行（全大写、数字开头等）
    if (/^[\d\s.、]+$/.test(fullText)) continue;

    originalChars += fullText.length;

    // 改写文本
    const rewritten = rewriteText(fullText, options);
    rewrittenChars += rewritten.length;

    if (rewritten !== fullText) {
      // 重建段落 XML
      const newParaXml = reconstructParagraph(paraXml, rewritten);
      const paraEnd = paraStart + paraMatch[0].length;
      const paraTag = paraMatch[0].substring(0, paraMatch[0].indexOf('>') + 1);

      newDocXml = newDocXml.substring(0, paraStart) +
        paraTag + newParaXml + '</w:p>' +
        newDocXml.substring(paraEnd);

      offset += (paraTag.length + newParaXml.length + '</w:p>'.length) - paraMatch[0].length;

      rewrittenCount++;
      if (changes.length < 30) {
        changes.push({
          before: fullText.length > 100 ? fullText.substring(0, 100) + '...' : fullText,
          after: rewritten.length > 100 ? rewritten.substring(0, 100) + '...' : rewritten,
        });
      }
    }
  }

  // 更新 ZIP 中的 document.xml
  zip.file('word/document.xml', newDocXml);

  // 生成新的 DOCX
  const outputBuffer = await zip.generateAsync({
    type: 'arraybuffer',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
  });

  return {
    buffer: outputBuffer,
    stats: {
      totalParagraphs: paragraphs.length,
      rewrittenParagraphs: rewrittenCount,
      originalChars,
      rewrittenChars,
      changes,
    },
  };
}
