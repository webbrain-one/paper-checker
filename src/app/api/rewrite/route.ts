import { NextRequest, NextResponse } from 'next/server';
import { rewriteDocx } from '@/lib/docx-rewrite';
import { rewriteDocxV2 } from '@/lib/rewrite-v2';
import { rewriteDocxWithLLM } from '@/lib/docx-rewrite-llm';

function safeHeaderValue(obj: any): string {
  const json = JSON.stringify(obj);
  return json.replace(/[\u0080-\uffff]/g, (c) => {
    return '\\u' + ('0000' + c.charCodeAt(0).toString(16)).slice(-4);
  });
}

export async function POST(request: NextRequest) {
  try {
    const contentType = request.headers.get('content-type') || '';

    if (contentType.includes('multipart/form-data')) {
      const formData = await request.formData();
      const file = formData.get('file') as File;

      if (!file) {
        return NextResponse.json({ error: '请上传 DOCX 文件' }, { status: 400 });
      }

      const intensity = (formData.get('intensity') as 'light' | 'medium' | 'heavy') || 'medium';
      const engine = (formData.get('engine') as string) || 'v2'; // v1 | v2 | llm

      const buffer = await file.arrayBuffer();

      const rawName = file.name.replace(/\.docx$/i, '');
      const safeFileName = rawName.replace(/[^\x20-\x7E]/g, '_') + '_AI_reduced.docx';
      const encodedName = encodeURIComponent(safeFileName);

      if (engine === 'llm') {
        const result = await rewriteDocxWithLLM(buffer, { intensity, preserveKeyTerms: true });
        return new NextResponse(result.buffer, {
          headers: {
            'Content-Type': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
            'Content-Disposition': `attachment; filename*=UTF-8''${encodedName}`,
            'X-Rewrite-Stats': safeHeaderValue(result.stats),
            'X-Rewrite-Engine': 'llm',
          },
        });
      } else if (engine === 'v2' || engine === 'smart') {
        // V2 增强改写（推荐）
        const result = await rewriteDocxV2(buffer, {
          intensity,
          isAcademic: true,
        });
        return new NextResponse(result.buffer, {
          headers: {
            'Content-Type': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
            'Content-Disposition': `attachment; filename*=UTF-8''${encodedName}`,
            'X-Rewrite-Stats': safeHeaderValue(result.stats),
            'X-Rewrite-Engine': 'v2',
          },
        });
      } else {
        // V1 原始改写
        const strategiesStr = (formData.get('strategies') as string) || 'synonym,restructure,voice';
        const strategies = strategiesStr.split(',').filter(Boolean) as any[];
        const result = await rewriteDocx(buffer, { intensity, strategies, preserveKeyTerms: true });
        return new NextResponse(result.buffer, {
          headers: {
            'Content-Type': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
            'Content-Disposition': `attachment; filename*=UTF-8''${encodedName}`,
            'X-Rewrite-Stats': safeHeaderValue(result.stats),
            'X-Rewrite-Engine': 'v1',
          },
        });
      }
    } else {
      return NextResponse.json({ error: '请上传 DOCX 文件' }, { status: 400 });
    }
  } catch (error: any) {
    console.error('改写失败:', error);
    return NextResponse.json({ error: '改写失败', details: error.message }, { status: 500 });
  }
}
