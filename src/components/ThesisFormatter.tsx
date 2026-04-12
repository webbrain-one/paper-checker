'use client';

import { useState, useRef } from 'react';

interface ThesisFormatterProps {
  inputText: string;
}

export default function ThesisFormatter({ inputText }: ThesisFormatterProps) {
  const [isProcessing, setIsProcessing] = useState(false);
  const [thesisFile, setThesisFile] = useState<File | null>(null);
  const [templateFile, setTemplateFile] = useState<File | null>(null);
  const [status, setStatus] = useState<string>('');
  const thesisInputRef = useRef<HTMLInputElement>(null);
  const templateInputRef = useRef<HTMLInputElement>(null);

  const handleThesisSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setThesisFile(file);
      setStatus('');
    }
  };

  const handleTemplateSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setTemplateFile(file);
      setStatus('');
    }
  };

  const handleFormat = async () => {
    if (!thesisFile) {
      alert('请先上传论文文件');
      return;
    }
    if (!templateFile) {
      alert('请先上传模板文件');
      return;
    }

    setIsProcessing(true);
    setStatus('正在解析模板...');

    try {
      const formData = new FormData();
      formData.append('thesis', thesisFile);
      formData.append('template', templateFile);

      setStatus('正在解析论文结构...');
      
      const response = await fetch('/api/format-thesis', {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || '处理失败');
      }

      setStatus('正在生成格式化论文...');
      
      const blob = await response.blob();
      
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = thesisFile.name.replace('.docx', '') + '_格式化.docx';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
      
      setStatus('✅ 下载完成！');
      
    } catch (error) {
      console.error('格式化失败:', error);
      setStatus('❌ ' + (error as Error).message);
      alert('格式化失败：' + (error as Error).message);
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="card">
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-lg font-semibold text-gray-800">📑 毕业论文格式化</h2>
        <span className="badge bg-green-100 text-green-700">模板 + 论文 = 格式化</span>
      </div>

      {/* 架构说明 */}
      <div className="mb-6 p-4 bg-green-50 rounded-xl border border-green-200">
        <h4 className="text-sm font-medium text-green-800 mb-2">✅ 正确架构</h4>
        <div className="text-xs text-green-700 space-y-1">
          <p>1️⃣ <strong>模板文件</strong>：提供格式规则（字体/字号/行距/页边距）</p>
          <p>2️⃣ <strong>论文文件</strong>：提供内容（标题/摘要/正文/图片）</p>
          <p>3️⃣ <strong>输出文件</strong>：按模板规则渲染论文内容</p>
        </div>
        <p className="text-xs text-green-600 mt-2 font-medium">
          模板规则和示例文本彻底分离，不会混入模板示例内容
        </p>
      </div>

      {/* 上传区域 */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
        {/* 模板上传 */}
        <div className="p-4 border-2 border-dashed border-gray-200 rounded-xl">
          <label className="block text-sm font-medium text-gray-700 mb-2">
            📋 第一步：上传模板文件
          </label>
          <p className="text-xs text-gray-400 mb-3">
            上传学校提供的论文格式模板（.docx）
          </p>
          <div className="flex gap-2">
            <label className="btn-secondary text-sm py-2 px-4 cursor-pointer">
              📁 选择模板
              <input
                ref={templateInputRef}
                type="file"
                accept=".docx"
                onChange={handleTemplateSelect}
                className="hidden"
              />
            </label>
            {templateFile && (
              <span className="text-sm text-blue-600 bg-blue-50 px-3 py-2 rounded-lg truncate max-w-[200px]">
                ✅ {templateFile.name}
              </span>
            )}
          </div>
        </div>

        {/* 论文上传 */}
        <div className="p-4 border-2 border-dashed border-gray-200 rounded-xl">
          <label className="block text-sm font-medium text-gray-700 mb-2">
            📄 第二步：上传论文文件
          </label>
          <p className="text-xs text-gray-400 mb-3">
            上传您的毕业论文（.docx），可以是纯文字版
          </p>
          <div className="flex gap-2">
            <label className="btn-secondary text-sm py-2 px-4 cursor-pointer">
              📁 选择论文
              <input
                ref={thesisInputRef}
                type="file"
                accept=".docx"
                onChange={handleThesisSelect}
                className="hidden"
              />
            </label>
            {thesisFile && (
              <span className="text-sm text-green-600 bg-green-50 px-3 py-2 rounded-lg truncate max-w-[200px]">
                ✅ {thesisFile.name}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* 状态显示 */}
      {status && (
        <div className={`mb-4 p-3 rounded-lg text-sm ${
          status.includes('❌') ? 'bg-red-50 text-red-700' :
          status.includes('✅') ? 'bg-green-50 text-green-700' :
          'bg-blue-50 text-blue-700'
        }`}>
          {status}
        </div>
      )}

      {/* 生成按钮 */}
      <button
        onClick={handleFormat}
        disabled={isProcessing || !thesisFile || !templateFile}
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

      {/* 处理流程 */}
      <div className="mt-6 p-4 bg-gray-50 rounded-xl">
        <h4 className="text-sm font-medium text-gray-700 mb-2">📋 处理流程</h4>
        <ol className="text-xs text-gray-600 space-y-1 list-decimal list-inside">
          <li>解析模板文件，提取格式规则（字体/字号/行距/页边距）</li>
          <li>解析论文文件，提取内容结构（封面/摘要/章节/图片）</li>
          <li>按模板规则渲染论文内容</li>
          <li>生成新的格式化 Word 文档</li>
        </ol>
      </div>

      {/* 支持的功能 */}
      <div className="mt-4 p-4 bg-blue-50 rounded-xl">
        <h4 className="text-sm font-medium text-blue-800 mb-2">✅ 支持的功能</h4>
        <div className="text-xs text-blue-700 grid grid-cols-2 gap-2">
          <div>
            <p>• 自动识别封面字段</p>
            <p>• 中英文摘要分离</p>
            <p>• 章节层级识别</p>
          </div>
          <div>
            <p>• 图片完整保留</p>
            <p>• 表格结构保留</p>
            <p>• 参考文献格式化</p>
          </div>
        </div>
      </div>

      {/* 注意事项 */}
      <div className="mt-4 p-3 bg-yellow-50 rounded-xl border border-yellow-200">
        <p className="text-xs text-yellow-700">
          ⚠️ <strong>注意事项：</strong>
        </p>
        <ul className="text-xs text-yellow-600 mt-1 space-y-1 list-disc list-inside">
          <li>模板只提供格式规则，不会把模板示例内容写入输出</li>
          <li>论文内容会被重新格式化，不会沿用原论文错误格式</li>
          <li>建议下载后检查格式是否完全符合要求</li>
        </ul>
      </div>
    </div>
  );
}
