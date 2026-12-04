import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { gradeBlockResponse } from '@/lib/grading';

export async function POST(req: Request) {
  try {
    const { sessionToken, answersMap, finalize } = await req.json();
    const supabase = createAdminClient();

    const { data: sub } = await supabase.from('submissions').select('*').eq('session_token', sessionToken).single();
    if (!sub) return NextResponse.json({ error: 'Không tìm thấy phiên làm bài' }, { status: 404 });

    // Chống nộp bài trùng lặp khi đã khóa
    if (sub.status === 'submitted' && finalize) {
      return NextResponse.json({ message: 'Bài đã được nộp trước đó.', submission: sub });
    }

    const { data: stations } = await supabase.from('stations').select('id').eq('worksheet_id', sub.worksheet_id);
    const stationIds = (stations || []).map((s) => s.id);
    const { data: blocks } = await supabase.from('station_blocks').select('*').in('station_id', stationIds);

    let autoScore = 0;
    let hasEssay = false;

    for (const blk of blocks || []) {
      if (blk.block_type === 'essay') hasEssay = true;
      const resp = answersMap?.[blk.id];
      if (resp !== undefined) {
        const graded = gradeBlockResponse(blk.block_type, blk.points, resp, blk.answer_key);
        autoScore += graded.score_awarded;

        await supabase.from('submission_answers').upsert(
          {
            submission_id: sub.id,
            block_id: blk.id,
            station_id: blk.station_id,
            student_response: resp,
            is_correct: graded.is_correct,
            score_awarded: graded.score_awarded,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'submission_id,block_id' }
        );
      }
    }

    const totalScore = Math.round((autoScore + Number(sub.manual_score || 0)) * 100) / 100;
    const updatePayload: any = {
      auto_score: Math.round(autoScore * 100) / 100,
      total_score: totalScore,
      updated_at: new Date().toISOString(),
    };

    if (finalize) {
      updatePayload.status = 'submitted';
      updatePayload.submitted_at = new Date().toISOString();
      updatePayload.is_final_graded = !hasEssay;
    }

    const { data: updatedSub } = await supabase
      .from('submissions')
      .update(updatePayload)
      .eq('id', sub.id)
      .select()
      .single();

    return NextResponse.json({ submission: updatedSub });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
