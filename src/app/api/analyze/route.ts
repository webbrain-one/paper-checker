import { NextRequest, NextResponse } from 'next/server';
import { analyzePaper } from '@/lib/analyzer';
import { detectAIText } from '@/lib/ai-detector';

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

    // 重复率检测（使用原有引擎）
    const plagiarismResult = analyzePaper(text);
    
    // AI 检测（使用增强引擎）
    const aiResult = detectAIText(text);

    // 合并结果
    const result = {
      totalChars: plagiarismResult.totalChars,
      plagiarism: plagiarismResult.plagiarism,
      aiDetection: {
        overallRate: aiResult.overallScore,
        confidence: aiResult.confidence,
        breakdown: aiResult.breakdown,
        sentences: aiResult.suspiciousSentences.map(s => ({
          text: s.text,
          startIndex: 0,
          endIndex: s.text.length,
          aiProbability: s.score,
          reasons: s.reasons,
        })),
        humanSignals: aiResult.humanSignals,
        aiSignals: aiResult.aiSignals,
      },
      summary: {
        riskLevel: getRiskLevel(plagiarismResult.plagiarism.overallRate, aiResult.overallScore),
        suggestions: generateSuggestions(plagiarismResult.plagiarism.overallRate, aiResult),
      },
    };

    return NextResponse.json(result);
  } catch (error) {
    console.error('Analysis error:', error);
    return NextResponse.json(
      { error: '分析失败，请稍后重试' },
      { status: 500 }
    );
  }
}

function getRiskLevel(plagiarismRate: number, aiRate: number): 'low' | 'medium' | 'high' {
  if (plagiarismRate > 30 || aiRate > 65) return 'high';
  if (plagiarismRate > 15 || aiRate > 40) return 'medium';
  return 'low';
}

function generateSuggestions(plagiarismRate: number, aiResult: any): string[] {
  const suggestions: string[] = [];
  
  if (plagiarismRate > 20) {
    suggestions.push('重复率偏高，建议对高相似段落进行改写');
  }
  
  if (aiResult.overallScore > 60) {
    suggestions.push(`AI 检测率 ${aiResult.overallScore}%，置信度：${aiResult.confidence}`);
    suggestions.push('建议增加个人观点和独特论述，减少公式化表达');
  }
  
  if (aiResult.aiSignals.length > 2) {
    suggestions.push(`检测到 ${aiResult.aiSignals.length} 个 AI 特征：${aiResult.aiSignals.slice(0, 2).join('；')}`);
  }
  
  if (aiResult.suspiciousSentences.length > 3) {
    suggestions.push(`发现 ${aiResult.suspiciousSentences.length} 个疑似 AI 句子，建议逐一修改`);
  }
  
  if (suggestions.length === 0) {
    suggestions.push('文本质量良好，未发现明显问题');
  }
  
  return suggestions;
}
