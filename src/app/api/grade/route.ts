import { NextRequest, NextResponse } from 'next/server';
import { writeFile, readFile, mkdir } from 'fs/promises';
import { join } from 'path';
import { existsSync } from 'fs';

function safeHeaderValue(obj: any): string {
  const json = JSON.stringify(obj);
  return json.replace(/[\u0080-\uffff]/g, (c) =>
    '\\u' + ('0000' + c.charCodeAt(0).toString(16)).slice(-4)
  );
}

const LEADERBOARD_PATH = '/tmp/thesis_leaderboard.json';

async function loadLeaderboard(): Promise<any[]> {
  try {
    const data = await readFile(LEADERBOARD_PATH, 'utf-8');
    return JSON.parse(data);
  } catch {
    return [];
  }
}

async function saveLeaderboard(entries: any[]) {
  try {
    // 不保存文件名，只保留用户ID、分数、等级、时间
    const cleanEntries = entries.map(e => ({
      userId: e.userId,
      score: e.score,
      grade: e.grade,
      timestamp: e.timestamp,
    }));
    await writeFile(LEADERBOARD_PATH, JSON.stringify(cleanEntries, null, 2));
  } catch (e) {
    console.error('Save leaderboard failed:', e);
  }
}

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get('file') as File;
    const userId = (formData.get('userId') as string || '').trim();

    if (!file) {
      return NextResponse.json({ error: '请上传 DOCX 文件' }, { status: 400 });
    }

    if (!userId) {
      return NextResponse.json({ error: '请输入学号/昵称作为ID' }, { status: 400 });
    }

    if (userId.length > 30) {
      return NextResponse.json({ error: 'ID不能超过30个字符' }, { status: 400 });
    }

    const buffer = await file.arrayBuffer();

    // 解析论文
    const { parseThesis } = await import('@/lib/grade/parser');
    const analysis = await parseThesis(buffer, file.name);

    // 评分
    const { scoreThesis } = await import('@/lib/grade/scorer');
    const result = scoreThesis(analysis, userId);

    // 保存到排行榜
    const leaderboard = await loadLeaderboard();
    // 如果已存在同ID，更新分数（取最高分）
    const existingIdx = leaderboard.findIndex(e => e.userId === userId);
    if (existingIdx >= 0) {
      if (result.totalScore > leaderboard[existingIdx].score) {
        leaderboard[existingIdx] = {
          userId,
          score: result.totalScore,
          grade: result.grade,
          timestamp: result.timestamp,
        };
      }
    } else {
      leaderboard.push({
        userId,
        score: result.totalScore,
        grade: result.grade,
        timestamp: result.timestamp,
      });
    }
    // 按分数排序，保留前100
    leaderboard.sort((a, b) => b.score - a.score);
    await saveLeaderboard(leaderboard.slice(0, 100));

    return NextResponse.json({
      ...result,
      rank: result.rank,
      leaderboardPosition: leaderboard.findIndex(e => e.userId === userId) + 1,
    });
  } catch (error: any) {
    console.error('评分失败:', error);
    return NextResponse.json(
      { error: '评分失败', details: error.message },
      { status: 500 }
    );
  }
}

export async function GET() {
  const leaderboard = await loadLeaderboard();
  return NextResponse.json({ leaderboard });
}
