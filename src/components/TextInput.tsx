'use client';

import { useState, useRef } from 'react';

interface TextInputProps {
  onAnalyze: (text: string) => void;
  onRewrite: (text: string) => void;
  isLoading: boolean;
}

export default function TextInput({ onAnalyze, onRewrite, isLoading }: TextInputProps) {
  const [text, setText] = useState('');
  const [charCount, setCharCount] = useState(0);
  const [fileName, setFileName] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleTextChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const newText = e.target.value;
    setText(newText);
    setCharCount(newText.replace(/\s/g, '').length);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const maxSize = 10 * 1024 * 1024; // 10MB
    if (file.size > maxSize) {
      alert('文件大小不能超过 10MB');
      return;
    }

    setFileName(file.name);

    try {
      let content = '';
      const ext = file.name.split('.').pop()?.toLowerCase();

      if (ext === 'docx') {
        // 使用 mammoth 解析 .docx 文件
        content = await readDocxFile(file);
      } else if (ext === 'doc') {
        // .doc 格式不支持，提示用户转换
        alert('暂不支持 .doc 格式，请将文件另存为 .docx 格式后重新上传');
        setFileName('');
        return;
      } else if (ext === 'pdf') {
        // PDF 暂不支持，提示用户复制粘贴
        alert('暂不支持 PDF 格式，请复制 PDF 中的文字后粘贴到输入框');
        setFileName('');
        return;
      } else {
        // 纯文本文件
        content = await readTextFile(file);
      }

      if (content.trim().length === 0) {
        alert('文件内容为空，请检查文件');
        return;
      }

      setText(content);
      setCharCount(content.replace(/\s/g, '').length);
    } catch (error) {
      console.error('文件读取失败:', error);
      alert('文件读取失败，请确保文件格式正确');
    }
  };

  // 读取纯文本文件
  const readTextFile = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => resolve(e.target?.result as string);
      reader.onerror = reject;
      reader.readAsText(file, 'UTF-8');
    });
  };

  // 读取 .docx 文件
  const readDocxFile = async (file: File): Promise<string> => {
    // 动态导入 mammoth
    const mammoth = await import('mammoth');
    
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = async (e) => {
        try {
          const arrayBuffer = e.target?.result as ArrayBuffer;
          const result = await mammoth.extractRawText({ arrayBuffer });
          resolve(result.value);
        } catch (err) {
          reject(err);
        }
      };
      reader.onerror = reject;
      reader.readAsArrayBuffer(file);
    });
  };

  const handleClear = () => {
    setText('');
    setCharCount(0);
    setFileName('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handlePaste = async () => {
    try {
      const clipboardText = await navigator.clipboard.readText();
      if (clipboardText) {
        setText(clipboardText);
        setCharCount(clipboardText.replace(/\s/g, '').length);
      }
    } catch (error) {
      alert('无法访问剪贴板，请手动粘贴');
    }
  };

  const sampleText = `随着人工智能技术的快速发展，自然语言处理领域取得了显著的进步。深度学习模型在文本生成、机器翻译、情感分析等任务中展现出了强大的能力。然而，这些技术的广泛应用也带来了一些值得深思的问题。

在当今社会中，人工智能技术已经被广泛应用于各个行业。研究表明，基于深度学习的模型在处理复杂语言任务时表现优异。本文主要研究人工智能在自然语言处理领域的应用现状及其发展趋势。

通过实验分析表明，大型语言模型在理解和生成自然语言方面具有独特的优势。值得注意的是，这些模型在某些特定领域仍然存在局限性。因此，如何提高模型的领域适应能力成为了当前研究的重点。`;

  return (
    <div className="card">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-semibold text-gray-800">📝 输入论文内容</h2>
        <div className="flex items-center gap-2">
          <span className="text-sm text-gray-500">
            {charCount.toLocaleString()} 字
          </span>
          {fileName && (
            <span className="text-xs text-blue-500 bg-blue-50 px-2 py-1 rounded">
              📄 {fileName}
            </span>
          )}
          <button
            onClick={handleClear}
            className="text-sm text-gray-400 hover:text-red-500 transition-colors"
            title="清空"
          >
            ✕
          </button>
        </div>
      </div>

      {/* 操作按钮 */}
      <div className="flex flex-wrap gap-2 mb-4">
        <button
          onClick={handlePaste}
          className="btn-secondary text-sm py-1.5 px-3"
          disabled={isLoading}
        >
          📋 粘贴
        </button>
        <label className="btn-secondary text-sm py-1.5 px-3 cursor-pointer">
          📁 上传文件
          <input
            ref={fileInputRef}
            type="file"
            accept=".txt,.docx,.doc,.pdf"
            onChange={handleFileUpload}
            className="hidden"
            disabled={isLoading}
          />
        </label>
        <button
          onClick={() => {
            setText(sampleText);
            setCharCount(sampleText.replace(/\s/g, '').length);
            setFileName('');
          }}
          className="btn-secondary text-sm py-1.5 px-3"
          disabled={isLoading}
        >
          📄 示例文本
        </button>
      </div>

      {/* 文件格式提示 */}
      <div className="text-xs text-gray-400 mb-3">
        支持格式：.txt（纯文本）、.docx（Word文档）| 暂不支持 .doc、.pdf
      </div>

      {/* 文本输入区 */}
      <textarea
        value={text}
        onChange={handleTextChange}
        placeholder="请粘贴或输入您的论文内容...&#10;&#10;支持中文和英文论文，建议输入完整的段落以获得更准确的检测结果。&#10;&#10;也可以直接上传 .docx 格式的 Word 文档。"
        className="w-full h-64 p-4 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all text-gray-700 leading-relaxed"
        disabled={isLoading}
      />

      {/* 操作按钮 */}
      <div className="flex flex-wrap gap-3 mt-4">
        <button
          onClick={() => onAnalyze(text)}
          disabled={isLoading || charCount < 50}
          className="btn-primary flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isLoading ? (
            <>
              <svg className="animate-spin h-4 w-4" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
              </svg>
              分析中...
            </>
          ) : (
            <>
              🔍 开始检测
            </>
          )}
        </button>

        <button
          onClick={() => onRewrite(text)}
          disabled={isLoading || charCount < 20}
          className="bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 text-white font-medium py-2.5 px-6 rounded-lg transition-all duration-200 shadow-md hover:shadow-lg flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          ✨ 智能降重
        </button>
      </div>

      {charCount > 0 && charCount < 50 && (
        <p className="text-sm text-amber-600 mt-2">
          ⚠️ 文本太短，检测结果可能不够准确（建议至少50字）
        </p>
      )}
    </div>
  );
}
