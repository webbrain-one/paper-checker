import { NextRequest, NextResponse } from 'next/server';
import { analyzePaper } from '@/lib/analyzer';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { text } = body;

    if (!text || typeof text !== 'string') {
      return NextResponse.json(
        { error: '请提供论文文本' },
        { status: 400 }
      );
    }

    if (text.length < 50) {
      return NextResponse.json(
        { error: '文本太短，请输入至少50个字符' },
        { status: 400 }
      );
    }

    if (text.length > 500000) {
      return NextResponse.json(
        { error: '文本太长，请限制在50万字符以内' },
        { status: 400 }
      );
    }

    const result = analyzePaper(text);
    return NextResponse.json(result);
  } catch (error) {
    console.error('Analysis error:', error);
    return NextResponse.json(
      { error: '分析失败，请稍后重试' },
      { status: 500 }
    );
  }
}
