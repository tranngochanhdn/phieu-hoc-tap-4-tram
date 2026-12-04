import type { Metadata } from 'next';
import './globals.css';
import 'katex/dist/katex.min.css';

export const metadata: Metadata = {
  title: 'Phiếu Học Tập Tương Tác 4 Trạm - GDPT 2018',
  description: 'Nền tảng tạo và tổ chức hoạt động học tập tương tác 4 trạm dành cho giáo viên THPT.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi">
      <body className="bg-slate-50 text-slate-900 antialiased">{children}</body>
    </html>
  );
}
