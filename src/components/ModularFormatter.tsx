'use client';

import { useState, useRef } from 'react';

type ModuleKey = 'cover' | 'toc' | 'abstract' | 'headings' | 'body' | 'image' | 'reference' | 'acknowledgment';

interface ModuleState {
  key: ModuleKey;
  label: string;
  icon: string;
  enabled: boolean;
}

export default function ModularFormatter() {
  const [thesisFile, setThesisFile] = useState<File | null>(null);
  const [templateFile, setTemplateFile] = useState<File | null>(null);
  const [preset, setPreset] = useState('general');
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState('');
  const [stats, setStats] = useState<any>(null);
  const [warnings, setWarnings] = useState<string[]>([]);

  // 模块开关
  const [modules, setModules] = useState<ModuleState[]>([
    { key: 'cover', label: '封面设计', icon: '📕', enabled: true },
    { key: 'toc', label: '目录生成', icon: '📑', enabled: true },
    { key: 'abstract', label: '摘要（中/英）', icon: '📝', enabled: true },
    { key: 'headings', label: '章节标题', icon: '📚', enabled: true },
    { key: 'body', label: '正文格式', icon: '📄', enabled: true },
    { key: 'image', label: '图片处理', icon: '🖼️', enabled: true },
    { key: 'reference', label: '参考文献', icon: '📖', enabled: true },
    { key: 'acknowledgment', label: '致谢部分', icon: '🙏', enabled: true },
  ]);

  // 封面数据
  const [coverData, setCoverData] = useState<Record<string, string>>({});

  // 摘要设置
  const [showChineseAbstract, setShowChineseAbstract] = useState(true);
  const [showEnglishAbstract, setShowEnglishAbstract] = useState(true);
  const [pageBreakBetweenAbstracts, setPageBreakBetweenAbstracts] = useState(true);

  // 图片设置
  const [imageAlignment, setImageAlignment] = useState<'center' | 'left' | 'right'>('center');
  const [captionPosition, setCaptionPosition] = useState<'below' | 'above'>('below');

  // 标题设置
  const [h1Format, setH1Format] = useState('第{0}章');
  const [h1Style, setH1Style] = useState<'chinese' | 'arabic'>('chinese');

  // 行距设置
  const [lineSpacing, setLineSpacing] = useState(1.5);

  const thesisRef = useRef<HTMLInputElement>(null);
  const templateRef = useRef<HTMLInputElement>(null);

  const toggleModule = (key: ModuleKey) => {
    setModules(prev => prev.map(m => m.key === key ? { ...m, enabled: !m.enabled } : m));
  };

  const handleFormat = async () => {
    if (!thesisFile) { setError('请上传论文文件'); return; }
    setIsProcessing(true); setError(''); setStats(null); setWarnings([]);

    try {
      const fd = new FormData();
      fd.append('thesis', thesisFile);
      if (templateFile) fd.append('template', templateFile);
      fd.append('preset', preset);
      fd.append('coverData', JSON.stringify(coverData));

      // 传递模块配置
      const moduleConfig: any = {};

      // 摘要配置
      moduleConfig.abstract = {
        showChinese: showChineseAbstract,
        showEnglish: showEnglishAbstract,
        pageBreakBetween: pageBreakBetweenAbstracts,
      };

      // 各模块开关
      for (const m of modules) {
        if (moduleConfig[m.key]) {
          moduleConfig[m.key].enabled = m.enabled;
        } else {
          moduleConfig[m.key] = { enabled: m.enabled };
        }
      }

      // 图片配置
      moduleConfig.image = {
        ...moduleConfig.image,
        alignment: imageAlignment,
        captionPosition,
      };

      // 标题配置
      moduleConfig.headings = {
        ...moduleConfig.headings,
        h1: { numberingFormat: h1Format, numberingStyle: h1Style },
      };

      // 行距
      moduleConfig.body = {
        spacing: { line: Math.round(lineSpacing * 240) },
      };

      fd.append('config', JSON.stringify(moduleConfig));

      const res = await fetch('/api/format-modular', { method: 'POST', body: fd });
      if (!res.ok) {
        const d = await res.json();
        throw new Error(d.error + (d.details ? ': ' + d.details : ''));
      }

      const statsHeader = res.headers.get('X-Format-Stats');
      if (statsHeader) setStats(JSON.parse(statsHeader));
      const warningsHeader = res.headers.get('X-Format-Warnings');
      if (warningsHeader) setWarnings(JSON.parse(warningsHeader));

      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = thesisFile.name.replace(/\.docx$/i, '') + '_formatted.docx';
      a.click();
      URL.revokeObjectURL(url);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setIsProcessing(false);
    }
  };

  const presets = [
    { id: 'general', name: '通用格式' },
    { id: 'shanxi', name: '山西大学' },
    { id: 'tsinghua', name: '清华大学' },
  ];

  return (
    <div className="space-y-6">
      {/* 文件上传 */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
        <h2 className="text-lg font-semibold text-gray-800 mb-4">📑 毕业论文格式化</h2>
        <p className="text-sm text-gray-500 mb-6">
          模块化架构：每个模块独立配置样式，最后整合输出完美的 .docx 文件。
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div onClick={() => thesisRef.current?.click()}
            className={`p-6 border-2 border-dashed rounded-xl cursor-pointer text-center transition-all ${thesisFile ? 'border-emerald-300 bg-emerald-50' : 'border-gray-200 hover:border-emerald-300'}`}>
            <input ref={thesisRef} type="file" accept=".docx" onChange={e => setThesisFile(e.target.files?.[0] || null)} className="hidden" />
            <div className="text-3xl mb-2">{thesisFile ? '✅' : '📄'}</div>
            <p className="font-medium text-sm">{thesisFile ? thesisFile.name : '上传论文文件'}</p>
            <p className="text-xs text-gray-400 mt-1">{thesisFile ? '点击更换' : '你的毕业论文 .docx'}</p>
          </div>
          <div onClick={() => templateRef.current?.click()}
            className={`p-6 border-2 border-dashed rounded-xl cursor-pointer text-center transition-all ${templateFile ? 'border-blue-300 bg-blue-50' : 'border-gray-200 hover:border-blue-300'}`}>
            <input ref={templateRef} type="file" accept=".docx" onChange={e => setTemplateFile(e.target.files?.[0] || null)} className="hidden" />
            <div className="text-3xl mb-2">{templateFile ? '✅' : '📋'}</div>
            <p className="font-medium text-sm">{templateFile ? templateFile.name : '上传格式模板（可选）'}</p>
            <p className="text-xs text-gray-400 mt-1">{templateFile ? '点击更换' : '学校提供的 .docx 格式模板'}</p>
          </div>
        </div>
      </div>

      {/* 预设选择 */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
        <h3 className="font-semibold text-gray-700 mb-3">🎨 预设模板</h3>
        <div className="flex gap-3">
          {presets.map(p => (
            <button key={p.id} onClick={() => setPreset(p.id)}
              className={`px-4 py-2 rounded-xl border-2 text-sm font-medium transition-all ${preset === p.id ? 'border-emerald-400 bg-emerald-50 text-emerald-700' : 'border-gray-100 hover:border-emerald-200'}`}>
              {p.name}
            </button>
          ))}
        </div>
      </div>

      {/* 模块配置 */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
        <h3 className="font-semibold text-gray-700 mb-4">⚙️ 模块配置</h3>
        <p className="text-sm text-gray-500 mb-4">每个模块独立开关，启用的模块将按配置渲染到最终文档。</p>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {modules.map(m => (
            <button key={m.key} onClick={() => toggleModule(m.key)}
              className={`p-3 rounded-xl border-2 text-center transition-all ${m.enabled ? 'border-emerald-400 bg-emerald-50' : 'border-gray-200 bg-gray-50 opacity-60'}`}>
              <div className="text-2xl">{m.icon}</div>
              <p className="text-xs font-medium mt-1">{m.label}</p>
              <p className="text-xs text-gray-400">{m.enabled ? '已启用' : '已禁用'}</p>
            </button>
          ))}
        </div>
      </div>

      {/* 封面字段 */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
        <h3 className="font-semibold text-gray-700 mb-3">📕 封面信息</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {[
            { key: 'title', label: '论文题目', placeholder: '你的论文标题' },
            { key: 'college', label: '学院', placeholder: '如：计算机科学与技术学院' },
            { key: 'major', label: '专业', placeholder: '如：计算机科学与技术' },
            { key: 'name', label: '姓名', placeholder: '你的姓名' },
            { key: 'studentId', label: '学号', placeholder: '你的学号' },
            { key: 'advisor', label: '指导教师', placeholder: '导师姓名' },
            { key: 'date', label: '完成日期', placeholder: '如：2025年6月' },
          ].map(({ key, label, placeholder }) => (
            <div key={key}>
              <label className="block text-sm text-gray-600 mb-1">{label}</label>
              <input type="text" value={coverData[key] || ''}
                onChange={e => setCoverData(prev => ({ ...prev, [key]: e.target.value }))}
                placeholder={placeholder}
                className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500" />
            </div>
          ))}
        </div>
      </div>

      {/* 摘要设置 */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
        <h3 className="font-semibold text-gray-700 mb-3">📝 摘要设置</h3>
        <div className="space-y-3">
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={showChineseAbstract} onChange={e => setShowChineseAbstract(e.target.checked)} className="rounded" />
            <span className="text-sm">包含中文摘要</span>
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={showEnglishAbstract} onChange={e => setShowEnglishAbstract(e.target.checked)} className="rounded" />
            <span className="text-sm">包含英文摘要</span>
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={pageBreakBetweenAbstracts} onChange={e => setPageBreakBetweenAbstracts(e.target.checked)} className="rounded" />
            <span className="text-sm">中英文摘要之间分页</span>
          </label>
        </div>
      </div>

      {/* 图片设置 */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
        <h3 className="font-semibold text-gray-700 mb-3">🖼️ 图片设置</h3>
        <div className="space-y-4">
          <div>
            <label className="block text-sm text-gray-600 mb-2">图片对齐方式</label>
            <div className="flex gap-2">
              {(['center', 'left', 'right'] as const).map(a => (
                <button key={a} onClick={() => setImageAlignment(a)}
                  className={`px-4 py-1.5 rounded-lg text-sm ${imageAlignment === a ? 'bg-emerald-500 text-white' : 'bg-gray-100 text-gray-600'}`}>
                  {a === 'center' ? '居中' : a === 'left' ? '左对齐' : '右对齐'}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="block text-sm text-gray-600 mb-2">图注位置</label>
            <div className="flex gap-2">
              {(['below', 'above'] as const).map(p => (
                <button key={p} onClick={() => setCaptionPosition(p)}
                  className={`px-4 py-1.5 rounded-lg text-sm ${captionPosition === p ? 'bg-emerald-500 text-white' : 'bg-gray-100 text-gray-600'}`}>
                  {p === 'below' ? '图片下方' : '图片上方'}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* 标题设置 */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
        <h3 className="font-semibold text-gray-700 mb-3">📚 章节标题设置</h3>
        <div className="space-y-4">
          <div>
            <label className="block text-sm text-gray-600 mb-2">一级标题编号格式</label>
            <div className="flex gap-2">
              <button onClick={() => { setH1Format('第{0}章'); setH1Style('chinese'); }}
                className={`px-4 py-1.5 rounded-lg text-sm ${h1Format === '第{0}章' ? 'bg-emerald-500 text-white' : 'bg-gray-100'}`}>
                第一章 / 第二章
              </button>
              <button onClick={() => { setH1Format('{0}.'); setH1Style('arabic'); }}
                className={`px-4 py-1.5 rounded-lg text-sm ${h1Format === '{0}.' ? 'bg-emerald-500 text-white' : 'bg-gray-100'}`}>
                1. / 2.
              </button>
              <button onClick={() => { setH1Format('none'); setH1Style('arabic'); }}
                className={`px-4 py-1.5 rounded-lg text-sm ${h1Format === 'none' ? 'bg-emerald-500 text-white' : 'bg-gray-100'}`}>
                不编号
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* 行距设置 */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
        <h3 className="font-semibold text-gray-700 mb-3">📏 正文行距</h3>
        <div className="flex items-center gap-4">
          <input type="range" min="1" max="3" step="0.25" value={lineSpacing}
            onChange={e => setLineSpacing(parseFloat(e.target.value))}
            className="flex-1" />
          <span className="text-sm font-medium text-gray-700 w-16">{lineSpacing}倍</span>
        </div>
        <div className="flex gap-2 mt-3">
          {[1.0, 1.25, 1.5, 2.0].map(v => (
            <button key={v} onClick={() => setLineSpacing(v)}
              className={`px-3 py-1 rounded-lg text-xs ${lineSpacing === v ? 'bg-emerald-500 text-white' : 'bg-gray-100'}`}>
              {v}倍
            </button>
          ))}
        </div>
      </div>

      {/* 生成按钮 */}
      <div className="flex flex-col items-center gap-3">
        <button onClick={handleFormat} disabled={isProcessing || !thesisFile}
          className="w-full sm:w-auto px-8 py-3 bg-gradient-to-r from-emerald-500 to-teal-500 text-white rounded-xl font-medium shadow-md hover:shadow-lg transition-all disabled:opacity-50">
          {isProcessing ? '格式化中...' : '📄 生成格式化论文'}
        </button>
        {error && <p className="text-red-500 text-sm">⚠️ {error}</p>}
      </div>

      {/* 结果统计 */}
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
          {stats.sectionsProcessed?.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-1">
              {stats.sectionsProcessed.map((s: string) => (
                <span key={s} className="px-2 py-0.5 bg-emerald-100 text-emerald-700 rounded-full text-xs">{s}</span>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 警告 */}
      {warnings.length > 0 && (
        <div className="bg-yellow-50 rounded-2xl border border-yellow-100 p-4">
          <h4 className="font-medium text-yellow-700 mb-2">⚠️ 注意事项</h4>
          <ul className="space-y-1">
            {warnings.map((w, i) => (
              <li key={i} className="text-sm text-yellow-600">• {w}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
