# 📝 论文查重降重工具 (Paper Checker)

智能论文查重、AI检测、一键降重工具。支持中英文论文，基于文本特征分析，有效降低重复率和AI检测率。

![Next.js](https://img.shields.io/badge/Next.js-15-black?style=flat-square&logo=next.js)
![React](https://img.shields.io/badge/React-19-blue?style=flat-square&logo=react)
![TypeScript](https://img.shields.io/badge/TypeScript-5-blue?style=flat-square&logo=typescript)
![TailwindCSS](https://img.shields.io/badge/Tailwind-3-38bdf8?style=flat-square&logo=tailwindcss)

## ✨ 功能特性

### 🔍 查重检测
- **重复率分析**：基于 n-gram 和编辑距离的段落相似度检测
- **AI 生成检测**：多维度文本特征分析（词汇丰富度、句长方差、连接词密度等）
- **详细报告**：逐句分析，标注问题句段，提供风险等级评估

### ✨ 智能降重
- **7 种改写策略**：
  - 🔄 同义替换：替换为同义词/近义词
  - 🏗️ 句式重组：改变句子结构
  - ✂️ 长句拆分：将长句拆为短句
  - 🔗 短句合并：将短句合成长句
  - 🔀 主被动转换：主动↔被动语态
  - 📝 扩展论述：添加修饰与阐述
  - 🪄 精简表达：简化冗余内容
- **3 级改写强度**：轻度 / 中度 / 深度
- **实时对比**：原文与改写结果并排对比
- **修改追踪**：详细记录每一处修改

### 🛡️ 隐私保护
- **本地处理**：所有分析在本地/服务端完成，论文内容不上传第三方
- **无外部依赖**：检测引擎完全自研，无需调用外部 API

## 🚀 快速开始

### 环境要求
- Node.js 18+
- npm 或 yarn

### 安装与运行

```bash
# 克隆项目
git clone https://github.com/your-username/paper-checker.git
cd paper-checker

# 安装依赖
npm install

# 启动开发服务器
npm run dev

# 构建生产版本
npm run build
npm start
```

打开浏览器访问 [http://localhost:3000](http://localhost:3000) 即可使用。

## 📁 项目结构

```
paper-checker/
├── src/
│   ├── app/
│   │   ├── api/
│   │   │   ├── analyze/route.ts    # 查重分析 API
│   │   │   └── rewrite/route.ts    # 智能降重 API
│   │   ├── globals.css             # 全局样式
│   │   ├── layout.tsx              # 根布局
│   │   └── page.tsx                # 主页面
│   ├── components/
│   │   ├── TextInput.tsx           # 文本输入组件
│   │   ├── ResultCard.tsx          # 检测结果展示
│   │   └── RewritePanel.tsx        # 降重面板
│   └── lib/
│       ├── analyzer.ts             # 查重 & AI检测引擎
│       └── rewriter.ts             # 智能改写引擎
├── public/
├── package.json
├── tsconfig.json
├── tailwind.config.js
└── README.md
```

## 🔧 技术栈

| 层级 | 技术 |
|------|------|
| 前端框架 | Next.js 15 (App Router) |
| UI 库 | React 19 |
| 样式 | TailwindCSS 3 |
| 语言 | TypeScript 5 |
| API | Next.js API Routes |
| 检测引擎 | 自研文本特征分析算法 |

## 📊 检测算法说明

### 重复率检测
1. **段落级分析**：使用 n-gram (n=3) Jaccard 相似度检测段落间自我重复
2. **句式模式匹配**：检测常见学术句式模板的使用程度
3. **编辑距离**：归一化编辑距离计算文本相似度

### AI 生成检测
基于 6 个维度的综合评分：
- **词汇丰富度** (TTR)：AI 文本往往词汇重复度较高
- **句长方差**：AI 文本句长分布过于均匀
- **连接词密度**：AI 倾向于过度使用连接词
- **标点规律性**：AI 文本标点使用过于规律
- **重复模式**：句首和句式结构的重复程度
- **复杂度一致性**：各句复杂度的一致程度

## 📝 使用说明

1. **输入文本**：粘贴论文内容或上传 .txt 文件
2. **查重检测**：点击「开始检测」查看重复率和 AI 生成率
3. **智能降重**：选择改写策略和强度，点击「开始降重改写」
4. **导出结果**：复制或下载改写后的文本

## ⚠️ 免责声明

- 本工具检测结果**仅供参考**，不构成学术建议
- 重复率和 AI 率的计算基于文本特征分析，与商业查重系统(知网、维普等)的检测逻辑不同
- 建议将本工具作为辅助手段，最终以学校/期刊指定的查重系统为准

## 📄 License

MIT License

## 🤝 贡献

欢迎提交 Issue 和 Pull Request！

---

**由 ❤️ 构建** · Next.js + React + TypeScript + TailwindCSS
