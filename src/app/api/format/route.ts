import { NextRequest, NextResponse } from 'next/server';
import { formatThesis, getAvailablePresets } from '@/lib/thesis-engine';

// 安全编码：确保 header 值只包含 ASCII
function safeHeaderValue(obj: any): string {
  const json = JSON.stringify(obj);
  // 将非 ASCII 字符转换为 Unicode 转义序列
  return json.replace(/[\u0080-\uffff]/g, (c) => {
    return '\\u' + ('0000' + c.charCodeAt(0).toString(16)).slice(-4);
  });
}

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const thesisFile = formData.get('thesis') as File;
    const templateFile = formData.get('template') as File | null;
    const preset = (formData.get('preset') as string) || 'general';
    const coverDataStr = formData.get('coverData') as string;
    const customStyleStr = formData.get('customStyle') as string;
    const includeAudit = formData.get('includeAudit') === 'true';

    if (!thesisFile) {
      return NextResponse.json({ error: '请上传论文文件' }, { status: 400 });
    }

    const thesisBuffer = await thesisFile.arrayBuffer();
    const templateBuffer = templateFile ? await templateFile.arrayBuffer() : null;

    let coverData: Record<string, string> | undefined;
    if (coverDataStr) {
      try { coverData = JSON.parse(coverDataStr); } catch {}
    }

    let customStyle: any;
    if (customStyleStr) {
      try { customStyle = JSON.parse(customStyleStr); } catch {}
    }

    const result = await formatThesis(thesisBuffer, templateBuffer, preset, coverData, customStyle);

    // 安全文件名：移除非 ASCII 字符避免 header 编码问题
    const rawName = thesisFile.name.replace(/\.docx$/i, '');
    const safeFileName = rawName.replace(/[^\x20-\x7E]/g, '_') + '_formatted.docx';
    const encodedName = encodeURIComponent(safeFileName);

    const headers: Record<string, string> = {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'Content-Disposition': `attachment; filename*=UTF-8''${encodedName}`,
      'X-Format-Stats': safeHeaderValue(result.stats),
    };

    if (includeAudit && result.audit) {
      headers['X-Audit-Report'] = safeHeaderValue({
        summary: result.audit.summary,
        risks: result.audit.risks,
        recommendations: result.audit.recommendations,
      });
    }

    return new NextResponse(result.buffer, { headers });
  } catch (error: any) {
    console.error('格式化失败:', error);
    return NextResponse.json({ error: '格式化失败', details: error.message }, { status: 500 });
  }
}

export async function GET() {
  return NextResponse.json({ presets: getAvailablePresets() });
}
