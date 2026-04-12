import { NextRequest, NextResponse } from 'next/server';
import { writeFile, unlink, readFile, mkdir } from 'fs/promises';
import { join } from 'path';
import { exec } from 'child_process';
import { promisify } from 'util';
import { existsSync } from 'fs';

const execAsync = promisify(exec);

export async function POST(request: NextRequest) {
  const tmpDir = '/tmp/thesis_v8';
  const timestamp = Date.now();
  
  try {
    const formData = await request.formData();
    const thesisFile = formData.get('thesis') as File;
    const templateFile = formData.get('template') as File;
    
    if (!thesisFile || !templateFile) {
      return NextResponse.json({ error: '请上传论文和模板文件' }, { status: 400 });
    }

    if (!existsSync(tmpDir)) {
      await mkdir(tmpDir, { recursive: true });
    }

    const thesisPath = join(tmpDir, `thesis_${timestamp}.docx`);
    const templatePath = join(tmpDir, `template_${timestamp}.docx`);
    const outputPath = join(tmpDir, `output_${timestamp}.docx`);
    
    await writeFile(thesisPath, Buffer.from(await thesisFile.arrayBuffer()));
    await writeFile(templatePath, Buffer.from(await templateFile.arrayBuffer()));

    try {
      const scriptPath = join(process.cwd(), 'scripts', 'main.py');
      const { stdout, stderr } = await execAsync(
        `python3 "${scriptPath}" "${templatePath}" "${thesisPath}" "${outputPath}"`,
        { timeout: 120000 }
      );
      
      console.log('STDOUT:', stdout);
      if (stderr) console.log('STDERR:', stderr);

      if (!existsSync(outputPath)) {
        throw new Error('输出文件未生成');
      }

      const outputBuffer = await readFile(outputPath);
      
      await unlink(thesisPath).catch(() => {});
      await unlink(templatePath).catch(() => {});
      await unlink(outputPath).catch(() => {});

      return new NextResponse(outputBuffer, {
        headers: {
          'Content-Type': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          'Content-Disposition': `attachment; filename="${encodeURIComponent(thesisFile.name.replace('.docx', '') + '_formatted.docx')}"`,
        },
      });

    } catch (error) {
      await unlink(thesisPath).catch(() => {});
      await unlink(templatePath).catch(() => {});
      await unlink(outputPath).catch(() => {});
      
      console.error('处理失败:', error);
      return NextResponse.json({ error: '格式化失败', details: (error as Error).message }, { status: 500 });
    }

  } catch (error) {
    console.error('请求失败:', error);
    return NextResponse.json({ error: '请求失败', details: (error as Error).message }, { status: 500 });
  }
}
