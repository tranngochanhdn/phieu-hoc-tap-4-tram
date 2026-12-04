'use client';

import { useState, useEffect } from 'react';
import { createClient } from '@/lib/supabase/client';

export default function QuestionBankPage() {
  const supabase = createClient();
  const [questions, setQuestions] = useState<any[]>([]);

  useEffect(() => {
    async function loadBank() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const { data } = await supabase
        .from('station_blocks')
        .select('*')
        .eq('teacher_id', user.id)
        .not('block_type', 'in', '("text","image","video")')
        .order('created_at', { ascending: false });
      if (data) setQuestions(data);
    }
    loadBank();
  }, []);

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <div className="bg-white p-6 rounded-2xl border shadow-sm">
        <h1 className="text-xl font-extrabold text-slate-900">Ngân Hàng Câu Hỏi Tái Sử Dụng</h1>
        <p className="text-xs text-slate-500 mt-1">Tự động lưu trữ toàn bộ câu hỏi bạn đã biên soạn để tái sử dụng cho các phiếu học tập khác.</p>
      </div>
      <div className="space-y-3">
        {questions.map((q) => (
          <div key={q.id} className="bg-white p-4 rounded-2xl border shadow-sm">
            <span className="text-[11px] font-bold bg-indigo-50 text-indigo-700 px-2 py-0.5 rounded uppercase">{q.block_type} • {q.points} điểm</span>
            <p className="font-semibold text-sm text-slate-900 mt-2">{q.content?.question || q.content?.prompt}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
