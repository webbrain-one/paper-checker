import { NextRequest, NextResponse } from 'next/server';
import { checkWithDatabases } from '@/lib/database-checker';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { text, options } = body;

    if (!text || typeof text !== 'string') {
      return NextResponse.json(
        { error: '请提供论文文本' },
        { status: 400 }
      );
    }

    if (text.length < 100) {
      return NextResponse.json(
        { error: '文本太短，数据库查重需要至少100个字符' },
        { status: 400 }
      );
    }

    const result = await checkWithDatabases(text, options);
    return NextResponse.json(result);
  } catch (error) {
    console.error('Database check error:', error);
    return NextResponse.json(
      { error: '数据库查重失败，请稍后重试' },
      { status: 500 }
    );
  }
}
