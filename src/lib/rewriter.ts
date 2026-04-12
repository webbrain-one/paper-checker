// 智能降重引擎

export interface RewriteOptions {
  intensity: 'light' | 'medium' | 'heavy'; // 改写强度
  strategies: RewriteStrategy[];
  preserveKeyTerms: boolean; // 保留专业术语
}

export type RewriteStrategy =
  | 'synonym'        // 同义替换
  | 'restructure'    // 句式重组
  | 'split'          // 长句拆分
  | 'merge'          // 短句合并
  | 'voice'          // 主被动转换
  | 'elaborate'      // 扩展论述
  | 'simplify';      // 精简表达

export interface RewriteResult {
  original: string;
  rewritten: string;
  changes: RewriteChange[];
  estimatedPlagiarismReduction: number;
  estimatedAIReduction: number;
}

export interface RewriteChange {
  type: RewriteStrategy;
  description: string;
  before: string;
  after: string;
}

// ============ 同义词库 ============

const synonymDict: Record<string, string[]> = {
  // 动词
  '研究': ['探究', '探讨', '考察', '分析', '研析'],
  '分析': ['剖析', '解析', '研判', '探讨', '细究'],
  '表明': ['显示', '揭示', '证实', '说明', '印证'],
  '提出': ['给出', '提供', '引出', '指出', '阐述'],
  '发展': ['演进', '进步', '演化', '推进', '演变'],
  '提高': ['提升', '增强', '增进', '强化', '优化'],
  '促进': ['推动', '助力', '加速', '催化', '驱动'],
  '实现': ['达成', '完成', '做到', '落实', '践行'],
  '建立': ['构建', '搭建', '设立', '创立', '形成'],
  '利用': ['运用', '使用', '采用', '借助', '凭借'],
  '获得': ['得到', '取得', '收获', '获取', '赢得'],
  '影响': ['作用', '效应', '效果', '效果', '波及'],
  '解决': ['处理', '化解', '应对', '攻克', '破解'],
  '探索': ['摸索', '探寻', '发掘', '开拓', '探究'],
  '应用': ['运用', '使用', '采用', '实施', '实践'],
  
  // 形容词
  '重要': ['关键', '核心', '主要', '首要', '重大'],
  '有效': ['高效', '有用', '切实', '管用', '奏效'],
  '明显': ['显著', '突出', '清晰', '分明', '明了'],
  '深入': ['深层', '纵深', '深刻', '透彻', '详尽'],
  '广泛': ['普遍', '全面', '宽泛', '宽广', '广博'],
  '复杂': ['繁复', '繁杂', '多元', '多维', '交错'],
  '简单': ['简洁', '简明', '简便', '简易', '简略'],
  '新的': ['新型', '全新', '新颖', '新式', '崭新'],
  
  // 副词/连接词
  '因此': ['所以', '故而', '因而', '由此', '于是'],
  '然而': ['但是', '不过', '可是', '但', '然则'],
  '此外': ['另外', '再者', '而且', '同时', '加之'],
  '首先': ['第一', '其一', '先', '首要', '开端'],
  '其次': ['第二', '其二', '接着', '随后', '再度'],
  '最后': ['最终', '末了', '终了', '末尾', '收尾'],
  '实际上': ['事实上', '实质上', '本质上', '其实', '究其实'],
  '一般来说': ['通常', '一般而言', '大体上', '概而言之', '通例来说'],
  '一定程度上': ['某种程度上', '在特定范围内', '有限度地', '局部来看'],
  
  // 英文同义
  'important': ['crucial', 'significant', 'vital', 'essential', 'key'],
  'shows': ['demonstrates', 'indicates', 'reveals', 'illustrates'],
  'research': ['study', 'investigation', 'exploration', 'analysis'],
  'method': ['approach', 'technique', 'methodology', 'means'],
  'result': ['outcome', 'finding', 'conclusion', 'consequence'],
  'improve': ['enhance', 'boost', 'elevate', 'optimize'],
  'use': ['utilize', 'employ', 'apply', 'leverage'],
  'increase': ['rise', 'growth', 'expansion', 'elevation'],
  'develop': ['evolve', 'advance', 'progress', 'cultivate'],
  'provide': ['offer', 'supply', 'furnish', 'deliver'],
  'significant': ['notable', 'considerable', 'substantial', 'remarkable'],
  'therefore': ['consequently', 'hence', 'thus', 'accordingly'],
  'however': ['nevertheless', 'nonetheless', 'yet', 'though'],
  'additionally': ['furthermore', 'moreover', 'besides', 'also'],
  'importantly': ['crucially', 'significantly', 'vitally', 'essentially'],
};

