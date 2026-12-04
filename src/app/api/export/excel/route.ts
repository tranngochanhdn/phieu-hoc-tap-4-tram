import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import ExcelJS from 'exceljs';

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const worksheetId = searchParams.get('worksheetId');
  if (!worksheetId) return NextResponse.json({ error: 'Thiếu worksheetId' }, { status: 400 });

  const supabase = createAdminClient();
  const { data: ws } = await supabase.from('worksheets').select('*').eq('id', worksheetId).single();
  const { data: stations } = await supabase.from('stations').select('*').eq('worksheet_id', worksheetId).order('order_index');
  const { data: submissions } = await supabase.from('submissions').select('*').eq('worksheet_id', worksheetId).order('student_name');
  const { data: allAnswers } = await supabase.from('submission_answers').select('*, station_blocks(content, answer_key, block_type)').in('submission_id', (submissions || []).map((s) => s.id));

  const workbook = new ExcelJS.Workbook();

  // SHEET 1: TỔNG HỢP
  const s1 = workbook.addWorksheet('TỔNG HỢP');
  s1.addRow(['STT', 'Họ tên / Tên nhóm', 'Lớp', 'Thời gian bắt đầu', 'Thời gian nộp', 'Trạng thái', 'Điểm Trạm 1', 'Điểm Trạm 2', 'Điểm Trạm 3', 'Điểm Trạm 4', 'Tổng điểm']);
  s1.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
  s1.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E3A8A' } };

  (submissions || []).forEach((sub, idx) => {
    const subAns = (allAnswers || []).filter((a) => a.submission_id === sub.id);
    const stScores = [0, 1, 2, 3].map((i) => {
      const stId = stations?.[i]?.id;
      return stId ? subAns.filter((a) => a.station_id === stId).reduce((acc, cur) => acc + Number(cur.score_awarded || 0), 0) : 0;
    });
    s1.addRow([
      idx + 1,
      sub.student_name,
      sub.class_name,
      sub.started_at ? new Date(sub.started_at).toLocaleTimeString('vi-VN') : '',
      sub.submitted_at ? new Date(sub.submitted_at).toLocaleTimeString('vi-VN') : 'Chưa nộp',
      sub.status === 'submitted' ? 'Đã nộp' : 'Đang làm',
      stScores[0], stScores[1], stScores[2], stScores[3],
      Number(sub.total_score || 0),
    ]);
  });
  s1.columns.forEach((col) => { col.width = 18; });

  // SHEET 2: CHI TIẾT BÀI LÀM
  const s2 = workbook.addWorksheet('CHI TIẾT BÀI LÀM');
  s2.addRow(['Học sinh / Nhóm', 'Lớp', 'Trạm', 'Câu hỏi', 'Câu trả lời', 'Kết quả', 'Điểm', 'Nhận xét GV']);
  s2.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
  s2.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF065F46' } };

  (allAnswers || []).forEach((ans) => {
    const sub = submissions?.find((s) => s.id === ans.submission_id);
    const st = stations?.find((s) => s.id === ans.station_id);
    const qText = ans.station_blocks?.content?.question || ans.station_blocks?.content?.prompt || '';
    s2.addRow([
      sub?.student_name || '',
      sub?.class_name || '',
      st?.title || '',
      qText,
      JSON.stringify(ans.student_response ?? ''),
      ans.is_correct === true ? 'Đúng' : ans.is_correct === false ? 'Sai' : 'Tự luận',
      Number(ans.score_awarded || 0),
      ans.teacher_comment || '',
    ]);
  });
  s2.columns.forEach((col) => { col.width = 24; });

  // SHEET 3: THỐNG KÊ
  const s3 = workbook.addWorksheet('THỐNG KÊ');
  const scores = (submissions || []).map((s) => Number(s.total_score || 0));
  const avg = scores.length ? (scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(2) : '0';
  const max = scores.length ? Math.max(...scores) : 0;
  const min = scores.length ? Math.min(...scores) : 0;
  s3.addRow(['Chỉ số thống kê', 'Giá trị']);
  s3.getRow(1).font = { bold: true };
  s3.addRow(['Tên phiếu học tập', ws?.title || '']);
  s3.addRow(['Tổng số bài tham gia', scores.length]);
  s3.addRow(['Điểm trung bình lớp', avg]);
  s3.addRow(['Điểm cao nhất', max]);
  s3.addRow(['Điểm thấp nhất', min]);
  s3.columns.forEach((col) => { col.width = 30; });

  const buffer = await workbook.xlsx.writeBuffer();
  return new NextResponse(buffer, {
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="KetQua_${ws?.code || 'Phieu4Tram'}.xlsx"`,
    },
  });
}
