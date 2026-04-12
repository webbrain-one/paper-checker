'use client';

import { useState, useRef } from 'react';
import {
  shanxiUniversityFormat,
  defaultCustomFormat,
  ThesisFormat,
  parseThesisStructure,
  downloadThesis,
} from '@/lib/thesis-formatter';

interface ThesisFormatterProps {
  inputText: string;
}

// 字号选项
const fontSizes = [
  { value: 8, label: '八号 (8pt)' },
  { value: 9, label: '九号 (9pt)' },
  { value: 10, label: '十号 (10pt)' },
  { value: 10.5, label: '五号 (10.5pt)' },
  { value: 12, label: '小四 (12pt)' },
  { value: 14, label: '四号 (14pt)' },
  { value: 15, label: '小三 (15pt)' },
  { value: 16, label: '三号 (16pt)' },
  { value: 18, label: '小二 (18pt)' },
  { value: 22, label: '二号 (22pt)' },
  { value: 24, label: '小一 (24pt)' },
  { value: 26, label: '一号 (26pt)' },
];

// 字体选项
const fontFamilies = [
  { value: '宋体', label: '宋体 (Song Ti)' },
  { value: '黑体', label: '黑体 (Hei Ti)' },
  { value: '楷体', label: '楷体 (Kai Ti)' },
  { value: '仿宋', label: '仿宋 (Fang Song)' },
  { value: '仿宋_GB2312', label: '仿宋GB2312' },
  { value: 'Times New Roman', label: 'Times New Roman' },
  { value: 'Arial', label: 'Arial' },
];