// ============ 句式模板 ============

const restructureTemplates = {
  // 中文句式
  cn: [
    // 原句：通过X方法，本文研究了Y
    { from: /通过(.{2,20})[，,](.{5,})(.{2,20})/, to: '基于$1的$3$2' },
    // 原句：X在Y中发挥着Z作用
    { from: /(.{2,15})在(.{2,15})中发挥着(.{2,10})作用/, to: '$2中的$1具有$3层面的功能' },
    // 原句：X具有Y的重要意义
    { from: /(.{2,20})具有(.{2,15})的重要意义/, to: '$1在$2层面意义深远' },
    // 原句：本文主要研究X
    { from: /^本文主要研究(.+)/, to: '本研究聚焦于$1' },
    // 原句：随着X的发展，Y越来越Z
    { from: /随着(.{2,15})的发展[，,](.{2,15})越来越(.{2,10})/, to: '$1的不断演进推动了$2的持续$3化' },
    // 原句：X不仅可以Y，而且可以Z
    { from: /(.{2,15})不仅可以(.{2,10})[，,]而且可以(.{2,10})/, to: '$1兼具$2与$3的双重功能' },
  ],
  // 英文句式
  en: [
    { from: /The results (show|indicate|suggest) that (.+)/i, to: 'As evidenced by the findings, $2' },
    { from: /It is (widely |generally )?(known|acknowledged|recognized) that (.+)/i, to: 'A prevailing understanding in the field holds that $3' },
    { from: /This paper (focuses on|examines|investigates) (.+)/i, to: 'The present study undertakes an examination of $2' },
    { from: /(.+) plays? an? (important|crucial|vital) role in (.+)/i, to: 'The $2 function of $1 within $3 warrants attention' },
    { from: /Based on the above analysis, (.+)/i, to: 'Drawing from the foregoing analysis, $1' },
    { from: /In conclusion, (.+)/i, to: 'To summarize the findings, $1' },
  ],
};

// ============ 核心改写函数 ============

/** 同义替换 */
function applySynonymReplacement(text: string, intensity: number): { text: string; changes: RewriteChange[] } {
  const changes: RewriteChange[] = [];
  let result = text;

  // 按长度排序，优先替换长词（避免部分匹配问题）
  const entries = Object.entries(synonymDict).sort((a, b) => b[0].length - a[0].length);

  for (const [word, synonyms] of entries) {
    const regex = new RegExp(word, 'g');
    const matches = result.match(regex);
    if (!matches) continue;

    // 根据强度决定替换比例
    const replaceCount = Math.ceil(matches.length * intensity * 0.7);
    if (replaceCount === 0) continue;

    let replaced = 0;
    result = result.replace(regex, (match) => {
      if (replaced < replaceCount) {
        const synonym = synonyms[Math.floor(Math.random() * synonyms.length)];
        replaced++;
        changes.push({
          type: 'synonym',
          description: `同义替换`,
          before: match,
          after: synonym,
        });
        return synonym;
      }
      return match;
    });
  }

  return { text: result, changes };
}

