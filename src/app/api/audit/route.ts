import { NextRequest, NextResponse } from 'next/server';
import { auditDocx } from '@/lib/docx-audit';

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get('file') as File;

    if (!file) {
      return NextResponse.json({ error: '请上传 DOCX 文件' }, { status: 400 });
    }

    const buffer = await file.arrayBuffer();
    const report = await auditDocx(buffer);

    return NextResponse.json(report);
  } catch (error: any) {
    console.error('审计失败:', error);
    return NextResponse.json({ error: '审计失败', details: error.message }, { status: 500 });
  }
}
