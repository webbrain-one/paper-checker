'use client';

import { useState, useRef } from 'react';

export default function FormatterModule() {
  const [thesisFile, setThesisFile] = useState<File | null>(null);
  const [templateFile, setTemplateFile] = useState<File | null>(null);
  const [preset, setPreset] = useState('general');
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState('');
  const [stats, setStats] = useState<any>(null);
  const [coverData, setCoverData] = useState<Record<string, string>>({});
  const [showCoverForm, setShowCoverForm] = useState(false);
  const thesisRef = useRef<HTMLInputElement>(null);
  const templateRef = useRef<HTMLInputElement>(null);

  const handleFormat = async () => {
    if (!thesisFile) { setError('请上传论文文件'); return; }
    setIsProcessing(true); setError(''); setStats(null);
    try {
      const fd = new FormData();
      fd.append('thesis', thesisFile);
      if (templateFile) fd.append('template', templateFile);
      fd.append('preset', preset);
      if (Object.keys(coverData).length > 0) {
        fd.append('coverData', JSON.stringify(coverData));
      }
      const res = await fetch('/api/format', { method: 'POST', body: fd });
      if (!res.ok) {
        const d = await res.json();
        throw new Error(d.error + (d.details ? ': ' + d.details : ''));
      }
      const statsHeader = res.headers.get('X-Format-Stats');
      if (statsHeader) setStats(JSON.parse(statsHeader));
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = thesisFile.name.replace('.docx', '') + '_formatted.docx';
      a.click();
      URL.revokeObjectURL(url);
    } catch (e: any) { setError(e.message); }
    finally { setIsProcessing(false); }
  };

  const presets = [
    { id: 'general', name: '通用格式', desc: '适用于大多数高校' },
    { id: 'shanxi', name: '山西大学', desc: '黑体标题 + 宋体正文' },
    { id: 'tsinghua', name: '清华大学', desc: '清华本科毕业论文' },
  ];

  return (
    <div className="space-y-6">
      {/* 上传区 */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
        <h2 className="text-lg font-semibold text-gray-800 mb-4">📑 毕业论文格式化</h2>
        <p className="text-sm text-gray-500 mb-6">
          上传论文和（可选的）格式模板，系统将严格按照模板样式重新排版。完全保留图片、表格和内容结构。
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* 论文文件 */}
          <div
            onClick={() => thesisRef.current?.click()}
            className={`p-6 border-2 border-dashed rounded-xl cursor-pointer transition-all text-center ${
              thesisFile
                ? 'border-emerald-300 bg-emerald-50'
                : 'border-gray-200 hover:border-emerald-300 hover:bg-emerald-50/50'
            }`}
          >
            <input ref={thesisRef} type="file" accept=".docx" onChange={e => setThesisFile(e.target.files?.[0] || null)} className="hidden" />
            <div className="text-3xl mb-2">{thesisFile ? '✅' : '📄'}</div>
            <p className="font-medium text-sm text-gray-700">
              {thesisFile ? thesisFile.name : '上传论文文件'}
            </p>
            <p className="text-xs text-gray-400 mt-1">
              {thesisFile ? '点击更换' : '你的毕业论文 .docx'}
            </p>
          </div>

          {/* 模板文件 */}
          <div
            onClick={() => templateRef.current?.click()}
            className={`p-6 border-2 border-dashed rounded-xl cursor-pointer transition-all text-center ${
              templateFile
                ? 'border-blue-300 bg-blue-50'
                : 'border-gray-200 hover:border-blue-300 hover:bg-blue-50/50'
            }`}
          >
            <input ref={templateRef} type="file" accept=".docx" onChange={e => setTemplateFile(e.target.files?.[0] || null)} className="hidden" />
            <div className="text-3xl mb-2">{templateFile ? '✅' : '📋'}</div>
            <p className="font-medium text-sm text-gray-700">
              {templateFile ? templateFile.name : '上传格式模板（可选）'}
            </p>
            <p className="text-xs text-gray-400 mt-1">
              {templateFile ? '点击更换' : '学校提供的 .docx 格式模板'}
            </p>
          </div>
        </div>
      </div>

      {/* 预设模板 */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
        <h3 className="font-semibold text-gray-700 mb-3">🎨 预设模板</h3>
        <p className="text-sm text-gray-500 mb-4">未上传模板文件时，使用预设格式规则。上传自定义模板可自动提取样式。</p>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {presets.map(p => (
            <button
              key={p.id}
              onClick={() => setPreset(p.id)}
              className={`p-4 rounded-xl border-2 text-left transition-all ${
                preset === p.id
                  ? 'border-emerald-400 bg-emerald-50 shadow-sm'
                  : 'border-gray-100 hover:border-emerald-200 hover:bg-emerald-50/30'
              }`}
            >
              <p className="font-medium text-sm text-gray-800">{p.name}</p>
              <p className="text-xs text-gray-400 mt-1">{p.desc}</p>
            </button>
          ))}
        </div>
      </div>

      {/* 封面信息 */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
        <button
          onClick={() => setShowCoverForm(!showCoverForm)}
          className="flex items-center justify-between w-full"
        >
          <h3 className="font-semibold text-gray-700">📝 封面信息（可选）</h3>
          <span className="text-gray-400">{showCoverForm ? '▲' : '▼'}</span>
        </button>
        {showCoverForm && (
          <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
            {[
              { key: '论文题目', label: '论文题目', placeholder: '你的论文标题' },
              { key: '学院', label: '学院', placeholder: '如：计算机科学与技术学院' },
              { key: '专业', label: '专业', placeholder: '如：计算机科学与技术' },
              { key: '姓名', label: '姓名', placeholder: '你的姓名' },
              { key: '学号', label: '学号', placeholder: '你的学号' },
              { key: '指导教师', label: '指导教师', placeholder: '导师姓名' },
            ].map(({ key, label, placeholder }) => (
              <div key={key}>
                <label className="block text-sm text-gray-600 mb-1">{label}</label>
                <input
                  type="text"
                  value={coverData[key] || ''}
                  onChange={e => setCoverData(prev => ({ ...prev, [key]: e.target.value }))}
                  placeholder={placeholder}
                  className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
                />
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 操作按钮 */}
      <div className="flex flex-col items-center gap-3">
        <button
          onClick={handleFormat}
          disabled={isProcessing || !thesisFile}
          className="w-full sm:w-auto px-8 py-3 bg-gradient-to-r from-emerald-500 to-teal-500 text-white rounded-xl font-medium shadow-md hover:shadow-lg transition-all disabled:opacity-50 text-base"
        >
          {isProcessing ? (
            <span className="flex items-center gap-2">
              <svg className="animate-spin h-5 w-5" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none"/><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/></svg>
              格式化中...
            </span>
          ) : '📄 生成格式化论文'}
        </button>
        <p className="text-xs text-gray-400">
          {templateFile ? '将使用自定义模板样式' : `将使用「${presets.find(p => p.id === preset)?.name}」预设格式`}
        </p>
        {error && <p className="text-red-500 text-sm">⚠️ {error}</p>}
      </div>

      {/* 统计结果 */}
      {stats && (
        <div className="bg-emerald-50 rounded-2xl border border-emerald-100 p-6">
          <h3 className="font-semibold text-emerald-700 mb-3">✅ 格式化完成</h3>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
            {[
              { icon: '📄', value: stats.pages, label: '预估页数' },
              { icon: '📚', value: stats.chapters, label: '章节数' },
              { icon: '🖼️', value: stats.images, label: '图片数' },
              { icon: '📊', value: stats.tables, label: '表格数' },
              { icon: '📖', value: stats.references, label: '参考文献' },
            ].map(({ icon, value, label }) => (
              <div key={label} className="text-center">
                <p className="text-2xl">{icon}</p>
                <p className="text-xl font-bold text-emerald-600">{value}</p>
                <p className="text-xs text-gray-500">{label}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 功能说明 */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
        <h3 className="font-semibold text-gray-700 mb-4">🛠️ 格式化能力</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {[
            { icon: '📐', title: '页边距/页面尺寸', desc: '严格按模板提取，A4纸型' },
            { icon: '🔤', title: '字体字号', desc: '标题黑体、正文宋体等' },
            { icon: '📏', title: '行距/段间距', desc: '1.5倍行距等标准格式' },
            { icon: '📑', title: '封面信息', desc: '自动识别+手动填写' },
            { icon: '📚', title: '章节层级', desc: '自动识别标题级别' },
            { icon: '🖼️', title: '图片保留', desc: '完整保留论文中的图片' },
            { icon: '📊', title: '表格保留', desc: '保留表格结构和内容' },
            { icon: '📖', title: '参考文献', desc: '格式化参考文献列表' },
            { icon: '📝', title: '摘要/致谢', desc: '中英文摘要、致谢' },
            { icon: '🔢', title: '页码', desc: '自动添加页码' },
            { icon: '🎨', title: '自定义模板', desc: '上传任意 .docx 模板' },
            { icon: '🔄', title: '内容保护', desc: '不改变任何原文内容' },
          ].map(({ icon, title, desc }) => (
            <div key={title} className="flex items-start gap-3">
              <span className="text-xl">{icon}</span>
              <div>
                <p className="text-sm font-medium text-gray-700">{title}</p>
                <p className="text-xs text-gray-400">{desc}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
