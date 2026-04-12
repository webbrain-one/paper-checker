import { NextRequest, NextResponse } from 'next/server';
import { detectAIGCV2 } from '@/lib/aigc-v2';
import { detectAIGCWithLLM } from '@/lib/aigc-llm';

export async function POST(request: NextRequest) {
  try {
    const contentType = request.headers.get('content-type') || '';
    let text = '';
    let mode = 'rule'; // rule | llm | both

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
      mode = (formData.get('mode') as string) || 'rule';
    } else {
      const body = await request.json();
      text = body.text || '';
      mode = body.mode || 'rule';
    }

    if (!text || text.length < 50) {
      return NextResponse.json({ error: '文本过短，至少需要50个字符' }, { status: 400 });
    }

    // V2 规则引擎（增强版）
    const ruleResult = detectAIGCV2(text);

    if (mode === 'rule') {
      return NextResponse.json({
        ...ruleResult,
        detectionMode: 'rule',
        engineVersion: 'v2',
      });
    }

    // LLM 深度检测
    try {
      const llmResult = await detectAIGCWithLLM(text);

      if (mode === 'llm') {
        return NextResponse.json({
          ...llmResult,
          detectionMode: 'llm',
          engineVersion: 'v2',
        });
      }

      // mode === 'both'
      const fusedScore = Math.round(
        ruleResult.overallScore * 0.4 + llmResult.overallScore * 0.6
      );

      return NextResponse.json({
        overallScore: fusedScore,
        confidence: ruleResult.confidence,
        breakdown: {
          ...ruleResult.breakdown,
          styleConsistency: llmResult.styleConsistency,
          logicCoherence: llmResult.logicCoherence,
          personalVoice: llmResult.personalVoice,
          patternDensity: llmResult.patternDensity,
        },
        issues: ruleResult.issues,
        suspiciousSentences: [
          ...ruleResult.suspiciousSentences.slice(0, 5).map(s => ({ ...s, source: 'rule' })),
          ...llmResult.suspiciousPassages.slice(0, 5).map(s => ({
            text: s.text,
            score: s.score,
            reasons: [s.reason],
            suggestion: s.suggestion,
            paragraphIndex: 0,
            sentenceIndex: 0,
            source: 'llm',
          })),
        ],
        humanSignals: ruleResult.humanSignals,
        aiSignals: [
          ...ruleResult.aiSignals,
          ...(llmResult.overallScore > 60 ? ['LLM 深度分析显示较高的 AI 生成特征'] : []),
        ],
        summary: llmResult.summary || ruleResult.summary,
        llmDetails: llmResult.details,
        detectionMode: 'both',
        engineVersion: 'v2',
      });
    } catch (llmError: any) {
      console.error('LLM 检测失败，降级到规则模式:', llmError);
      return NextResponse.json({
        ...ruleResult,
        detectionMode: 'rule-fallback',
        engineVersion: 'v2',
        llmError: '深度分析暂时不可用，已降级为增强规则检测',
      });
    }
  } catch (error: any) {
    console.error('AIGC检测失败:', error);
    return NextResponse.json({ error: 'AIGC检测失败', details: error.message }, { status: 500 });
  }
}
