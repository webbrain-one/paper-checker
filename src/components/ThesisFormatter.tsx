'use client';

import { useState, useRef } from 'react';

interface ThesisFormatterProps {
  inputText: string;
}

export default function ThesisFormatter({ inputText }: ThesisFormatterProps) {
  const [isProcessing, setIsProcessing] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [status, setStatus] = useState<string>('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setSelectedFile(file);
      setStatus('');
    }
  };

  const handleFormat = async () => {
    if (!selectedFile) {
      alert('请先上传 Word 文件');
      return;
    }

    setIsProcessing(true);
    setStatus('正在解析原论文...');

    try {
      const formData = new FormData();
      formData.append('file', selectedFile);

      setStatus('正在调用 Python 处理引擎...');
      
      const response = await fetch('/api/format-thesis', {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || '处理失败');
      }

      setStatus('正在下载格式化论文...');
      
      // 获取文件 blob
      const blob = await response.blob();
      
      // 创建下载链接
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = selectedFile.name.replace('.docx', '') + '_格式化.docx';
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
        <span className="badge bg-green-100 text-green-700">Python 引擎</span>
      </div>

      {/* 技术说明 */}
      <div className="mb-6 p-4 bg-green-50 rounded-xl border border-green-200">
        <h4 className="text-sm font-medium text-green-800 mb-2">✅ 使用 Python 专业库 + 完整图片支持</h4>
        <div className="text-xs text-green-700 space-y-1">
          <p>• <strong>python-docx</strong>：专业 Word 文档操作</p>
          <p>• <strong>lxml</strong>：解析 XML，提取图片关系</p>
          <p>• <strong>zipfile</strong>：直接读取 docx 中的图片数据</p>
        </div>
        <div className="text-xs text-green-600 mt-2 space-y-1">
          <p className="font-medium">📸 图片完整保留：</p>
          <p>• ✅ 封面校徽等固定图片</p>
          <p>• ✅ 正文实验图、SEM/XPS/XRD 图</p>
          <p>• ✅ 流程图、示意图、结果图</p>
          <p>• ✅ 图片和图注对应关系</p>
          <p>• ✅ 图片顺序和位置</p>
        </div>
      </div>

      {/* 处理流程 */}
      <div className="mb-6 p-4 bg-blue-50 rounded-xl">
        <h4 className="text-sm font-medium text-blue-800 mb-2">📋 处理流程</h4>
        <ol className="text-xs text-blue-700 space-y-1 list-decimal list-inside">
          <li>python-docx 解析原论文文档结构</li>
          <li>提取封面字段（题目/姓名/学院/学号/导师）</li>
          <li>提取中英文摘要和关键词</li>
          <li>识别章节层级（一级/二级/三级标题）</li>
          <li>提取参考文献和致谢</li>
          <li>按山西大学样式规则渲染新文档</li>
          <li>生成完整 .docx 文件下载</li>
        </ol>
      </div>

      {/* 上传论文 */}
      <div className="mb-6">
        <label className="block text-sm font-medium text-gray-700 mb-3">
          📄 上传毕业论文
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
          支持 .docx 格式 | 自动识别文档结构 | 保留原始内容
        </p>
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
          <>📥 开始格式化</>
        )}
      </button>

      {/* 格式说明 */}
      <div className="mt-6 p-4 bg-gray-50 rounded-xl">
        <h4 className="text-sm font-medium text-gray-700 mb-2">📖 山西大学格式参数</h4>
        <div className="text-xs text-gray-600 grid grid-cols-2 gap-2">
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

      {/* 注意事项 */}
      <div className="mt-4 p-3 bg-yellow-50 rounded-xl border border-yellow-200">
        <p className="text-xs text-yellow-700">
          ⚠️ <strong>注意事项：</strong>
        </p>
        <ul className="text-xs text-yellow-600 mt-1 space-y-1 list-disc list-inside">
          <li>模板规则和示例文本完全分离，不会混入模板示例内容</li>
          <li>自动识别封面字段，保留原始标题和姓名</li>
          <li>按标题层级自动套用样式（一级黑体、二级楷体）</li>
          <li>保留参考文献和致谢内容</li>
          <li>建议下载后检查格式是否完全符合要求</li>
        </ul>
      </div>
    </div>
  );
}
