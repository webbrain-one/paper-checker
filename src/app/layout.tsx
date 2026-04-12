import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: '论文工具箱 - 查重 · AIGC检测 · 降重 · 格式化',
  description: '一站式论文工具：查重检测、AIGC分析、智能降重、毕业论文格式化。支持 .docx 文件上传，保留原始格式。',
  keywords: '论文查重, AI检测, AIGC, 降重, 论文格式化, 毕业论文',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}
