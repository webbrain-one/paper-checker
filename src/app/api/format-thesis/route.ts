import { NextRequest, NextResponse } from 'next/server';
import { writeFile, unlink, readFile } from 'fs/promises';
import { join } from 'path';
import { exec } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get('file') as File;
    
    if (!file) {
      return NextResponse.json({ error: '请上传论文文件' }, { status: 400 });
    }

    // 保存上传的文件
    const buffer = Buffer.from(await file.arrayBuffer());
    const inputPath = join('/tmp', `input_${Date.now()}.docx`);
    const outputPath = join('/tmp', `output_${Date.now()}.docx`);
    
    await writeFile(inputPath, buffer);

    try {
      // 调用 Python 脚本
      const scriptPath = join(process.cwd(), 'scripts', 'thesis_processor.py');
      const command = `python3 "${scriptPath}" "${inputPath}" "${outputPath}"`;
      
      console.log('执行命令:', command);
      const { stdout, stderr } = await execAsync(command, { timeout: 60000 });
      
      console.log('STDOUT:', stdout);
      if (stderr) {
        console.log('STDERR:', stderr);
      }

      // 读取生成的文件
      const outputBuffer = await readFile(outputPath);
      
      // 清理临时文件
      await unlink(inputPath).catch(() => {});
      await unlink(outputPath).catch(() => {});

      // 返回文件
      return new NextResponse(outputBuffer, {
        headers: {
          'Content-Type': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          'Content-Disposition': `attachment; filename="${encodeURIComponent(file.name.replace('.docx', '') + '_格式化.docx')}"`,
        },
      });

    } catch (error) {
      // 清理临时文件
      await unlink(inputPath).catch(() => {});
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
