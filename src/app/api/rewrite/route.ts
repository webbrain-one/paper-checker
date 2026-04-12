import { NextRequest, NextResponse } from 'next/server';
import { rewriteText } from '@/lib/rewriter';
import { splitParagraphs } from '@/lib/analyzer';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { text, options } = body;

    if (!text || typeof text !== 'string') {
      return NextResponse.json(
        { error: '请提供需要改写的文本' },
        { status: 400 }
      );
    }

    if (text.length < 20) {
      return NextResponse.json(
        { error: '文本太短，请输入至少20个字符' },
        { status: 400 }
      );
    }

    // 如果文本较长，按段落处理
    const paragraphs = splitParagraphs(text);
    
    if (paragraphs.length > 1) {
      const results = paragraphs.map(p => rewriteText(p, options));
      return NextResponse.json({
        mode: 'paragraphs',
        results,
        totalChanges: results.reduce((sum, r) => sum + r.changes.length, 0),
        rewritten: results.map(r => r.rewritten).join('\n\n'),
      });
    }

    const result = rewriteText(text, options);
    return NextResponse.json({
      mode: 'single',
      ...result,
    });
  } catch (error) {
    console.error('Rewrite error:', error);
    return NextResponse.json(
      { error: '改写失败，请稍后重试' },
      { status: 500 }
    );
  }
}
