import { NextRequest, NextResponse } from 'next/server';
import { checkPlagiarism } from '@/lib/plagiarism';

export async function POST(request: NextRequest) {
  try {
    const contentType = request.headers.get('content-type') || '';
    let text = '';

    if (contentType.includes('multipart/form-data')) {
      const formData = await request.formData();
      const file = formData.get('file') as File;
      if (file) {
        const mammoth = await import('mammoth');
        const result = await mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() });
        text = result.value;
      }
      const manualText = formData.get('text') as string;
      if (manualText) text = manualText;
    } else {
      const body = await request.json();
      text = body.text || '';
    }

    if (!text || text.length < 50) {
      return NextResponse.json({ error: '文本过短，至少需要50个字符' }, { status: 400 });
    }

    const result = await checkPlagiarism(text);
    return NextResponse.json(result);
  } catch (error: any) {
    console.error('查重失败:', error);
    return NextResponse.json({ error: '查重失败', details: error.message }, { status: 500 });
  }
}
