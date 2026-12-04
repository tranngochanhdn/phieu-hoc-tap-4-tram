import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';

export async function POST(req: Request) {
  try {
    const { sessionToken, targetStationId, passcode, requestAutoCode, currentStationId } = await req.json();
    const supabase = createAdminClient();

    const { data: sub } = await supabase.from('submissions').select('*').eq('session_token', sessionToken).single();
    if (!sub) return NextResponse.json({ error: 'Phiên làm bài không hợp lệ' }, { status: 404 });

    // Nếu học sinh nhấn "Hoàn thành trạm hiện tại & Lấy mật mã trạm tiếp theo"
    if (requestAutoCode && currentStationId && targetStationId) {
      const { data: targetSt } = await supabase.from('stations').select('unlock_passcode').eq('id', targetStationId).single();
      const updatedCompleted = Array.from(new Set([...(sub.completed_station_ids || []), currentStationId]));
      const { data: allSts } = await supabase.from('stations').select('id').eq('worksheet_id', sub.worksheet_id);
      const progress = allSts && allSts.length > 0 ? Math.round((updatedCompleted.length / allSts.length) * 100) : 0;

      await supabase.from('submissions').update({
        completed_station_ids: updatedCompleted,
        progress_percent: progress,
        updated_at: new Date().toISOString(),
      }).eq('id', sub.id);

      return NextResponse.json({
        grantedPasscode: targetSt?.unlock_passcode || 'OPEN',
        completedStationIds: updatedCompleted,
        progressPercent: progress,
      });
    }

    // Kiểm tra mật mã do học sinh nhập
    const { data: st } = await supabase.from('stations').select('*').eq('id', targetStationId).single();
    if (!st) return NextResponse.json({ error: 'Không tìm thấy trạm' }, { status: 404 });

    if (st.unlock_passcode && st.unlock_passcode.trim().toUpperCase() !== String(passcode || '').trim().toUpperCase()) {
      return NextResponse.json({ error: 'Mật mã mở khóa không chính xác!' }, { status: 403 });
    }

    const updatedUnlocked = Array.from(new Set([...(sub.unlocked_station_ids || []), targetStationId]));
    await supabase.from('submissions').update({
      unlocked_station_ids: updatedUnlocked,
      current_station_index: st.order_index,
      updated_at: new Date().toISOString(),
    }).eq('id', sub.id);

    const { data: blocks } = await supabase
      .from('station_blocks')
      .select('id, station_id, order_index, block_type, is_required, points, content')
      .eq('station_id', targetStationId)
      .order('order_index', { ascending: true });

    return NextResponse.json({ unlockedStationIds: updatedUnlocked, blocks: blocks || [] });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
