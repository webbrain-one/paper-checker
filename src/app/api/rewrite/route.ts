import { NextRequest, NextResponse } from 'next/server';
import { rewriteDocx } from '@/lib/docx-rewrite';

// 安全编码：确保 header 值只包含 ASCII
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
      // DOCX 文件改写模式
      const formData = await request.formData();
      const file = formData.get('file') as File;

      if (!file) {
        return NextResponse.json({ error: '请上传 DOCX 文件' }, { status: 400 });
      }

      const intensity = (formData.get('intensity') as 'light' | 'medium' | 'heavy') || 'medium';
      const strategiesStr = (formData.get('strategies') as string) || 'synonym,restructure,voice';
      const strategies = strategiesStr.split(',').filter(Boolean) as any[];

      const buffer = await file.arrayBuffer();
      const result = await rewriteDocx(buffer, {
        intensity,
        strategies,
        preserveKeyTerms: true,
      });

      // 安全文件名
      const rawName = file.name.replace(/\.docx$/i, '');
      const safeFileName = rawName.replace(/[^\x20-\x7E]/g, '_') + '_AI_reduced.docx';
      const encodedName = encodeURIComponent(safeFileName);

      // 返回改写后的 DOCX 文件
      return new NextResponse(result.buffer, {
        headers: {
          'Content-Type': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          'Content-Disposition': `attachment; filename*=UTF-8''${encodedName}`,
          'X-Rewrite-Stats': safeHeaderValue(result.stats),
        },
      });
    } else {
      // 纯文本改写模式
      const body = await request.json();
      const { text, options } = body;

      if (!text || text.length < 20) {
        return NextResponse.json({ error: '文本过短' }, { status: 400 });
      }

      // 简单的文本改写（用于预览）
      const { rewriteDocx: _unused, ...lib } = await import('@/lib/docx-rewrite');
      // 对于纯文本，我们返回一个简单的 JSON 结果
      // 实际改写逻辑在 DOCX 模式中

      return NextResponse.json({
        message: '请上传 DOCX 文件以保留格式进行改写',
        suggestion: '使用文件上传模式可保留所有原始格式',
      });
    }
  } catch (error: any) {
    console.error('改写失败:', error);
    return NextResponse.json({ error: '改写失败', details: error.message }, { status: 500 });
  }
}
