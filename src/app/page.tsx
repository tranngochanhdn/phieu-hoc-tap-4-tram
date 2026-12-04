'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { Sparkles, QrCode, ArrowRight, PlayCircle, BookOpen, Users, Clock } from 'lucide-react';

export default function HomePage() {
  const [accessCode, setAccessCode] = useState('');
  const [publicWorksheets, setPublicWorksheets] = useState<any[]>([]);
  const router = useRouter();
  const supabase = createClient();

  useEffect(() => {
    async function loadPublic() {
      const { data } = await supabase
        .from('worksheets')
        .select('id, code, title, subject, grade, teacher_name, duration_minutes')
        .eq('is_public', true)
        .eq('status', 'published')
        .order('created_at', { ascending: false })
        .limit(6);
      if (data) setPublicWorksheets(data);
    }
    loadPublic();
  }, []);

  const handleJoin = (e: React.FormEvent) => {
    e.preventDefault();
    if (accessCode.trim()) {
      router.push(`/study/${accessCode.trim().toUpperCase()}`);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 flex flex-col">
      <header className="bg-white border-b border-slate-200 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 bg-indigo-600 rounded-xl flex items-center justify-center text-white font-bold text-xl shadow-md">
              4T
            </div>
            <div>
              <span className="font-bold text-lg text-slate-900 block leading-tight">PHIẾU HỌC TẬP TƯƠNG TÁC 4 TRẠM</span>
              <span className="text-xs text-indigo-600 font-medium">Chuẩn Chương trình GDPT 2018</span>
            </div>
          </div>
          <div className="flex items-center space-x-3">
            <a href="#huong-dan" className="hidden sm:inline text-sm font-medium text-slate-600 hover:text-indigo-600">
              Hướng dẫn
            </a>
            <Link
              href="/login"
              className="inline-flex items-center space-x-2 bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-xl font-semibold text-sm transition shadow-sm"
            >
              <span>GIÁO VIÊN ĐĂNG NHẬP</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </header>

      <section className="bg-gradient-to-b from-indigo-50/80 via-white to-slate-50 py-14 px-4 sm:px-6 lg:px-8 border-b border-slate-200">
        <div className="max-w-4xl mx-auto text-center">
          <div className="inline-flex items-center space-x-2 bg-indigo-100 text-indigo-800 px-3.5 py-1 rounded-full text-xs font-semibold mb-5">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Nền tảng Tổ chức Dạy học Tích cực Dành cho Giáo viên & Học sinh THPT</span>
          </div>
          <h1 className="text-3xl sm:text-5xl font-extrabold text-slate-900 tracking-tight mb-5">
            Chinh phục Kiến thức qua <br />
            <span className="text-indigo-600">Mô hình 4 Trạm Tương Tác</span>
          </h1>
          <p className="text-base sm:text-lg text-slate-600 mb-8 max-w-2xl mx-auto">
            Khám phá – Tìm hiểu – Luyện tập – Vận dụng. Tích hợp mật mã mở khóa từng trạm, đồng hồ thời gian thực và chấm điểm tự động.
          </p>

          <div className="bg-white p-3 rounded-2xl shadow-xl max-w-md mx-auto border border-slate-200">
            <form onSubmit={handleJoin} className="flex gap-2">
              <div className="relative flex-1">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                  <QrCode className="w-5 h-5" />
                </div>
                <input
                  type="text"
                  placeholder="Nhập mã phiếu (VD: HOA12-01)"
                  value={accessCode}
                  onChange={(e) => setAccessCode(e.target.value)}
                  className="w-full pl-11 pr-3 py-3 bg-slate-50 border border-slate-300 rounded-xl text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 font-bold uppercase text-sm"
                  required
                />
              </div>
              <button
                type="submit"
                className="bg-indigo-600 hover:bg-indigo-700 text-white px-5 py-3 rounded-xl font-bold text-sm transition flex items-center space-x-1.5 shadow-md shrink-0"
              >
                <span>HỌC SINH VÀO HỌC</span>
                <PlayCircle className="w-4 h-4" />
              </button>
            </form>
          </div>
        </div>
      </section>

      {/* Danh sách phiếu công khai */}
      {publicWorksheets.length > 0 && (
        <section className="py-12 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-xl font-bold text-slate-900">Phiếu Học Tập Đang Công Khai</h2>
            <span className="text-xs text-slate-500">Nhấn vào phiếu để tham gia ngay</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {publicWorksheets.map((ws) => (
              <div key={ws.id} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm hover:shadow-md transition flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between text-xs font-semibold mb-2">
                    <span className="bg-indigo-50 text-indigo-700 px-2.5 py-1 rounded-lg">{ws.subject} • {ws.grade}</span>
                    <span className="font-mono text-slate-500">Mã: {ws.code}</span>
                  </div>
                  <h3 className="font-bold text-base text-slate-900 mb-2">{ws.title}</h3>
                  <p className="text-xs text-slate-500 mb-4">GV: {ws.teacher_name || 'Giáo viên bộ môn'} • {ws.duration_minutes} phút</p>
                </div>
                <Link
                  href={`/study/${ws.code}`}
                  className="w-full text-center bg-slate-900 hover:bg-indigo-600 text-white py-2.5 rounded-xl text-xs font-bold transition"
                >
                  Tham Gia Phiếu Này
                </Link>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Hướng dẫn sử dụng */}
      <section id="huong-dan" className="py-12 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full">
        <h2 className="text-xl font-bold text-slate-900 mb-6 text-center">Quy Trình Sử Dụng Nền Tảng</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
            <h3 className="font-bold text-indigo-700 text-base mb-3 flex items-center space-x-2">
              <BookOpen className="w-5 h-5" />
              <span>Dành cho Giáo viên</span>
            </h3>
            <ol className="list-decimal list-inside space-y-2 text-sm text-slate-600">
              <li>Đăng nhập tài khoản giáo viên và tạo Phiếu học tập mới.</li>
              <li>Thiết lập thông tin bài học, mục tiêu GDPT 2018 và nội dung 4 trạm.</li>
              <li>Cài đặt mật mã mở khóa từng trạm, điểm số và thời gian làm bài.</li>
              <li>Chia sẻ Link hoặc mã QR cho học sinh và theo dõi trên Live Dashboard.</li>
              <li>Chấm tự luận và xuất báo cáo Excel 3 sheets toàn lớp.</li>
            </ol>
          </div>
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
            <h3 className="font-bold text-emerald-700 text-base mb-3 flex items-center space-x-2">
              <Users className="w-5 h-5" />
              <span>Dành cho Học sinh</span>
            </h3>
            <ol className="list-decimal list-inside space-y-2 text-sm text-slate-600">
              <li>Quét mã QR hoặc nhập mã phiếu học tập tại trang chủ.</li>
              <li>Nhập Họ tên (hoặc Tên nhóm) và Lớp, không cần tạo tài khoản.</li>
              <li>Hoàn thành nhiệm vụ Trạm 1 để nhận mật mã mở khóa Trạm 2, 3, 4.</li>
              <li>Theo dõi thanh tiến độ, đồng hồ đếm ngược và nhấn Nộp bài bất kỳ lúc nào.</li>
            </ol>
          </div>
        </div>
      </section>

      <footer className="mt-auto bg-white border-t border-slate-200 py-6 text-center text-xs text-slate-500">
        Hệ thống Phiếu Học Tập Tương Tác 4 Trạm — Hỗ trợ dạy học phát triển phẩm chất & năng lực học sinh THPT.
      </footer>
    </div>
  );
}