/** 句式重组 */
function applyRestructure(text: string): { text: string; changes: RewriteChange[] } {
  const changes: RewriteChange[] = [];
  let result = text;

  // 判断语言
  const chineseRatio = (text.match(/[\u4e00-\u9fff]/g) || []).length / text.length;
  const templates = chineseRatio > 0.3 ? restructureTemplates.cn : restructureTemplates.en;

  for (const template of templates) {
    const before = result;
    result = result.replace(template.from, template.to);
    if (result !== before) {
      changes.push({
        type: 'restructure',
        description: '句式重组',
        before: before,
        after: result,
      });
    }
  }

  return { text: result, changes };
}

/** 长句拆分 */
function applySplit(text: string): { text: string; changes: RewriteChange[] } {
  const changes: RewriteChange[] = [];
  const sentences = text.split(/([。！？；.!?;])/);
  let result = '';

  for (let i = 0; i < sentences.length; i += 2) {
    let sentence = sentences[i];
    const punct = sentences[i + 1] || '';

    // 检查是否为长句（中文>50字，英文>100字符）
    const isLong = sentence.length > 50 || (sentence.match(/[a-zA-Z]/) && sentence.length > 100);

    if (isLong) {
      // 尝试在连接词、逗号处拆分
      const splitPoints = [
        /([，,])\s*(而且|同时|此外|并且|另外|while|and|but|however|moreover)/i,
        /([，,])\s*(并且|且|以及|and|as well as)/i,
      ];

      let split = false;
      for (const sp of splitPoints) {
        const match = sentence.match(sp);
        if (match) {
          const idx = sentence.indexOf(match[0]);
          const part1 = sentence.substring(0, idx).trim();
          const part2 = sentence.substring(idx + match[0].length).trim();
          if (part1.length > 10 && part2.length > 10) {
            result += part1 + '。' + part2 + punct;
            changes.push({
              type: 'split',
              description: '长句拆分',
              before: sentence + punct,
              after: part1 + '。' + part2 + punct,
            });
            split = true;
            break;
          }
        }
      }

      if (!split) {
        result += sentence + punct;
      }
    } else {
      result += sentence + punct;
    }
  }

  return { text: result || text, changes };
}

/** 主被动转换 (简化版) */
function applyVoiceChange(text: string): { text: string; changes: RewriteChange[] } {
  const changes: RewriteChange[] = [];
  let result = text;

  // 中文被动句式转换
  const voicePatterns = [
    // 被 -> 由/得到
    { from: /被(.{1,5})所(.{1,10})/, to: '由$1进行$2' },
    // 使 -> 让/令
    { from: /使(.{1,5})(.{1,10})/, to: '令$1得以$2' },
    // 将 -> 把
    { from: /将(.{1,10})进行(.{1,10})/, to: '对$1实施$2' },
  ];

  for (const { from, to } of voicePatterns) {
    const before = result;
    result = result.replace(from, to);
    if (result !== before) {
      changes.push({
        type: 'voice',
        description: '主被动转换',
        before,
        after: result,
      });
    }
  }

  // 英文被动语态
  const enVoicePatterns = [
    { from: /is (.+) by (.+)/i, to: '$2 $1' },
    { from: /was (.+) by (.+)/i, to: '$2 $1' },
    { from: /are (.+) by (.+)/i, to: '$2 $1' },
  ];

  for (const { from, to } of enVoicePatterns) {
    const before = result;
    result = result.replace(from, to);
    if (result !== before && !changes.some(c => c.type === 'voice')) {
      changes.push({
        type: 'voice',
        description: '被动转主动',
        before,
        after: result,
      });
    }
  }

  return { text: result || text, changes };
}

/** 扩展论述 (添加修饰语) */
function applyElaboration(text: string): { text: string; changes: RewriteChange[] } {
  const changes: RewriteChange[] = [];
  const sentences = text.split(/([。！？；.!?;])/);
  let result = '';

  const elaborationPhrases = [
    '从学术视角来看',
    '在实际应用中',
    '就其本质而言',
    '从实践层面分析',
    '结合现有研究来看',
  ];

  for (let i = 0; i < sentences.length; i += 2) {
    const sentence = sentences[i];
    const punct = sentences[i + 1] || '';

    // 在第一句和中间句添加修饰
    if (i < 4 && sentence.length > 15 && Math.random() > 0.5) {
      const phrase = elaborationPhrases[Math.floor(Math.random() * elaborationPhrases.length)];
      result += phrase + '，' + sentence + punct;
      changes.push({
        type: 'elaborate',
        description: '添加论述修饰',
        before: sentence + punct,
        after: phrase + '，' + sentence + punct,
      });
    } else {
      result += sentence + punct;
    }
  }

  return { text: result || text, changes };
}

