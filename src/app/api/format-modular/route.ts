import { NextRequest, NextResponse } from 'next/server';

function safeHeaderValue(obj: any): string {
  const json = JSON.stringify(obj);
  return json.replace(/[\u0080-\uffff]/g, (c) =>
    '\\u' + ('0000' + c.charCodeAt(0).toString(16)).slice(-4)
  );
}

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const thesisFile = formData.get('thesis') as File;
    const templateFile = formData.get('template') as File | null;
    const preset = (formData.get('preset') as string) || 'general';
    const coverDataStr = formData.get('coverData') as string;
    const configStr = formData.get('config') as string;

    if (!thesisFile) {
      return NextResponse.json({ error: '请上传论文文件' }, { status: 400 });
    }

    const thesisBuffer = await thesisFile.arrayBuffer();
    const templateBuffer = templateFile ? await templateFile.arrayBuffer() : null;

    let coverData: Record<string, string> | undefined;
    if (coverDataStr) {
      try { coverData = JSON.parse(coverDataStr); } catch {}
    }

    let configOverrides: any;
    if (configStr) {
      try { configOverrides = JSON.parse(configStr); } catch {}
    }

    const { formatThesisModular } = await import('@/lib/thesis/formatter');
    const result = await formatThesisModular(
      thesisBuffer, templateBuffer, preset, configOverrides, coverData
    );

    const rawName = thesisFile.name.replace(/\.docx$/i, '');
    const safeFileName = rawName.replace(/[^\x20-\x7E]/g, '_') + '_formatted.docx';
    const encodedName = encodeURIComponent(safeFileName);

    return new NextResponse(result.buffer, {
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'Content-Disposition': `attachment; filename*=UTF-8''${encodedName}`,
        'X-Format-Stats': safeHeaderValue(result.stats),
        'X-Format-Warnings': safeHeaderValue(result.warnings),
      },
    });
  } catch (error: any) {
    console.error('格式化失败:', error);
    return NextResponse.json(
      { error: '格式化失败', details: error.message, stack: error.stack?.substring(0, 500) },
      { status: 500 }
    );
  }
}

export async function GET() {
  const { getPresetList } = await import('@/lib/thesis/defaults');
  return NextResponse.json({ presets: getPresetList() });
}
