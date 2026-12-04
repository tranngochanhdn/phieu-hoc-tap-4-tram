'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { QRCodeSVG } from 'qrcode.react';
import { Plus, Edit, Copy, Trash2, Activity, BarChart3, QrCode, ExternalLink, X } from 'lucide-react';

export default function TeacherDashboardPage() {
  const [worksheets, setWorksheets] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [qrModal, setQrModal] = useState<any>(null);
  const router = useRouter();
  const supabase = createClient();

  const fetchWorksheets = async () => {
    setLoading(true);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      router.push('/login');
      return;
    }
    const { data } = await supabase
      .from('worksheets')
      .select('*')
      .eq('teacher_id', user.id)
      .order('created_at', { ascending: false });
    if (data) setWorksheets(data);
    setLoading(false);
  };

  useEffect(() => {
    fetchWorksheets();
  }, []);

  // Tạo phiếu mới mặc định 4 trạm trong CSDL thật
  const handleCreateWorksheet = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const { data: profile } = await supabase.from('profiles').select('*').eq('id', user.id).single();
    const randomCode = 'PHT-' + Math.random().toString(36).substring(2, 7).toUpperCase();

    const { data: newWs, error } = await supabase
      .from('worksheets')
      .insert({
        teacher_id: user.id,
        code: randomCode,
        school_name: profile?.school_name || 'Trường THPT Cẩm Lệ',
        department: profile?.department || 'Tổ Chuyên Môn',
        subject: profile?.subject || 'Hóa học',
        grade: 'Khối 12',
        title: 'Phiếu Học Tập Tương Tác Mới',
        teacher_name: profile?.full_name || 'Giáo viên',
        duration_minutes: 45,
        status: 'published',
        is_public: true,
      })
      .select()
      .single();

    if (error || !newWs) {
      alert('Lỗi tạo phiếu: ' + error?.message);
      return;
    }

    // Khởi tạo sẵn 4 trạm chuẩn GDPT 2018
    const defaultStations = [
      { worksheet_id: newWs.id, order_index: 1, title: 'Trạm 1: KHÁM PHÁ', color: '#2563EB', unlock_passcode: null, max_score: 2.5 },
      { worksheet_id: newWs.id, order_index: 2, title: 'Trạm 2: TÌM HIỂU', color: '#059669', unlock_passcode: 'TRAM2', max_score: 2.5 },
      { worksheet_id: newWs.id, order_index: 3, title: 'Trạm 3: LUYỆN TẬP', color: '#D97706', unlock_passcode: 'TRAM3', max_score: 2.5 },
      { worksheet_id: newWs.id, order_index: 4, title: 'Trạm 4: VẬN DỤNG', color: '#7C3AED', unlock_passcode: 'TRAM4', max_score: 2.5 },
    ];
    await supabase.from('stations').insert(defaultStations);

    router.push(`/teacher/worksheets/${newWs.id}/edit`);
  };

  // Nhân bản phiếu
  const handleDuplicate = async (ws: any) => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    const newCode = 'PHT-' + Math.random().toString(36).substring(2, 7).toUpperCase();
    const { id, created_at, updated_at, ...rest } = ws;
    const { data: cloned } = await supabase
      .from('worksheets')
      .insert({ ...rest, code: newCode, title: ws.title + ' (Bản sao)' })
      .select()
      .single();

    if (cloned) {
      const { data: oldStations } = await supabase.from('stations').select('*').eq('worksheet_id', ws.id);
      if (oldStations) {
        for (const st of oldStations) {
          const { id: oldStId, created_at: _, ...stRest } = st;
          const { data: newSt } = await supabase.from('stations').insert({ ...stRest, worksheet_id: cloned.id }).select().single();
          const { data: oldBlocks } = await supabase.from('station_blocks').select('*').eq('station_id', oldStId);
          if (newSt && oldBlocks && oldBlocks.length > 0) {
            const blocksToInsert = oldBlocks.map(({ id: _b, created_at: _c, ...bRest }) => ({
              ...bRest,
              station_id: newSt.id,
            }));
            await supabase.from('station_blocks').insert(blocksToInsert);
          }
        }
      }
      fetchWorksheets();
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Xóa vĩnh viễn phiếu học tập này và toàn bộ bài nộp của học sinh?')) return;
    await supabase.from('worksheets').delete().eq('id', id);
    fetchWorksheets();
  };

  const shareUrl = qrModal ? `${typeof window !== 'undefined' ? window.location.origin : ''}/study/${qrModal.code}` : '';

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Danh Sách Phiếu Học Tập 4 Trạm</h1>
          <p className="text-xs text-slate-500 mt-1">Tạo, chỉnh sửa nội dung, lấy mã QR và theo dõi lớp học trực tiếp.</p>
        </div>
        <button
          onClick={handleCreateWorksheet}
          className="inline-flex items-center space-x-2 bg-indigo-600 hover:bg-indigo-700 text-white px-5 py-3 rounded-xl font-bold text-sm shadow-md transition"
        >
          <Plus className="w-5 h-5" />
          <span>TẠO PHIẾU HỌC TẬP MỚI</span>
        </button>
      </div>

      {loading ? (
        <div className="text-center py-12 text-slate-500 text-sm">Đang tải dữ liệu từ máy chủ...</div>
      ) : worksheets.length === 0 ? (
        <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-12 text-center">
          <p className="text-slate-600 font-medium mb-4">Bạn chưa có phiếu học tập nào. Hãy nhấn nút bên trên để tạo phiếu đầu tiên!</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {worksheets.map((ws) => (
            <div key={ws.id} className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 flex flex-col justify-between space-y-4">
              <div>
                <div className="flex items-center justify-between text-xs font-bold mb-2">
                  <span className="px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700">{ws.subject} • {ws.grade}</span>
                  <span className="font-mono bg-slate-100 px-2.5 py-1 rounded text-slate-700">{ws.code}</span>
                </div>
                <h3 className="font-bold text-base text-slate-900 line-clamp-2">{ws.title}</h3>
                <p className="text-xs text-slate-500 mt-1">Thời lượng: {ws.duration_minutes} phút • Trạng thái: {ws.status === 'published' ? 'Đang mở' : 'Nháp'}</p>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-3 border-t border-slate-100">
                <Link
                  href={`/teacher/worksheets/${ws.id}/edit`}
                  className="flex items-center justify-center space-x-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 py-2 rounded-xl text-xs font-bold transition"
                >
                  <Edit className="w-3.5 h-3.5" />
                  <span>Biên Soạn</span>
                </Link>
                <button
                  onClick={() => setQrModal(ws)}
                  className="flex items-center justify-center space-x-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 py-2 rounded-xl text-xs font-bold transition"
                >
                  <QrCode className="w-3.5 h-3.5" />
                  <span>Link & Mã QR</span>
                </button>
                <Link
                  href={`/teacher/worksheets/${ws.id}/live`}
                  className="flex items-center justify-center space-x-1.5 bg-amber-50 hover:bg-amber-100 text-amber-800 py-2 rounded-xl text-xs font-bold transition"
                >
                  <Activity className="w-3.5 h-3.5" />
                  <span>Theo Dõi Live</span>
                </Link>
                <Link
                  href={`/teacher/worksheets/${ws.id}/results`}
                  className="flex items-center justify-center space-x-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 py-2 rounded-xl text-xs font-bold transition"
                >
                  <BarChart3 className="w-3.5 h-3.5" />
                  <span>Điểm & Excel</span>
                </Link>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs text-slate-500">
                <button onClick={() => handleDuplicate(ws)} className="hover:text-indigo-600 flex items-center space-x-1">
                  <Copy className="w-3.5 h-3.5" />
                  <span>Nhân bản</span>
                </button>
                <button onClick={() => handleDelete(ws.id)} className="hover:text-red-600 flex items-center space-x-1">
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Xóa</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal QR Code & Link Chia sẻ */}
      {qrModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 text-center space-y-4 relative shadow-2xl">
            <button onClick={() => setQrModal(null)} className="absolute right-4 top-4 p-2 text-slate-400 hover:text-slate-700">
              <X className="w-5 h-5" />
            </button>
            <h3 className="font-extrabold text-lg text-slate-900">Chia Sẻ Phiếu Học Tập</h3>
            <p className="text-xs text-slate-500">{qrModal.title}</p>
            <div className="bg-white p-4 rounded-2xl border-2 border-indigo-100 inline-block mx-auto">
              <QRCodeSVG value={shareUrl} size={200} />
            </div>
            <div className="bg-indigo-50 p-3 rounded-xl">
              <p className="text-xs text-indigo-700">Mã phiếu truy cập nhanh:</p>
              <p className="text-2xl font-mono font-extrabold text-indigo-900 tracking-widest">{qrModal.code}</p>
            </div>
            <div className="flex gap-2">
              <input type="text" readOnly value={shareUrl} className="flex-1 p-2.5 bg-slate-100 border rounded-xl text-xs" />
              <button
                onClick={() => {
                  navigator.clipboard.writeText(shareUrl);
                  alert('Đã sao chép đường link gửi học sinh!');
                }}
                className="bg-indigo-600 text-white px-4 py-2.5 rounded-xl text-xs font-bold"
              >
                Sao Chép
              </button>
            </div>
            <button onClick={() => window.print()} className="w-full py-2.5 bg-slate-900 text-white rounded-xl text-xs font-bold">
              In Mã QR Cho Lớp Học
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
