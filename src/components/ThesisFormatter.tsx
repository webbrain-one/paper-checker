'use client';

import { useState, useRef } from 'react';
import {
  shanxiFormat,
  defaultCustomFormat,
  ThesisFormat,
  parseHTMLStructure,
  downloadFormatted,
} from '@/lib/thesis-formatter';

interface ThesisFormatterProps {
  inputText: string;
}

// 字号选项
const fontSizes = [
  { value: 10.5, label: '五号 (10.5pt)' },
  { value: 12, label: '小四 (12pt)' },
  { value: 14, label: '四号 (14pt)' },
  { value: 15, label: '小三 (15pt)' },
  { value: 16, label: '三号 (16pt)' },
  { value: 22, label: '二号 (22pt)' },
];

// 字体选项
const fontFamilies = [
  { value: '宋体', label: '宋体' },
  { value: '黑体', label: '黑体' },
  { value: '楷体', label: '楷体' },
  { value: '仿宋', label: '仿宋' },
  { value: 'Times New Roman', label: 'Times New Roman' },
];

export default function ThesisFormatter({ inputText }: ThesisFormatterProps) {
  const [selectedTemplate, setSelectedTemplate] = useState<'shanxi' | 'custom'>('shanxi');
  const [customFormat, setCustomFormat] = useState<ThesisFormat>(defaultCustomFormat);
  const [isProcessing, setIsProcessing] = useState(false);
  const [fileName, setFileName] = useState('');
  const [documentHTML, setDocumentHTML] = useState('');
  const [previewElements, setPreviewElements] = useState<number>(0);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setFileName(file.name);

    try {
      const mammoth = await import('mammoth');
      const arrayBuffer = await file.arrayBuffer();
      
      // 用 HTML 转换保留格式信息
      const result = await mammoth.convertToHtml({ arrayBuffer });
      setDocumentHTML(result.value);
      
      // 预览解析结果
      const elements = parseHTMLStructure(result.value);
      setPreviewElements(elements.length);
      
      console.log('Parsed elements:', elements.length);
      console.log('Sample elements:', elements.slice(0, 5));
    } catch (error) {
      console.error('文件读取失败:', error);
      alert('文件读取失败，请确保是 .docx 格式');
    }
  };

  const handleFormat = async () => {
    if (!documentHTML) {
      alert('请先上传 Word 文件');
      return;
    }

    setIsProcessing(true);

    try {
      const format = selectedTemplate === 'shanxi' ? shanxiFormat : customFormat;
      
      // 解析 HTML 结构
      const elements = parseHTMLStructure(documentHTML);
      
      if (elements.length === 0) {
        alert('无法解析文档内容，请检查文件格式');
        return;
      }
      
      // 生成并下载
      await downloadFormatted(elements, format, `${fileName.replace('.docx', '')}_格式化.docx`);
    } catch (error) {
      console.error('格式化失败:', error);
      alert('格式化失败：' + (error as Error).message);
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
        <span className="badge bg-purple-100 text-purple-700">保留封面和图片</span>
      </div>

      {/* 上传论文 */}
      <div className="mb-6">
        <label className="block text-sm font-medium text-gray-700 mb-3">
          📄 第一步：上传论文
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
            <span className="text-sm text-green-600 bg-green-50 px-3 py-2 rounded-lg flex items-center gap-1">
              ✅ {fileName}
              <span className="text-gray-400">({previewElements} 个元素)</span>
            </span>
          )}
        </div>
        <p className="text-xs text-gray-400">
          支持 .docx 格式 | 会保留封面、图片和文档结构
        </p>
      </div>

      {/* 选择模板 */}
      <div className="mb-6">
        <label className="block text-sm font-medium text-gray-700 mb-3">
          📋 第二步：选择格式模板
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
              <p>• 化学化工学院毕业论文模板</p>
              <p>• 封面和图片自动保留</p>
              <p>• 智能识别标题和正文</p>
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
              <p>• 自行设置各项参数</p>
              <p>• 适用于其他学校</p>
              <p>• 每项都有详细说明</p>
            </div>
          </button>
        </div>
      </div>

      {/* 山西大学格式说明 */}
      {selectedTemplate === 'shanxi' && (
        <div className="mb-6 p-4 bg-blue-50 rounded-xl">
          <h4 className="text-sm font-medium text-blue-800 mb-2">📖 山西大学格式参数</h4>
          <div className="text-xs text-blue-700 grid grid-cols-2 gap-3">
            <div>
              <p className="font-medium">📄 页面设置</p>
              <p>• 纸张：A4 (21×29.7cm)</p>
              <p>• 页边距：上2.5 下2.5 内2.5 外2.0 cm</p>
            </div>
            <div>
              <p className="font-medium">📝 正文字体</p>
              <p>• 中文：宋体 五号 (10.5pt)</p>
              <p>• 英文：Times New Roman 五号</p>
              <p>• 行距：1.5倍</p>
            </div>
            <div>
              <p className="font-medium">📌 标题格式</p>
              <p>• 一级标题：黑体 五号 加粗</p>
              <p>• 二级标题：楷体 五号 加粗</p>
            </div>
            <div>
              <p className="font-medium">🔒 保留内容</p>
              <p>• 封面（含校徽图片）</p>
              <p>• 文档中的所有图片</p>
              <p>• 原始文档结构</p>
            </div>
          </div>
        </div>
      )}

      {/* 自定义格式设置 */}
      {selectedTemplate === 'custom' && (
        <div className="mb-6 p-4 bg-gray-50 rounded-xl space-y-4">
          <h4 className="text-sm font-medium text-gray-700">⚙️ 自定义格式参数</h4>

          {/* 页面边距 */}
          <div>
            <p className="text-xs text-gray-500 mb-2">📐 页面边距 (cm)</p>
            <div className="grid grid-cols-4 gap-2">
              {[
                { key: 'page.marginTop', label: '上' },
                { key: 'page.marginBottom', label: '下' },
                { key: 'page.marginLeft', label: '左' },
                { key: 'page.marginRight', label: '右' },
              ].map(({ key, label }) => (
                <div key={key}>
                  <label className="text-xs text-gray-400">{label}</label>
                  <input
                    type="number"
                    value={(customFormat as any)[key.split('.')[0]][key.split('.')[1]]}
                    onChange={(e) => updateCustomField(key, Number(e.target.value))}
                    className="w-full mt-1 p-2 border rounded text-sm"
                    step="0.1"
                  />
                </div>
              ))}
            </div>
          </div>

          {/* 正文格式 */}
          <div>
            <p className="text-xs text-gray-500 mb-2">📝 正文格式</p>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-xs text-gray-400">中文字体</label>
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
                <label className="text-xs text-gray-400">字号</label>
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
                <label className="text-xs text-gray-400">行距 (倍)</label>
                <input
                  type="number"
                  value={customFormat.body.lineSpacing}
                  onChange={(e) => updateCustomField('body.lineSpacing', Number(e.target.value))}
                  className="w-full mt-1 p-2 border rounded text-sm"
                  min="1" max="3" step="0.25"
                />
              </div>
              <div>
                <label className="text-xs text-gray-400">英文/数字字体</label>
                <select
                  value={customFormat.english.fontFamily}
                  onChange={(e) => updateCustomField('english.fontFamily', e.target.value)}
                  className="w-full mt-1 p-2 border rounded text-sm"
                >
                  <option value="Times New Roman">Times New Roman</option>
                  <option value="Arial">Arial</option>
                </select>
              </div>
            </div>
          </div>

          {/* 一级标题 */}
          <div>
            <p className="text-xs text-gray-500 mb-2">📌 一级标题 (如：1. 引言)</p>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-xs text-gray-400">字体</label>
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
                <label className="text-xs text-gray-400">字号</label>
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
            </div>
          </div>

          {/* 二级标题 */}
          <div>
            <p className="text-xs text-gray-500 mb-2">📌 二级标题 (如：2.1 试剂与仪器)</p>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-xs text-gray-400">字体</label>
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
                <label className="text-xs text-gray-400">字号</label>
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
            </div>
          </div>
        </div>
      )}

      {/* 生成按钮 */}
      <button
        onClick={handleFormat}
        disabled={isProcessing || !documentHTML}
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
        <h4 className="text-sm font-medium text-gray-700 mb-2">💡 功能说明</h4>
        <ul className="text-xs text-gray-600 space-y-1 list-disc list-inside">
          <li>✅ 自动保留封面（含校徽等图片）</li>
          <li>✅ 智能识别加粗文本为标题</li>
          <li>✅ 保留文档中的所有图片</li>
          <li>✅ 区分中文正文和英文内容</li>
          <li>✅ 按选定格式重新排版字体和行距</li>
        </ul>
        <p className="text-xs text-gray-400 mt-2">
          ⚠️ 复杂表格可能需要手动调整，建议下载后检查格式是否完全符合要求。
        </p>
      </div>
    </div>
  );
}
