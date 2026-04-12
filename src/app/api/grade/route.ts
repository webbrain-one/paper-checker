import { NextRequest, NextResponse } from 'next/server';

function safeHeaderValue(obj: any): string {
  const json = JSON.stringify(obj);
  return json.replace(/[\u0080-\uffff]/g, (c) =>
    '\\u' + ('0000' + c.charCodeAt(0).toString(16)).slice(-4)
  );
}

// 用内存存储排行榜（每次冷启动重置，但至少不会崩溃）
let leaderboardCache: any[] = [];
let cacheLoaded = false;

async function loadLeaderboard(): Promise<any[]> {
  if (cacheLoaded) return leaderboardCache;
  try {
    const { readFile } = await import('fs/promises');
    const data = await readFile('/tmp/thesis_leaderboard.json', 'utf-8');
    leaderboardCache = JSON.parse(data);
    cacheLoaded = true;
  } catch {
    leaderboardCache = [];
    cacheLoaded = true;
  }
  return leaderboardCache;
}

async function saveLeaderboardSafe(entries: any[]) {
  try {
    const { writeFile } = await import('fs/promises');
    const cleanEntries = entries.map(e => ({
      userId: e.userId,
      score: e.score,
      grade: e.grade,
      timestamp: e.timestamp,
    }));
    await writeFile('/tmp/thesis_leaderboard.json', JSON.stringify(cleanEntries));
    leaderboardCache = cleanEntries;
  } catch (e) {
    // 保存失败不影响评分
    console.warn('Leaderboard save failed (non-critical):', e);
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

    // 排行榜（失败不影响评分结果）
    let position = 0;
    try {
      const leaderboard = await loadLeaderboard();
      const existingIdx = leaderboard.findIndex(e => e.userId === userId);
      if (existingIdx >= 0) {
        if (result.totalScore > leaderboard[existingIdx].score) {
          leaderboard[existingIdx] = { userId, score: result.totalScore, grade: result.grade, timestamp: result.timestamp };
        }
      } else {
        leaderboard.push({ userId, score: result.totalScore, grade: result.grade, timestamp: result.timestamp });
      }
      leaderboard.sort((a, b) => b.score - a.score);
      position = leaderboard.findIndex(e => e.userId === userId) + 1;
      await saveLeaderboardSafe(leaderboard.slice(0, 100));
    } catch (e) {
      console.warn('Leaderboard operation failed:', e);
    }

    return NextResponse.json({ ...result, leaderboardPosition: position || undefined });
  } catch (error: any) {
    console.error('评分失败:', error);
    return NextResponse.json({ error: '评分失败', details: error.message }, { status: 500 });
  }
}

export async function GET() {
  const leaderboard = await loadLeaderboard();
  return NextResponse.json({ leaderboard });
}
