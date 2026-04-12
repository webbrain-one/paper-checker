import { NextRequest, NextResponse } from 'next/server';
import { detectAIGC } from '@/lib/aigc';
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

    // 规则检测（快，免费）
    const ruleResult = detectAIGC(text);

    if (mode === 'rule') {
      return NextResponse.json({
        ...ruleResult,
        detectionMode: 'rule',
      });
    }

    // LLM 深度检测
    try {
      const llmResult = await detectAIGCWithLLM(text);

      if (mode === 'llm') {
        return NextResponse.json({
          ...llmResult,
          detectionMode: 'llm',
        });
      }

      // mode === 'both'：融合两个结果
      const fusedScore = Math.round(
        ruleResult.overallScore * 0.3 + llmResult.overallScore * 0.7
      );

      return NextResponse.json({
        overallScore: fusedScore,
        confidence: ruleResult.suspiciousSentences.length > 5 ? 'high' : 'medium',
        breakdown: {
          // 规则维度
          perplexity: ruleResult.breakdown.perplexity,
          burstiness: ruleResult.breakdown.burstiness,
          vocabulary: ruleResult.breakdown.vocabulary,
          syntactic: ruleResult.breakdown.syntactic,
          patterns: ruleResult.breakdown.patterns,
          coherence: ruleResult.breakdown.coherence,
          // LLM 维度
          styleConsistency: llmResult.styleConsistency,
          logicCoherence: llmResult.logicCoherence,
          personalVoice: llmResult.personalVoice,
          patternDensity: llmResult.patternDensity,
        },
        suspiciousSentences: [
          ...ruleResult.suspiciousSentences.slice(0, 5).map(s => ({ ...s, source: 'rule' })),
          ...llmResult.suspiciousPassages.slice(0, 5).map(s => ({
            text: s.text,
            score: s.score,
            reasons: [s.reason],
            paragraphIndex: 0,
            sentenceIndex: 0,
            suggestion: s.suggestion,
            source: 'llm',
          })),
        ],
        humanSignals: ruleResult.humanSignals,
        aiSignals: [
          ...ruleResult.aiSignals,
          ...(llmResult.overallScore > 60 ? ['LLM 深度分析显示较高的 AI 生成特征'] : []),
        ],
        summary: llmResult.summary,
        llmDetails: llmResult.details,
        detectionMode: 'both',
      });
    } catch (llmError: any) {
      // LLM 失败时降级到纯规则
      console.error('LLM 检测失败，降级到规则模式:', llmError);
      return NextResponse.json({
        ...ruleResult,
        detectionMode: 'rule-fallback',
        llmError: '深度分析暂时不可用，已降级为快速检测模式',
      });
    }
  } catch (error: any) {
    console.error('AIGC检测失败:', error);
    return NextResponse.json({ error: 'AIGC检测失败', details: error.message }, { status: 500 });
  }
}
