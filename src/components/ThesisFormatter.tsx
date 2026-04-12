'use client';

import { useState, useRef } from 'react';
import {
  shanxiFormat,
  defaultCustomFormat,
  FormatConfig,
  downloadFormattedThesis,
} from '@/lib/thesis-formatter';

interface ThesisFormatterProps {
  inputText: string;
}

// 字号选项（半点单位）
const fontSizes = [
  { value: 21, label: '五号 (10.5pt)' },
  { value: 24, label: '小四 (12pt)' },
  { value: 28, label: '四号 (14pt)' },
  { value: 32, label: '三号 (16pt)' },
];

// 字体选项
const fontFamilies = [
  { value: '宋体', label: '宋体' },
  { value: '黑体', label: '黑体' },
  { value: '楷体', label: '楷体' },
  { value: '仿宋', label: '仿宋' },
  { value: 'Times New Roman', label: 'Times New Roman' },
];

// 行距选项
const lineSpacings = [
  { value: 240, label: '单倍行距' },
  { value: 300, label: '1.25倍' },
  { value: 360, label: '1.5倍' },
  { value: 480, label: '双倍行距' },
];

export default function ThesisFormatter({ inputText }: ThesisFormatterProps) {
  const [selectedTemplate, setSelectedTemplate] = useState<'shanxi' | 'custom'>('shanxi');
  const [customFormat, setCustomFormat] = useState<FormatConfig>(defaultCustomFormat);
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
      const config = selectedTemplate === 'shanxi' ? shanxiFormat : customFormat;
      await downloadFormattedThesis(selectedFile, config);
    } catch (error) {
      console.error('格式化失败:', error);
      alert('格式化失败：' + (error as Error).message);
    } finally {
      setIsProcessing(false);
    }
  };

  const updateCustomField = (field: keyof FormatConfig, value: any) => {
    setCustomFormat(prev => ({ ...prev, [field]: value }));
  };

  return (
    <div className="card">
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-lg font-semibold text-gray-800">📑 毕业论文格式化</h2>
        <span className="badge bg-green-100 text-green-700">OpenXML 直接处理</span>
      </div>

      {/* 核心说明 */}
      <div className="mb-6 p-4 bg-green-50 rounded-xl border border-green-200">
        <h4 className="text-sm font-medium text-green-800 mb-2">✅ 正确方案：直接操作 OpenXML</h4>
        <ul className="text-xs text-green-700 space-y-1 list-disc list-inside">
          <li>✅ 保留原论文所有内容，不删除任何文字</li>
          <li>✅ 保留图片、校徽、表格</li>
          <li>✅ 保留 section、页码、页眉页脚</li>
          <li>✅ 保留 run 级格式（加粗、下划线等）</li>
          <li>✅ 只修改字体、字号、行距、页边距</li>
        </ul>
        <p className="text-xs text-green-600 mt-2 font-medium">
          不再重新生成文档，直接修改原论文的 XML 样式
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
          支持 .docx 格式 | 文件在本地处理，不上传服务器
        </p>
      </div>

      {/* 选择模板 */}
      <div className="mb-6">
        <label className="block text-sm font-medium text-gray-700 mb-3">
          📋 第二步：选择格式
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
            <div className="text-xs text-gray-500 mt-2">
              <p>宋体五号 + 1.5倍行距</p>
              <p>一级标题：黑体五号加粗</p>
              <p>二级标题：楷体五号加粗</p>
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
            <div className="text-xs text-gray-500 mt-2">
              <p>自行设置字体、字号</p>
              <p>自行设置行距、页边距</p>
              <p>适用于其他学校</p>
            </div>
          </button>
        </div>
      </div>

      {/* 自定义格式设置 */}
      {selectedTemplate === 'custom' && (
        <div className="mb-6 p-4 bg-gray-50 rounded-xl space-y-4">
          <h4 className="text-sm font-medium text-gray-700">⚙️ 自定义参数</h4>

          {/* 正文格式 */}
          <div>
            <p className="text-xs text-gray-500 mb-2">📝 正文格式</p>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
              <div>
                <label className="text-xs text-gray-400">中文字体</label>
                <select
                  value={customFormat.bodyChineseFont}
                  onChange={(e) => updateCustomField('bodyChineseFont', e.target.value)}
                  className="w-full mt-1 p-2 border rounded text-sm"
                >
                  {fontFamilies.map(f => (
                    <option key={f.value} value={f.value}>{f.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs text-gray-400">英文字体</label>
                <select
                  value={customFormat.bodyEnglishFont}
                  onChange={(e) => updateCustomField('bodyEnglishFont', e.target.value)}
                  className="w-full mt-1 p-2 border rounded text-sm"
                >
                  <option value="Times New Roman">Times New Roman</option>
                  <option value="Arial">Arial</option>
                </select>
              </div>
              <div>
                <label className="text-xs text-gray-400">字号</label>
                <select
                  value={customFormat.bodyFontSize}
                  onChange={(e) => updateCustomField('bodyFontSize', Number(e.target.value))}
                  className="w-full mt-1 p-2 border rounded text-sm"
                >
                  {fontSizes.map(f => (
                    <option key={f.value} value={f.value}>{f.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs text-gray-400">行距</label>
                <select
                  value={customFormat.bodyLineSpacing}
                  onChange={(e) => updateCustomField('bodyLineSpacing', Number(e.target.value))}
                  className="w-full mt-1 p-2 border rounded text-sm"
                >
                  {lineSpacings.map(f => (
                    <option key={f.value} value={f.value}>{f.label}</option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* 一级标题 */}
          <div>
            <p className="text-xs text-gray-500 mb-2">📌 一级标题 (如：1. 引言)</p>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
              <div>
                <label className="text-xs text-gray-400">中文字体</label>
                <select
                  value={customFormat.h1ChineseFont}
                  onChange={(e) => updateCustomField('h1ChineseFont', e.target.value)}
                  className="w-full mt-1 p-2 border rounded text-sm"
                >
                  {fontFamilies.map(f => (
                    <option key={f.value} value={f.value}>{f.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs text-gray-400">字号</label>
                <select
                  value={customFormat.h1FontSize}
                  onChange={(e) => updateCustomField('h1FontSize', Number(e.target.value))}
                  className="w-full mt-1 p-2 border rounded text-sm"
                >
                  {fontSizes.map(f => (
                    <option key={f.value} value={f.value}>{f.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs text-gray-400">加粗</label>
                <select
                  value={customFormat.h1Bold ? 'true' : 'false'}
                  onChange={(e) => updateCustomField('h1Bold', e.target.value === 'true')}
                  className="w-full mt-1 p-2 border rounded text-sm"
                >
                  <option value="true">是</option>
                  <option value="false">否</option>
                </select>
              </div>
            </div>
          </div>

          {/* 二级标题 */}
          <div>
            <p className="text-xs text-gray-500 mb-2">📌 二级标题 (如：2.1 试剂与仪器)</p>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
              <div>
                <label className="text-xs text-gray-400">中文字体</label>
                <select
                  value={customFormat.h2ChineseFont}
                  onChange={(e) => updateCustomField('h2ChineseFont', e.target.value)}
                  className="w-full mt-1 p-2 border rounded text-sm"
                >
                  {fontFamilies.map(f => (
                    <option key={f.value} value={f.value}>{f.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs text-gray-400">字号</label>
                <select
                  value={customFormat.h2FontSize}
                  onChange={(e) => updateCustomField('h2FontSize', Number(e.target.value))}
                  className="w-full mt-1 p-2 border rounded text-sm"
                >
                  {fontSizes.map(f => (
                    <option key={f.value} value={f.value}>{f.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs text-gray-400">加粗</label>
                <select
                  value={customFormat.h2Bold ? 'true' : 'false'}
                  onChange={(e) => updateCustomField('h2Bold', e.target.value === 'true')}
                  className="w-full mt-1 p-2 border rounded text-sm"
                >
                  <option value="true">是</option>
                  <option value="false">否</option>
                </select>
              </div>
            </div>
          </div>

          {/* 页边距 */}
          <div>
            <p className="text-xs text-gray-500 mb-2">📐 页边距 (cm)</p>
            <div className="grid grid-cols-4 gap-2">
              {[
                { key: 'marginTop', label: '上', default: 2.54 },
                { key: 'marginBottom', label: '下', default: 2.54 },
                { key: 'marginLeft', label: '左', default: 3.17 },
                { key: 'marginRight', label: '右', default: 3.17 },
              ].map(({ key, label, default: def }) => (
                <div key={key}>
                  <label className="text-xs text-gray-400">{label}</label>
                  <input
                    type="number"
                    value={((customFormat as any)[key] / 567).toFixed(2)}
                    onChange={(e) => updateCustomField(key as keyof FormatConfig, Math.round(Number(e.target.value) * 567))}
                    className="w-full mt-1 p-2 border rounded text-sm"
                    step="0.1"
                  />
                </div>
              ))}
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
            处理中...
          </>
        ) : (
          <>📥 第三步：生成格式化论文</>
        )}
      </button>

      {/* 技术说明 */}
      <div className="mt-6 p-4 bg-gray-50 rounded-xl">
        <h4 className="text-sm font-medium text-gray-700 mb-2">🔧 技术说明</h4>
        <ul className="text-xs text-gray-600 space-y-1 list-disc list-inside">
          <li>使用 JSZip 直接读取 .docx（ZIP 压缩包）</li>
          <li>修改 styles.xml 中的默认字体和字号</li>
          <li>修改 document.xml 中的段落行距</li>
          <li>保留所有其他 XML 文件（图片、页眉页脚等）</li>
          <li>文件在浏览器本地处理，不上传服务器</li>
        </ul>
      </div>
    </div>
  );
}
