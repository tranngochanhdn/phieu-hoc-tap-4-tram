import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';

export async function POST(req: Request) {
  try {
    const { code, studentName, className, groupMembers, sessionToken } = await req.json();
    const supabase = createAdminClient();

    const { data: ws, error: wsErr } = await supabase
      .from('worksheets')
      .select('*')
      .eq('code', code.toUpperCase())
      .single();

    if (wsErr || !ws) {
      return NextResponse.json({ error: 'Không tìm thấy phiếu học tập với mã này!' }, { status: 404 });
    }

    const { data: stations } = await supabase
      .from('stations')
      .select('id, worksheet_id, order_index, title, icon, color, instructions, is_active, duration_minutes, max_score, unlock_condition')
      .eq('worksheet_id', ws.id)
      .eq('is_active', true)
      .order('order_index', { ascending: true });

    // Kiểm tra hoặc tạo phiên làm bài (Chống mất dữ liệu khi F5)
    let { data: sub } = await supabase
      .from('submissions')
      .select('*')
      .eq('session_token', sessionToken)
      .maybeSingle();

    if (!sub && studentName) {
      const firstStationId = stations && stations.length > 0 ? [stations[0].id] : [];
      const { data: newSub, error: subErr } = await supabase
        .from('submissions')
        .insert({
          worksheet_id: ws.id,
          student_name: studentName,
          class_name: className || 'Chung',
          group_members: groupMembers || '',
          session_token: sessionToken,
          unlocked_station_ids: firstStationId,
          completed_station_ids: [],
          progress_percent: 0,
        })
        .select()
        .single();
      if (subErr) return NextResponse.json({ error: subErr.message }, { status: 400 });
      sub = newSub;
    }

    // Chỉ trả về nội dung blocks của các trạm ĐÃ MỞ KHÓA và ẨN CỘT answer_key
    const unlockedIds: string[] = sub?.unlocked_station_ids || [];
    let blocks: any[] = [];
    if (unlockedIds.length > 0) {
      const { data: blks } = await supabase
        .from('station_blocks')
        .select('id, station_id, order_index, block_type, is_required, points, content')
        .in('station_id', unlockedIds)
        .order('order_index', { ascending: true });
      blocks = blks || [];
    }

    const { data: answers } = sub
      ? await supabase.from('submission_answers').select('*').eq('submission_id', sub.id)
      : { data: [] };

    return NextResponse.json({
      worksheet: ws,
      stations: stations || [],
      submission: sub,
      blocks,
      answers: answers || [],
      serverTime: new Date().toISOString(),
    });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
