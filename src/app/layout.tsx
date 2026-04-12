import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: '论文查重降重工具 - Paper Checker',
  description: '智能论文查重、AI检测、一键降重工具。支持中英文论文，基于文本特征分析，有效降低重复率和AI检测率。',
  keywords: '论文查重, 降重, AI检测, 论文降重, 重复率检测, Paper Checker',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="zh-CN">
      <head>
        <link rel="icon" href="data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><text y='.9em' font-size='90'>📝</text></svg>" />
      </head>
      <body>{children}</body>
    </html>
  );
}
