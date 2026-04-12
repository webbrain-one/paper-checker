'use client';

import { useState, useRef } from 'react';
import { formatPresets, ThesisFormat, parseDocumentStructure, exportToBlob } from '@/lib/thesis-formatter';

interface ThesisFormatterProps {
  inputText: string;
}

export default function ThesisFormatter({ inputText }: ThesisFormatterProps) {
  const [selectedPreset, setSelectedPreset] = useState<string>('general-cn');
  const [customFormat, setCustomFormat] = useState<ThesisFormat | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [fileName, setFileName] = useState('');
  const [showCustomizer, setShowCustomizer] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [documentText, setDocumentText] = useState('');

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
    if (!text || text.length < 100) {
      alert('请先上传论文或输入内容（至少100字）');
      return;
    }

    setIsProcessing(true);

    try {
      const format = customFormat || formatPresets[selectedPreset];
      const parsed = parseDocumentStructure(text);
      const blob = await exportToBlob(parsed, format);
      
      // 下载文件
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${parsed.title || '论文'}_格式化.docx`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      console.error('格式化失败:', error);
      alert('格式化失败，请检查输入内容');
    } finally {
      setIsProcessing(false);
    }
  };

  const updateCustomFormat = (path: string, value: any) => {
    if (!customFormat) {
      setCustomFormat(JSON.parse(JSON.stringify(formatPresets[selectedPreset])));
    }
    
    const format = customFormat || JSON.parse(JSON.stringify(formatPresets[selectedPreset]));
    const keys = path.split('.');
    let obj: any = format;
    
    for (let i = 0; i < keys.length - 1; i++) {
      obj = obj[keys[i]];
    }
    obj[keys[keys.length - 1]] = value;
    
    setCustomFormat({ ...format });
  };

  const currentFormat = customFormat || formatPresets[selectedPreset];

  return (
    <div className="card">
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-lg font-semibold text-gray-800">📑 论文格式化</h2>
        <span className="badge bg-purple-100 text-purple-700">自动生成格式完美论文</span>
      </div>

      {/* 上传论文 */}
      <div className="mb-6">
        <label className="block text-sm font-medium text-gray-700 mb-3">
          📄 上传论文
        </label>
        <div className="flex gap-2">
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
        <p className="text-xs text-gray-400 mt-2">
          支持 .docx 格式，上传后系统将自动识别文档结构并按选定格式重新排版
        </p>
      </div>

      {/* 选择格式模板 */}
      <div className="mb-6">
        <label className="block text-sm font-medium text-gray-700 mb-3">
          📋 选择格式模板
        </label>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {Object.entries(formatPresets).map(([key, preset]) => (
            <button
              key={key}
              onClick={() => {
                setSelectedPreset(key);
                setCustomFormat(null);
              }}
              className={`p-3 rounded-xl border-2 text-left transition-all ${
                selectedPreset === key && !customFormat
                  ? 'border-blue-500 bg-blue-50'
                  : 'border-gray-200 hover:border-gray-300'
              }`}
            >
              <div className="font-medium text-gray-800 text-sm">{preset.name}</div>
              <div className="text-xs text-gray-500 mt-1 line-clamp-2">{preset.description}</div>
            </button>
          ))}
        </div>
      </div>

      {/* 自定义格式 */}
      <div className="mb-6">
        <button
          onClick={() => setShowCustomizer(!showCustomizer)}
          className="text-sm text-blue-600 hover:text-blue-700 flex items-center gap-1"
        >
          {showCustomizer ? '▼' : '▶'} 自定义格式设置
        </button>
        
        {showCustomizer && (
          <div className="mt-4 p-4 bg-gray-50 rounded-xl space-y-4">
            {/* 正文格式 */}
            <div>
              <h4 className="text-sm font-medium text-gray-700 mb-2">正文格式</h4>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <div>
                  <label className="text-xs text-gray-500">字体</label>
                  <select
                    value={currentFormat.body.fontFamily}
                    onChange={(e) => updateCustomFormat('body.fontFamily', e.target.value)}
                    className="w-full mt-1 p-2 border rounded text-sm"
                  >
                    <option value="宋体">宋体</option>
                    <option value="黑体">黑体</option>
                    <option value="楷体">楷体</option>
                    <option value="仿宋">仿宋</option>
                    <option value="Times New Roman">Times New Roman</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs text-gray-500">字号 (pt)</label>
                  <input
                    type="number"
                    value={currentFormat.body.fontSize}
                    onChange={(e) => updateCustomFormat('body.fontSize', Number(e.target.value))}
                    className="w-full mt-1 p-2 border rounded text-sm"
                    min="8"
                    max="24"
                  />
                </div>
                <div>
                  <label className="text-xs text-gray-500">行距 (倍)</label>
                  <input
                    type="number"
                    value={currentFormat.body.lineSpacing}
                    onChange={(e) => updateCustomFormat('body.lineSpacing', Number(e.target.value))}
                    className="w-full mt-1 p-2 border rounded text-sm"
                    min="1"
                    max="3"
                    step="0.25"
                  />
                </div>
                <div>
                  <label className="text-xs text-gray-500">首行缩进 (字)</label>
                  <input
                    type="number"
                    value={currentFormat.body.firstLineIndent}
                    onChange={(e) => updateCustomFormat('body.firstLineIndent', Number(e.target.value))}
                    className="w-full mt-1 p-2 border rounded text-sm"
                    min="0"
                    max="4"
                  />
                </div>
              </div>
            </div>

            {/* 页边距 */}
            <div>
              <h4 className="text-sm font-medium text-gray-700 mb-2">页边距 (cm)</h4>
              <div className="grid grid-cols-4 gap-3">
                <div>
                  <label className="text-xs text-gray-500">上</label>
                  <input
                    type="number"
                    value={currentFormat.page.marginTop}
                    onChange={(e) => updateCustomFormat('page.marginTop', Number(e.target.value))}
                    className="w-full mt-1 p-2 border rounded text-sm"
                    min="1"
                    max="5"
                    step="0.1"
                  />
                </div>
                <div>
                  <label className="text-xs text-gray-500">下</label>
                  <input
                    type="number"
                    value={currentFormat.page.marginBottom}
                    onChange={(e) => updateCustomFormat('page.marginBottom', Number(e.target.value))}
                    className="w-full mt-1 p-2 border rounded text-sm"
                    min="1"
                    max="5"
                    step="0.1"
                  />
                </div>
                <div>
                  <label className="text-xs text-gray-500">左</label>
                  <input
                    type="number"
                    value={currentFormat.page.marginLeft}
                    onChange={(e) => updateCustomFormat('page.marginLeft', Number(e.target.value))}
                    className="w-full mt-1 p-2 border rounded text-sm"
                    min="1"
                    max="5"
                    step="0.1"
                  />
                </div>
                <div>
                  <label className="text-xs text-gray-500">右</label>
                  <input
                    type="number"
                    value={currentFormat.page.marginRight}
                    onChange={(e) => updateCustomFormat('page.marginRight', Number(e.target.value))}
                    className="w-full mt-1 p-2 border rounded text-sm"
                    min="1"
                    max="5"
                    step="0.1"
                  />
                </div>
              </div>
            </div>

            {/* 一级标题 */}
            <div>
              <h4 className="text-sm font-medium text-gray-700 mb-2">一级标题格式</h4>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <div>
                  <label className="text-xs text-gray-500">字体</label>
                  <select
                    value={currentFormat.headings.h1.fontFamily}
                    onChange={(e) => updateCustomFormat('headings.h1.fontFamily', e.target.value)}
                    className="w-full mt-1 p-2 border rounded text-sm"
                  >
                    <option value="黑体">黑体</option>
                    <option value="宋体">宋体</option>
                    <option value="Times New Roman">Times New Roman</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs text-gray-500">字号 (pt)</label>
                  <input
                    type="number"
                    value={currentFormat.headings.h1.fontSize}
                    onChange={(e) => updateCustomFormat('headings.h1.fontSize', Number(e.target.value))}
                    className="w-full mt-1 p-2 border rounded text-sm"
                    min="10"
                    max="24"
                  />
                </div>
                <div>
                  <label className="text-xs text-gray-500">对齐</label>
                  <select
                    value={currentFormat.headings.h1.alignment}
                    onChange={(e) => updateCustomFormat('headings.h1.alignment', e.target.value)}
                    className="w-full mt-1 p-2 border rounded text-sm"
                  >
                    <option value="center">居中</option>
                    <option value="left">左对齐</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs text-gray-500">段后间距 (pt)</label>
                  <input
                    type="number"
                    value={currentFormat.headings.h1.spacingAfter}
                    onChange={(e) => updateCustomFormat('headings.h1.spacingAfter', Number(e.target.value))}
                    className="w-full mt-1 p-2 border rounded text-sm"
                    min="0"
                    max="48"
                  />
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* 格式说明 */}
      <div className="mb-6 p-4 bg-blue-50 rounded-xl">
        <h4 className="text-sm font-medium text-blue-800 mb-2">📖 当前格式设置</h4>
        <div className="text-xs text-blue-700 space-y-1">
          <p>• 正文：{currentFormat.body.fontFamily} {currentFormat.body.fontSize}pt，{currentFormat.body.lineSpacing}倍行距</p>
          <p>• 一级标题：{currentFormat.headings.h1.fontFamily} {currentFormat.headings.h1.fontSize}pt</p>
          <p>• 页边距：上{currentFormat.page.marginTop}cm 下{currentFormat.page.marginBottom}cm 左{currentFormat.page.marginLeft}cm 右{currentFormat.page.marginRight}cm</p>
          <p>• 参考文献：{currentFormat.references.style.toUpperCase()} 格式</p>
        </div>
      </div>

      {/* 开始格式化 */}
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
            处理中...
          </>
        ) : (
          <>📥 生成格式化论文</>
        )}
      </button>

      {/* 使用说明 */}
      <div className="mt-6 p-4 bg-gray-50 rounded-xl">
        <h4 className="text-sm font-medium text-gray-700 mb-2">💡 使用说明</h4>
        <ol className="text-xs text-gray-600 space-y-1 list-decimal list-inside">
          <li>上传您的毕业论文 Word 文件（.docx 格式）</li>
          <li>选择您学校的格式模板，或自定义格式设置</li>
          <li>点击「生成格式化论文」按钮</li>
          <li>下载格式完美的 Word 文档</li>
        </ol>
        <p className="text-xs text-gray-400 mt-2">
          ⚠️ 系统会自动识别标题、摘要、正文、参考文献等结构，并按选定格式重新排版。
          建议下载后检查一遍，确保格式完全符合学校要求。
        </p>
      </div>
    </div>
  );
}
