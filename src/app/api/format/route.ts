import { NextRequest, NextResponse } from 'next/server';
import { formatThesis, getAvailablePresets } from '@/lib/thesis-engine';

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

    const safeName = thesisFile.name.replace('.docx', '') + '_formatted.docx';
    const encodedName = encodeURIComponent(safeName);

    const headers: Record<string, string> = {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'Content-Disposition': `attachment; filename*=UTF-8''${encodedName}`,
      'X-Format-Stats': JSON.stringify(result.stats),
    };

    if (includeAudit && result.audit) {
      headers['X-Audit-Report'] = JSON.stringify({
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
