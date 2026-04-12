import { NextRequest, NextResponse } from 'next/server';
import { writeFile, unlink, readFile, mkdir } from 'fs/promises';
import { join } from 'path';
import { exec } from 'child_process';
import { promisify } from 'util';
import { existsSync } from 'fs';

const execAsync = promisify(exec);

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const thesisFile = formData.get('thesis') as File;
    const templateFile = formData.get('template') as File;
    
    if (!thesisFile) {
      return NextResponse.json({ error: '请上传论文文件' }, { status: 400 });
    }
    
    if (!templateFile) {
      return NextResponse.json({ error: '请上传模板文件' }, { status: 400 });
    }

    // 创建临时目录
    const tmpDir = '/tmp/thesis_formatter';
    if (!existsSync(tmpDir)) {
      await mkdir(tmpDir, { recursive: true });
    }

    // 保存上传的文件
    const timestamp = Date.now();
    const thesisPath = join(tmpDir, `thesis_${timestamp}.docx`);
    const templatePath = join(tmpDir, `template_${timestamp}.docx`);
    const outputPath = join(tmpDir, `output_${timestamp}.docx`);
    
    const thesisBuffer = Buffer.from(await thesisFile.arrayBuffer());
    const templateBuffer = Buffer.from(await templateFile.arrayBuffer());
    
    await writeFile(thesisPath, thesisBuffer);
    await writeFile(templatePath, templateBuffer);

    try {
      // 调用 Python 脚本
      const scriptPath = join(process.cwd(), 'scripts', 'main.py');
      const command = `python3 "${scriptPath}" "${templatePath}" "${thesisPath}" "${outputPath}"`;
      
      console.log('执行命令:', command);
      const { stdout, stderr } = await execAsync(command, { timeout: 120000 });
      
      console.log('STDOUT:', stdout);
      if (stderr) {
        console.log('STDERR:', stderr);
      }

      // 检查输出文件是否存在
      if (!existsSync(outputPath)) {
        throw new Error('输出文件未生成');
      }

      // 读取生成的文件
      const outputBuffer = await readFile(outputPath);
      
      // 清理临时文件
      await unlink(thesisPath).catch(() => {});
      await unlink(templatePath).catch(() => {});
      await unlink(outputPath).catch(() => {});

      // 返回文件
      const filename = thesisFile.name.replace('.docx', '') + '_格式化.docx';
      return new NextResponse(outputBuffer, {
        headers: {
          'Content-Type': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          'Content-Disposition': `attachment; filename="${encodeURIComponent(filename)}"`,
        },
      });

    } catch (error) {
      // 清理临时文件
      await unlink(thesisPath).catch(() => {});
      await unlink(templatePath).catch(() => {});
      await unlink(outputPath).catch(() => {});
      
      console.error('Python 脚本执行失败:', error);
      return NextResponse.json({ 
        error: '格式化失败', 
        details: (error as Error).message 
      }, { status: 500 });
    }

  } catch (error) {
    console.error('请求处理失败:', error);
    return NextResponse.json({ 
      error: '请求处理失败', 
      details: (error as Error).message 
    }, { status: 500 });
  }
}
