'use client';

import { useState, useRef } from 'react';
import {
  shanxiTemplateStyles,
  defaultCustomStyles,
  TemplateStyles,
  formatAndDownload,
} from '@/lib/thesis-formatter';

interface ThesisFormatterProps {
  inputText: string;
}

export default function ThesisFormatter({ inputText }: ThesisFormatterProps) {
  const [selectedTemplate, setSelectedTemplate] = useState<'shanxi' | 'custom'>('shanxi');
  const [isProcessing, setIsProcessing] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setSelectedFile(file);
    }
  };

  const handleFormat = async () => {
    if (!selectedFile) {
      alert('请先上传 Word 文件');
      return;
    }

    setIsProcessing(true);

    try {
      const styles = selectedTemplate === 'shanxi' ? shanxiTemplateStyles : defaultCustomStyles;
      await formatAndDownload(selectedFile, styles);
    } catch (error) {
      console.error('格式化失败:', error);
      alert('格式化失败：' + (error as Error).message);
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="card">
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-lg font-semibold text-gray-800">📑 毕业论文格式化</h2>
        <span className="badge bg-green-100 text-green-700">语义解析 + 模板渲染</span>
      </div>

      {/* 架构说明 */}
      <div className="mb-6 p-4 bg-green-50 rounded-xl border border-green-200">
        <h4 className="text-sm font-medium text-green-800 mb-2">✅ 正确架构 v4</h4>
        <div className="text-xs text-green-700 space-y-1">
          <p>1️⃣ 解析原论文 → 语义结构 JSON（封面/摘要/章节/参考文献）</p>
          <p>2️⃣ 读取模板样式规则（不含示例文本）</p>
          <p>3️⃣ 封面字段独立渲染，正文按标题层级套样式</p>
          <p>4️⃣ 生成完整 DOCX（含 section/页码/页眉页脚）</p>
        </div>
        <p className="text-xs text-green-600 mt-2 font-medium">
          模板规则和示例文本彻底分离，不会混入"张某某/XXX"等示例内容
        </p>
      </div>

      {/* 上传论文 */}
      <div className="mb-6">
        <label className="block text-sm font-medium text-gray-700 mb-3">
          📄 第一步：上传论文
        </label>
        <div className="flex gap-2 mb-2">
          <label className="btn-secondary text-sm py-2 px-4 cursor-pointer flex items-center gap-2">
            📁 选择 Word 文件
            <input
              ref={fileInputRef}
              type="file"
              accept=".docx"
              onChange={handleFileSelect}
              className="hidden"
            />
          </label>
          {selectedFile && (
            <span className="text-sm text-green-600 bg-green-50 px-3 py-2 rounded-lg">
              ✅ {selectedFile.name}
            </span>
          )}
        </div>
        <p className="text-xs text-gray-400">
          支持 .docx 格式 | 自动识别封面/摘要/章节/参考文献结构
        </p>
      </div>

      {/* 选择模板 */}
      <div className="mb-6">
        <label className="block text-sm font-medium text-gray-700 mb-3">
          📋 第二步：选择模板样式
        </label>
        <div className="grid grid-cols-2 gap-4">
          <button
            onClick={() => setSelectedTemplate('shanxi')}
            className={`p-4 rounded-xl border-2 text-left transition-all ${
              selectedTemplate === 'shanxi'
                ? 'border-blue-500 bg-blue-50'
                : 'border-gray-200 hover:border-gray-300'
            }`}
          >
            <div className="font-medium text-gray-800">📋 山西大学格式</div>
            <div className="text-xs text-gray-500 mt-2 space-y-1">
              <p>• 严格按化学化工学院模板</p>
              <p>• 只继承样式规则，不继承示例文本</p>
              <p>• 封面/摘要/正文/参考文献/致谢</p>
            </div>
          </button>

          <button
            onClick={() => setSelectedTemplate('custom')}
            className={`p-4 rounded-xl border-2 text-left transition-all ${
              selectedTemplate === 'custom'
                ? 'border-blue-500 bg-blue-50'
                : 'border-gray-200 hover:border-gray-300'
            }`}
          >
            <div className="font-medium text-gray-800">⚙️ 自定义格式</div>
            <div className="text-xs text-gray-500 mt-2 space-y-1">
              <p>• 通用本科论文格式</p>
              <p>• 适用于其他学校</p>
              <p>• 可自行调整参数</p>
            </div>
          </button>
        </div>
      </div>

      {/* 山西大学格式说明 */}
      {selectedTemplate === 'shanxi' && (
        <div className="mb-6 p-4 bg-blue-50 rounded-xl">
          <h4 className="text-sm font-medium text-blue-800 mb-2">📖 山西大学样式规则</h4>
          <div className="text-xs text-blue-700 grid grid-cols-2 gap-3">
            <div>
              <p className="font-medium">📄 页面</p>
              <p>• A4，内侧2.5cm，外侧2.0cm</p>
              <p>• 上下各2.5cm</p>
            </div>
            <div>
              <p className="font-medium">📝 正文</p>
              <p>• 宋体五号 (10.5pt)</p>
              <p>• 1.5倍行距，首行缩进</p>
            </div>
            <div>
              <p className="font-medium">📌 标题</p>
              <p>• 一级：黑体五号加粗</p>
              <p>• 二级：楷体五号加粗</p>
            </div>
            <div>
              <p className="font-medium">📑 摘要</p>
              <p>• 中文：楷体五号</p>
              <p>• 英文：Times New Roman</p>
            </div>
          </div>
        </div>
      )}

      {/* 生成按钮 */}
      <button
        onClick={handleFormat}
        disabled={isProcessing || !selectedFile}
        className="w-full bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600 text-white font-medium py-3 px-6 rounded-lg transition-all duration-200 shadow-md hover:shadow-lg disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
      >
        {isProcessing ? (
          <>
            <svg className="animate-spin h-5 w-5" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
            </svg>
            解析并渲染中...
          </>
        ) : (
          <>📥 第三步：生成格式化论文</>
        )}
      </button>

      {/* 技术说明 */}
      <div className="mt-6 p-4 bg-gray-50 rounded-xl">
        <h4 className="text-sm font-medium text-gray-700 mb-2">🔧 处理流程</h4>
        <ol className="text-xs text-gray-600 space-y-1 list-decimal list-inside">
          <li>用 JSZip 解压原论文 .docx</li>
          <li>解析 document.xml 提取段落文本和格式</li>
          <li>识别封面字段（题目/姓名/学院等）</li>
          <li>识别摘要、章节、参考文献、致谢</li>
          <li>生成语义结构 JSON</li>
          <li>读取模板样式规则（不含示例文本）</li>
          <li>按样式规则渲染新文档</li>
          <li>打包为 .docx 下载</li>
        </ol>
        <p className="text-xs text-gray-400 mt-2">
          ⚠️ 模板规则和示例文本完全分离，不会混入模板示例内容
        </p>
      </div>
    </div>
  );
}