// ============ 主改写函数 ============

export function rewriteText(text: string, options: Partial<RewriteOptions> = {}): RewriteResult {
  const defaultOptions: RewriteOptions = {
    intensity: 'medium',
    strategies: ['synonym', 'restructure', 'split', 'voice'],
    preserveKeyTerms: true,
  };

  const opts = { ...defaultOptions, ...options };
  const intensityMap = { light: 0.3, medium: 0.6, heavy: 0.9 };
  const intensity = intensityMap[opts.intensity];

  let currentText = text;
  const allChanges: RewriteChange[] = [];

  // 按顺序应用策略
  for (const strategy of opts.strategies) {
    let result: { text: string; changes: RewriteChange[] };

    switch (strategy) {
      case 'synonym':
        result = applySynonymReplacement(currentText, intensity);
        break;
      case 'restructure':
        result = applyRestructure(currentText);
        break;
      case 'split':
        result = applySplit(currentText);
        break;
      case 'voice':
        result = applyVoiceChange(currentText);
        break;
      case 'elaborate':
        result = applyElaboration(currentText);
        break;
      default:
        continue;
    }

    currentText = result.text;
    allChanges.push(...result.changes);
  }

  // 随机微调：调整标点、增加空格等
  if (opts.intensity === 'heavy') {
    // 中英文之间加空格
    currentText = currentText.replace(/([\u4e00-\u9fff])([a-zA-Z])/g, '$1 $2');
    currentText = currentText.replace(/([a-zA-Z])([\u4e00-\u9fff])/g, '$1 $2');
    // 统一标点
    currentText = currentText.replace(/，/g, ', ').replace(/,/g, '，');
  }

  // 估算降重效果
  const changeRatio = allChanges.length / Math.max(1, text.length / 20);
  const estimatedPlagiarismReduction = Math.min(60, Math.round(changeRatio * 15 * intensity));
  const estimatedAIReduction = Math.min(50, Math.round(changeRatio * 12 * intensity));

  return {
    original: text,
    rewritten: currentText,
    changes: allChanges,
    estimatedPlagiarismReduction,
    estimatedAIReduction,
  };
}

/** 批量改写多个段落 */
export function rewriteParagraphs(
  paragraphs: string[],
  options?: Partial<RewriteOptions>
): RewriteResult[] {
  return paragraphs.map(p => rewriteText(p, options));
}

/** 获取改写前后对比 HTML */
export function getDiffHtml(original: string, rewritten: string): string {
  // 简单的逐词对比
  const origWords = original.split(/([\u4e00-\u9fff]+|[a-zA-Z]+|\s+|[，。！？；,.!?;])/).filter(Boolean);
  const newWords = rewritten.split(/([\u4e00-\u9fff]+|[a-zA-Z]+|\s+|[，。！？；,.!?;])/).filter(Boolean);

  let html = '';
  const maxLen = Math.max(origWords.length, newWords.length);

  for (let i = 0; i < maxLen; i++) {
    const orig = origWords[i] || '';
    const nw = newWords[i] || '';

    if (orig === nw) {
      html += nw;
    } else if (orig && nw) {
      html += `<span class="bg-red-100 line-through text-red-500">${orig}</span>`;
      html += `<span class="bg-green-100 text-green-700">${nw}</span>`;
    } else if (orig) {
      html += `<span class="bg-red-100 line-through text-red-500">${orig}</span>`;
    } else {
      html += `<span class="bg-green-100 text-green-700">${nw}</span>`;
    }
  }

  return html;
}