export default function ThesisFormatter({ inputText }: ThesisFormatterProps) {
  const [selectedTemplate, setSelectedTemplate] = useState<'shanxi' | 'custom'>('shanxi');
  const [customFormat, setCustomFormat] = useState<ThesisFormat>(defaultCustomFormat);
  const [isProcessing, setIsProcessing] = useState(false);
  const [fileName, setFileName] = useState('');
  const [documentText, setDocumentText] = useState('');
  const [showCustomizer, setShowCustomizer] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setFileName(file.name);

    try {
      const mammoth = await import('mammoth');
      const arrayBuffer = await file.arrayBuffer();
      const result = await mammoth.extractRawText({ arrayBuffer });
      setDocumentText(result.value);
    } catch (error) {
      alert('文件读取失败，请确保是 .docx 格式');
    }
  };

  const handleFormat = async () => {
    const text = documentText || inputText;
    if (!text || text.length < 50) {
      alert('请先上传论文或输入内容（至少50字）');
      return;
    }

    setIsProcessing(true);

    try {
      const format = selectedTemplate === 'shanxi' ? shanxiUniversityFormat : customFormat;
      const thesis = parseThesisStructure(text);
      await downloadThesis(thesis, format);
    } catch (error) {
      console.error('格式化失败:', error);
      alert('格式化失败，请检查输入内容');
    } finally {
      setIsProcessing(false);
    }
  };

  const updateCustomField = (path: string, value: any) => {
    const newFormat = JSON.parse(JSON.stringify(customFormat));
    const keys = path.split('.');
    let obj: any = newFormat;
    for (let i = 0; i < keys.length - 1; i++) {
      obj = obj[keys[i]];
    }
    obj[keys[keys.length - 1]] = value;
    setCustomFormat(newFormat);
  };

  return (
    <div className="card">
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-lg font-semibold text-gray-800">📑 毕业论文格式化</h2>
        <span className="badge bg-purple-100 text-purple-700">一键生成格式完美论文</span>
      </div>

      {/* 上传论文 */}
      <div className="mb-6">
        <label className="block text-sm font-medium text-gray-700 mb-3">
          📄 第一步：上传或粘贴论文
        </label>
        <div className="flex gap-2 mb-2">
          <label className="btn-secondary text-sm py-2 px-4 cursor-pointer flex items-center gap-2">
            📁 上传 Word 文件
            <input
              ref={fileInputRef}
              type="file"
              accept=".docx"
              onChange={handleFileUpload}
              className="hidden"
            />
          </label>
          {fileName && (
            <span className="text-sm text-blue-500 bg-blue-50 px-3 py-2 rounded-lg">
              ✅ {fileName}
            </span>
          )}
        </div>
        <p className="text-xs text-gray-400">
          支持 .docx 格式 | 也可在左侧输入框直接粘贴论文内容
        </p>
      </div>

      {/* 选择模板 */}
      <div className="mb-6">
        <label className="block text-sm font-medium text-gray-700 mb-3">
          📋 第二步：选择格式模板
        </label>
        <div className="grid grid-cols-2 gap-4">
          <button
            onClick={() => {
              setSelectedTemplate('shanxi');
              setShowCustomizer(false);
            }}
            className={`p-4 rounded-xl border-2 text-left transition-all ${
              selectedTemplate === 'shanxi'
                ? 'border-blue-500 bg-blue-50'
                : 'border-gray-200 hover:border-gray-300'
            }`}
          >
            <div className="font-medium text-gray-800">📋 山西大学格式</div>
            <div className="text-xs text-gray-500 mt-2 space-y-1">
              <p>• 化学化工学院本科毕业论文模板</p>
              <p>• 封面 + 中英文摘要 + 正文 + 参考文献 + 致谢</p>
              <p>• 自动识别文档结构</p>
            </div>
          </button>

          <button
            onClick={() => {
              setSelectedTemplate('custom');
              setShowCustomizer(true);
            }}
            className={`p-4 rounded-xl border-2 text-left transition-all ${
              selectedTemplate === 'custom'
                ? 'border-blue-500 bg-blue-50'
                : 'border-gray-200 hover:border-gray-300'
            }`}
          >
            <div className="font-medium text-gray-800">⚙️ 自定义格式</div>
            <div className="text-xs text-gray-500 mt-2 space-y-1">
              <p>• 自行设置各项格式参数</p>
              <p>• 字体、字号、行距、页边距等</p>
              <p>• 适用于其他学校或特殊要求</p>
            </div>
          </button>
        </div>
      </div>

      {/* 山西大学格式说明 */}
      {selectedTemplate === 'shanxi' && (
        <div className="mb-6 p-4 bg-blue-50 rounded-xl">
          <h4 className="text-sm font-medium text-blue-800 mb-2">📖 山西大学格式参数</h4>
          <div className="text-xs text-blue-700 grid grid-cols-2 gap-2">
            <div>
              <p className="font-medium">页面设置</p>
              <p>• 纸张：A4 (21×29.7cm)</p>
              <p>• 页边距：上2.5 下2.5 内2.5 外2.0 cm</p>
            </div>
            <div>
              <p className="font-medium">正文字体</p>
              <p>• 中文：宋体 五号 (10.5pt)</p>
              <p>• 英文：Times New Roman 五号</p>
              <p>• 行距：1.5倍</p>
            </div>
            <div>
              <p className="font-medium">标题格式</p>
              <p>• 一级标题：黑体 五号 加粗</p>
              <p>• 二级标题：楷体 五号 加粗</p>
            </div>
            <div>
              <p className="font-medium">摘要格式</p>
              <p>• 中文摘要标题：黑体 二号</p>
              <p>• 英文标题：Times New Roman 四号</p>
              <p>• 关键词：黑体标注 + 内容</p>
            </div>
          </div>
        </div>
      )}

      {/* 自定义格式设置 */}
      {selectedTemplate === 'custom' && showCustomizer && (
        <div className="mb-6 p-4 bg-gray-50 rounded-xl space-y-6">
          <h4 className="text-sm font-medium text-gray-700 mb-4">⚙️ 自定义格式参数</h4>

          {/* 页面设置 */}
          <div>
            <h5 className="text-xs font-medium text-gray-600 mb-2 flex items-center gap-1">
              📐 页面设置 <span className="text-gray-400">（纸张大小和页边距）</span>
            </h5>
            <div className="grid grid-cols-2 md:grid-cols-6 gap-3">
              <div>
                <label className="text-xs text-gray-500">纸张宽度 (cm)</label>
                <input
                  type="number"
                  value={customFormat.page.width}
                  onChange={(e) => updateCustomField('page.width', Number(e.target.value))}
                  className="w-full mt-1 p-2 border rounded text-sm"
                  step="0.1"
                />
              </div>
              <div>
                <label className="text-xs text-gray-500">纸张高度 (cm)</label>
                <input
                  type="number"
                  value={customFormat.page.height}
                  onChange={(e) => updateCustomField('page.height', Number(e.target.value))}
                  className="w-full mt-1 p-2 border rounded text-sm"
                  step="0.1"
                />
              </div>
              <div>
                <label className="text-xs text-gray-500">上边距 (cm)</label>
                <input
                  type="number"
                  value={customFormat.page.marginTop}
                  onChange={(e) => updateCustomField('page.marginTop', Number(e.target.value))}
                  className="w-full mt-1 p-2 border rounded text-sm"
                  step="0.1"
                />
              </div>
              <div>
                <label className="text-xs text-gray-500">下边距 (cm)</label>
                <input
                  type="number"
                  value={customFormat.page.marginBottom}
                  onChange={(e) => updateCustomField('page.marginBottom', Number(e.target.value))}
                  className="w-full mt-1 p-2 border rounded text-sm"
                  step="0.1"
                />
              </div>
              <div>
                <label className="text-xs text-gray-500">左边距 (cm)</label>
                <input
                  type="number"
                  value={customFormat.page.marginLeft}
                  onChange={(e) => updateCustomField('page.marginLeft', Number(e.target.value))}
                  className="w-full mt-1 p-2 border rounded text-sm"
                  step="0.1"
                />
              </div>
              <div>
                <label className="text-xs text-gray-500">右边距 (cm)</label>
                <input
                  type="number"
                  value={customFormat.page.marginRight}
                  onChange={(e) => updateCustomField('page.marginRight', Number(e.target.value))}
                  className="w-full mt-1 p-2 border rounded text-sm"
                  step="0.1"
                />
              </div>
            </div>
          </div>

          {/* 正文格式 */}
          <div>
            <h5 className="text-xs font-medium text-gray-600 mb-2 flex items-center gap-1">
              📝 正文格式 <span className="text-gray-400">（主体文字的字体、字号、行距）</span>
            </h5>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <div>
                <label className="text-xs text-gray-500">中文字体</label>
                <select
                  value={customFormat.body.fontFamily}
                  onChange={(e) => updateCustomField('body.fontFamily', e.target.value)}
                  className="w-full mt-1 p-2 border rounded text-sm"
                >
                  {fontFamilies.map(f => (
                    <option key={f.value} value={f.value}>{f.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs text-gray-500">正文字号</label>
                <select
                  value={customFormat.body.fontSize}
                  onChange={(e) => updateCustomField('body.fontSize', Number(e.target.value))}
                  className="w-full mt-1 p-2 border rounded text-sm"
                >
                  {fontSizes.map(f => (
                    <option key={f.value} value={f.value}>{f.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs text-gray-500">行距 (倍)</label>
                <input
                  type="number"
                  value={customFormat.body.lineSpacing}
                  onChange={(e) => updateCustomField('body.lineSpacing', Number(e.target.value))}
                  className="w-full mt-1 p-2 border rounded text-sm"
                  min="1"
                  max="3"
                  step="0.25"
                />
              </div>
              <div>
                <label className="text-xs text-gray-500">英文/数字字体</label>
                <select
                  value={customFormat.body.englishFont}
                  onChange={(e) => updateCustomField('body.englishFont', e.target.value)}
                  className="w-full mt-1 p-2 border rounded text-sm"
                >
                  <option value="Times New Roman">Times New Roman</option>
                  <option value="Arial">Arial</option>
                </select>
              </div>
            </div>
          </div>

          {/* 一级标题格式 */}
          <div>
            <h5 className="text-xs font-medium text-gray-600 mb-2 flex items-center gap-1">
              📌 一级标题格式 <span className="text-gray-400">（如：1. 引言、2. 实验部分）</span>
            </h5>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <div>
                <label className="text-xs text-gray-500">标题字体</label>
                <select
                  value={customFormat.headings.h1.fontFamily}
                  onChange={(e) => updateCustomField('headings.h1.fontFamily', e.target.value)}
                  className="w-full mt-1 p-2 border rounded text-sm"
                >
                  {fontFamilies.map(f => (
                    <option key={f.value} value={f.value}>{f.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs text-gray-500">标题字号</label>
                <select
                  value={customFormat.headings.h1.fontSize}
                  onChange={(e) => updateCustomField('headings.h1.fontSize', Number(e.target.value))}
                  className="w-full mt-1 p-2 border rounded text-sm"
                >
                  {fontSizes.map(f => (
                    <option key={f.value} value={f.value}>{f.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs text-gray-500">段前间距 (行)</label>
                <input
                  type="number"
                  value={customFormat.headings.h1.spacingBefore}
                  onChange={(e) => updateCustomField('headings.h1.spacingBefore', Number(e.target.value))}
                  className="w-full mt-1 p-2 border rounded text-sm"
                  min="0"
                  max="5"
                />
              </div>
              <div>
                <label className="text-xs text-gray-500">段后间距 (行)</label>
                <input
                  type="number"
                  value={customFormat.headings.h1.spacingAfter}
                  onChange={(e) => updateCustomField('headings.h1.spacingAfter', Number(e.target.value))}
                  className="w-full mt-1 p-2 border rounded text-sm"
                  min="0"
                  max="5"
                />
              </div>
            </div>
          </div>

          {/* 二级标题格式 */}
          <div>
            <h5 className="text-xs font-medium text-gray-600 mb-2 flex items-center gap-1">
              📌 二级标题格式 <span className="text-gray-400">（如：2.1 试剂与仪器）</span>
            </h5>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <div>
                <label className="text-xs text-gray-500">标题字体</label>
                <select
                  value={customFormat.headings.h2.fontFamily}
                  onChange={(e) => updateCustomField('headings.h2.fontFamily', e.target.value)}
                  className="w-full mt-1 p-2 border rounded text-sm"
                >
                  {fontFamilies.map(f => (
                    <option key={f.value} value={f.value}>{f.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs text-gray-500">标题字号</label>
                <select
                  value={customFormat.headings.h2.fontSize}
                  onChange={(e) => updateCustomField('headings.h2.fontSize', Number(e.target.value))}
                  className="w-full mt-1 p-2 border rounded text-sm"
                >
                  {fontSizes.map(f => (
                    <option key={f.value} value={f.value}>{f.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs text-gray-500">段前间距 (行)</label>
                <input
                  type="number"
                  value={customFormat.headings.h2.spacingBefore}
                  onChange={(e) => updateCustomField('headings.h2.spacingBefore', Number(e.target.value))}
                  className="w-full mt-1 p-2 border rounded text-sm"
                  min="0"
                  max="5"
                />
              </div>
              <div>
                <label className="text-xs text-gray-500">段后间距 (行)</label>
                <input
                  type="number"
                  value={customFormat.headings.h2.spacingAfter}
                  onChange={(e) => updateCustomField('headings.h2.spacingAfter', Number(e.target.value))}
                  className="w-full mt-1 p-2 border rounded text-sm"
                  min="0"
                  max="5"
                />
              </div>
            </div>
          </div>

          {/* 摘要格式 */}
          <div>
            <h5 className="text-xs font-medium text-gray-600 mb-2 flex items-center gap-1">
              📑 摘要格式 <span className="text-gray-400">（中文摘要和英文摘要）</span>
            </h5>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <div>
                <label className="text-xs text-gray-500">中文摘要字体</label>
                <select
                  value={customFormat.abstract.chineseAbstract.fontFamily}
                  onChange={(e) => updateCustomField('abstract.chineseAbstract.fontFamily', e.target.value)}
                  className="w-full mt-1 p-2 border rounded text-sm"
                >
                  {fontFamilies.map(f => (
                    <option key={f.value} value={f.value}>{f.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs text-gray-500">中文字号</label>
                <select
                  value={customFormat.abstract.chineseAbstract.fontSize}
                  onChange={(e) => updateCustomField('abstract.chineseAbstract.fontSize', Number(e.target.value))}
                  className="w-full mt-1 p-2 border rounded text-sm"
                >
                  {fontSizes.map(f => (
                    <option key={f.value} value={f.value}>{f.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs text-gray-500">英文摘要字体</label>
                <select
                  value={customFormat.abstract.englishAbstract.fontFamily}
                  onChange={(e) => updateCustomField('abstract.englishAbstract.fontFamily', e.target.value)}
                  className="w-full mt-1 p-2 border rounded text-sm"
                >
                  <option value="Times New Roman">Times New Roman</option>
                  <option value="Arial">Arial</option>
                </select>
              </div>
              <div>
                <label className="text-xs text-gray-500">英文字号</label>
                <select
                  value={customFormat.abstract.englishAbstract.fontSize}
                  onChange={(e) => updateCustomField('abstract.englishAbstract.fontSize', Number(e.target.value))}
                  className="w-full mt-1 p-2 border rounded text-sm"
                >
                  {fontSizes.map(f => (
                    <option key={f.value} value={f.value}>{f.label}</option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* 参考文献格式 */}
          <div>
            <h5 className="text-xs font-medium text-gray-600 mb-2 flex items-center gap-1">
              📚 参考文献格式 <span className="text-gray-400">（参考文献标题和条目）</span>
            </h5>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <div>
                <label className="text-xs text-gray-500">标题字体</label>
                <select
                  value={customFormat.references.titleFont}
                  onChange={(e) => updateCustomField('references.titleFont', e.target.value)}
                  className="w-full mt-1 p-2 border rounded text-sm"
                >
                  {fontFamilies.map(f => (
                    <option key={f.value} value={f.value}>{f.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs text-gray-500">标题字号</label>
                <select
                  value={customFormat.references.titleSize}
                  onChange={(e) => updateCustomField('references.titleSize', Number(e.target.value))}
                  className="w-full mt-1 p-2 border rounded text-sm"
                >
                  {fontSizes.map(f => (
                    <option key={f.value} value={f.value}>{f.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs text-gray-500">条目字体</label>
                <select
                  value={customFormat.references.contentFont}
                  onChange={(e) => updateCustomField('references.contentFont', e.target.value)}
                  className="w-full mt-1 p-2 border rounded text-sm"
                >
                  {fontFamilies.map(f => (
                    <option key={f.value} value={f.value}>{f.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs text-gray-500">条目字号</label>
                <select
                  value={customFormat.references.contentSize}
                  onChange={(e) => updateCustomField('references.contentSize', Number(e.target.value))}
                  className="w-full mt-1 p-2 border rounded text-sm"
                >
                  {fontSizes.map(f => (
                    <option key={f.value} value={f.value}>{f.label}</option>
                  ))}
                </select>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 生成按钮 */}
      <button
        onClick={handleFormat}
        disabled={isProcessing || (!documentText && !inputText)}
        className="w-full bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600 text-white font-medium py-3 px-6 rounded-lg transition-all duration-200 shadow-md hover:shadow-lg disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
      >
        {isProcessing ? (
          <>
            <svg className="animate-spin h-5 w-5" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
            </svg>
            生成中...
          </>
        ) : (
          <>📥 第三步：生成格式化论文</>
        )}
      </button>

      {/* 使用说明 */}
      <div className="mt-6 p-4 bg-gray-50 rounded-xl">
        <h4 className="text-sm font-medium text-gray-700 mb-2">💡 使用说明</h4>
        <ol className="text-xs text-gray-600 space-y-1 list-decimal list-inside">
          <li>上传您的毕业论文 Word 文件（.docx 格式）或在左侧粘贴论文内容</li>
          <li>选择「山西大学格式」使用预设模板，或选择「自定义格式」自行设置</li>
          <li>点击「生成格式化论文」按钮</li>
          <li>下载格式完美的 Word 文档</li>
        </ol>
        <p className="text-xs text-gray-400 mt-2">
          ⚠️ 系统会自动识别标题、摘要、正文、参考文献等结构，并按选定格式重新排版。
          建议下载后检查一遍，确保格式完全符合要求。
        </p>
      </div>
    </div>
  );
}
