'use client';

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { ArrowLeft, FileSpreadsheet } from 'lucide-react';

export default function ResultsPage() {
  const params = useParams();
  const router = useRouter();
  const worksheetId = params.id as string;
  const supabase = createClient();

  const [submissions, setSubmissions] = useState<any[]>([]);
  const [selectedSub, setSelectedSub] = useState<any>(null);
  const [subAnswers, setSubAnswers] = useState<any[]>([]);

  const loadResults = async () => {
    const { data } = await supabase
      .from('submissions')
      .select('*')
      .eq('worksheet_id', worksheetId)
      .order('total_score', { ascending: false });
    if (data) setSubmissions(data);
  };

  useEffect(() => {
    loadResults();
  }, [worksheetId]);

  const openGrading = async (sub: any) => {
    setSelectedSub(sub);
    const { data } = await supabase
      .from('submission_answers')
      .select('*, station_blocks(content, block_type, points)')
      .eq('submission_id', sub.id);
    setSubAnswers(data || []);
  };

  const handleSaveEssayScore = async (ansId: string, newScore: number, comment: string) => {
    await supabase.from('submission_answers').update({
      score_awarded: newScore,
      teacher_comment: comment,
    }).eq('id', ansId);

    const { data: refreshed } = await supabase.from('submission_answers').select('score_awarded').eq('submission_id', selectedSub.id);
    const total = (refreshed || []).reduce((acc, cur) => acc + Number(cur.score_awarded || 0), 0);

    await supabase.from('submissions').update({
      total_score: Math.round(total * 100) / 100,
      is_final_graded: true,
    }).eq('id', selectedSub.id);

    alert('Đã cập nhật điểm và nhận xét!');
    loadResults();
  };

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <div className="bg-white p-5 rounded-2xl border flex flex-wrap items-center justify-between gap-4 shadow-sm">
        <div className="flex items-center space-x-3">
          <button onClick={() => router.push('/teacher/dashboard')} className="p-2 hover:bg-slate-100 rounded-xl">
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="font-extrabold text-lg text-slate-900">Bảng Tổng Hợp Điểm & Chấm Tự Luận</h1>
            <p className="text-xs text-slate-500">Chấm bài chi tiết và xuất báo cáo Excel 3 sheets toàn lớp.</p>
          </div>
        </div>
        <a
          href={`/api/export/excel?worksheetId=${worksheetId}`}
          className="inline-flex items-center space-x-2 bg-emerald-600 hover:bg-emerald-700 text-white px-5 py-2.5 rounded-xl font-bold text-xs shadow"
        >
          <FileSpreadsheet className="w-4 h-4" />
          <span>XUẤT EXCEL TOÀN LỚP (.XLSX)</span>
        </a>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white rounded-2xl border shadow-sm overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-slate-50 border-b text-xs font-bold text-slate-600 uppercase">
                <th className="p-4">STT</th>
                <th className="p-4">Họ tên / Nhóm</th>
                <th className="p-4">Lớp</th>
                <th className="p-4">Trạng thái</th>
                <th className="p-4">Tổng điểm</th>
                <th className="p-4">Chấm bài</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {submissions.map((sub, idx) => (
                <tr key={sub.id} className="hover:bg-slate-50">
                  <td className="p-4">{idx + 1}</td>
                  <td className="p-4 font-bold">{sub.student_name}</td>
                  <td className="p-4">{sub.class_name}</td>
                  <td className="p-4 text-xs">{sub.status === 'submitted' ? 'Đã nộp' : 'Đang làm'}</td>
                  <td className="p-4 font-extrabold text-indigo-600">{sub.total_score}</td>
                  <td className="p-4">
                    <button onClick={() => openGrading(sub)} className="px-3 py-1.5 bg-indigo-50 text-indigo-700 rounded-lg text-xs font-bold">
                      Xem & Chấm
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="bg-white rounded-2xl border p-5 shadow-sm space-y-4">
          <h3 className="font-bold text-sm text-slate-900 border-b pb-3">Chi Tiết Bài Làm Học Sinh</h3>
          {!selectedSub ? (
            <p className="text-xs text-slate-400 text-center py-10">Chọn một học sinh bên trái để xem bài và chấm điểm tự luận.</p>
          ) : (
            <div className="space-y-4">
              <p className="font-bold text-indigo-700 text-sm">{selectedSub.student_name} ({selectedSub.class_name})</p>
              {subAnswers.map((ans) => (
                <div key={ans.id} className="p-3 bg-slate-50 rounded-xl border space-y-2 text-xs">
                  <p className="font-bold">{ans.station_blocks?.content?.question || ans.station_blocks?.content?.prompt}</p>
                  <p className="bg-white p-2 rounded border font-mono">{JSON.stringify(ans.student_response)}</p>
                  <div className="flex gap-2">
                    <input
                      type="number"
                      step="0.25"
                      defaultValue={ans.score_awarded}
                      id={`score_${ans.id}`}
                      className="w-20 p-1.5 border rounded bg-white font-bold"
                    />
                    <input
                      type="text"
                      placeholder="Nhận xét..."
                      defaultValue={ans.teacher_comment || ''}
                      id={`cmt_${ans.id}`}
                      className="flex-1 p-1.5 border rounded bg-white"
                    />
                    <button
                      onClick={() => {
                        const sc = Number((document.getElementById(`score_${ans.id}`) as HTMLInputElement).value);
                        const cm = (document.getElementById(`cmt_${ans.id}`) as HTMLInputElement).value;
                        handleSaveEssayScore(ans.id, sc, cm);
                      }}
                      className="px-3 py-1.5 bg-indigo-600 text-white rounded font-bold"
                    >
                      Lưu
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
