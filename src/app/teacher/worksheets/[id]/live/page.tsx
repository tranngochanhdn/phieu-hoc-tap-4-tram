'use client';

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { ArrowLeft, Play, Pause, Unlock, Users, CheckCircle2, Clock } from 'lucide-react';

export default function LiveDashboardPage() {
  const params = useParams();
  const router = useRouter();
  const worksheetId = params.id as string;
  const supabase = createClient();

  const [worksheet, setWorksheet] = useState<any>(null);
  const [stations, setStations] = useState<any[]>([]);
  const [submissions, setSubmissions] = useState<any[]>([]);

  const loadLive = async () => {
    const { data: ws } = await supabase.from('worksheets').select('*').eq('id', worksheetId).single();
    if (ws) setWorksheet(ws);
    const { data: sts } = await supabase.from('stations').select('*').eq('worksheet_id', worksheetId).order('order_index');
    if (sts) setStations(sts);
    const { data: subs } = await supabase.from('submissions').select('*').eq('worksheet_id', worksheetId).order('updated_at', { ascending: false });
    if (subs) setSubmissions(subs);
  };

  useEffect(() => {
    loadLive();
    const channel = supabase
      .channel(`live_${worksheetId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'submissions', filter: `worksheet_id=eq.${worksheetId}` }, () => {
        loadLive();
      })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [worksheetId]);

  const handleUnlockAllForStudent = async (subId: string) => {
    const allIds = stations.map((s) => s.id);
    await supabase.from('submissions').update({ unlocked_station_ids: allIds }).eq('id', subId);
    loadLive();
    alert('Đã mở khóa toàn bộ 4 trạm cho học sinh này!');
  };

  const handleToggleTimer = async (newStatus: string) => {
    await supabase.from('worksheets').update({
      timer_status: newStatus,
      timer_started_at: new Date().toISOString(),
    }).eq('id', worksheetId);
    loadLive();
  };

  const submittedCount = submissions.filter((s) => s.status === 'submitted').length;
  const workingCount = submissions.filter((s) => s.status === 'in_progress').length;
  const completed4Count = submissions.filter((s) => s.progress_percent === 100).length;

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <div className="bg-white p-5 rounded-2xl border flex flex-wrap items-center justify-between gap-4 shadow-sm">
        <div className="flex items-center space-x-3">
          <button onClick={() => router.push('/teacher/dashboard')} className="p-2 hover:bg-slate-100 rounded-xl">
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="font-extrabold text-lg text-slate-900">Theo Dõi Trực Tiếp (Live Dashboard)</h1>
            <p className="text-xs text-slate-500">{worksheet?.title} • Mã: <span className="font-bold text-indigo-600">{worksheet?.code}</span></p>
          </div>
        </div>
        <div className="flex items-center space-x-2">
          <button onClick={() => handleToggleTimer('running')} className="px-4 py-2 bg-emerald-600 text-white rounded-xl text-xs font-bold flex items-center space-x-1">
            <Play className="w-3.5 h-3.5" />
            <span>Bắt Đầu / Khởi Động Lại Đồng Hồ</span>
          </button>
          <button onClick={() => handleToggleTimer('paused')} className="px-4 py-2 bg-amber-500 text-white rounded-xl text-xs font-bold flex items-center space-x-1">
            <Pause className="w-3.5 h-3.5" />
            <span>Tạm Dừng</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-2xl border shadow-sm">
          <p className="text-xs text-slate-500 font-bold">Đã vào phiếu</p>
          <p className="text-3xl font-extrabold text-slate-900 mt-1">{submissions.length}</p>
        </div>
        <div className="bg-white p-5 rounded-2xl border shadow-sm">
          <p className="text-xs text-slate-500 font-bold">Đang làm bài</p>
          <p className="text-3xl font-extrabold text-amber-600 mt-1">{workingCount}</p>
        </div>
        <div className="bg-white p-5 rounded-2xl border shadow-sm">
          <p className="text-xs text-slate-500 font-bold">Đã nộp bài</p>
          <p className="text-3xl font-extrabold text-emerald-600 mt-1">{submittedCount}</p>
        </div>
        <div className="bg-white p-5 rounded-2xl border shadow-sm">
          <p className="text-xs text-slate-500 font-bold">Hoàn thành 4 trạm</p>
          <p className="text-3xl font-extrabold text-indigo-600 mt-1">{completed4Count}</p>
        </div>
      </div>

      <div className="bg-white rounded-2xl border shadow-sm overflow-x-auto">
        <table className="w-full text-left border-collapse text-sm">
          <thead>
            <tr className="bg-slate-50 border-b text-xs font-bold text-slate-600 uppercase">
              <th className="p-4">Học sinh / Nhóm</th>
              <th className="p-4">Lớp</th>
              <th className="p-4">Trạm hiện tại</th>
              <th className="p-4">Tiến độ</th>
              <th className="p-4">Trạng thái</th>
              <th className="p-4">Điểm tạm tính</th>
              <th className="p-4">Hỗ trợ mở khóa</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {submissions.map((sub) => (
              <tr key={sub.id} className="hover:bg-slate-50">
                <td className="p-4 font-bold">{sub.student_name}</td>
                <td className="p-4">{sub.class_name}</td>
                <td className="p-4">Trạm {sub.current_station_index}</td>
                <td className="p-4 font-bold text-indigo-600">{sub.progress_percent}%</td>
                <td className="p-4">
                  <span className={`px-2.5 py-1 rounded-full text-xs font-bold ${sub.status === 'submitted' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>
                    {sub.status === 'submitted' ? 'Đã nộp' : 'Đang làm'}
                  </span>
                </td>
                <td className="p-4 font-bold">{sub.total_score}</td>
                <td className="p-4">
                  <button
                    onClick={() => handleUnlockAllForStudent(sub.id)}
                    className="px-3 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-800 rounded-lg text-xs font-bold inline-flex items-center space-x-1"
                  >
                    <Unlock className="w-3.5 h-3.5" />
                    <span>Mở Khóa Hộ</span>
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
