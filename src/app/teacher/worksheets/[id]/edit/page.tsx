'use client';

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { Save, ArrowLeft, Plus, Trash2, Lock, Eye } from 'lucide-react';

export default function WorksheetEditorPage() {
  const params = useParams();
  const router = useRouter();
  const worksheetId = params.id as string;
  const supabase = createClient();

  const [activeTab, setActiveTab] = useState<'info' | 'stations'>('info');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [worksheet, setWorksheet] = useState<any>(null);
  const [stations, setStations] = useState<any[]>([]);
  const [blocksByStation, setBlocksByStation] = useState<{ [stationId: string]: any[] }>({});

  useEffect(() => {
    async function loadData() {
      const { data: ws } = await supabase.from('worksheets').select('*').eq('id', worksheetId).single();
      if (ws) setWorksheet(ws);

      const { data: sts } = await supabase
        .from('stations')
        .select('*')
        .eq('worksheet_id', worksheetId)
        .order('order_index', { ascending: true });

      if (sts) {
        setStations(sts);
        const map: { [key: string]: any[] } = {};
        for (const st of sts) {
          const { data: blks } = await supabase
            .from('station_blocks')
            .select('*')
            .eq('station_id', st.id)
            .order('order_index', { ascending: true });
          map[st.id] = blks || [];
        }
        setBlocksByStation(map);
      }
      setLoading(false);
    }
    loadData();
  }, [worksheetId]);

  const handleSaveAll = async () => {
    if (!worksheet) return;
    setSaving(true);

    await supabase.from('worksheets').update({
      title: worksheet.title,
      code: worksheet.code.toUpperCase(),
      school_name: worksheet.school_name,
      department: worksheet.department,
      subject: worksheet.subject,
      grade: worksheet.grade,
      lesson_period: worksheet.lesson_period,
      teacher_name: worksheet.teacher_name,
      duration_minutes: Number(worksheet.duration_minutes),
      execution_date: worksheet.execution_date,
      objectives: worksheet.objectives,
      equipment_materials: worksheet.equipment_materials,
      general_instructions: worksheet.general_instructions,
      required_outcomes: worksheet.required_outcomes,
      is_public: worksheet.is_public,
      updated_at: new Date().toISOString(),
    }).eq('id', worksheetId);

    for (let i = 0; i < stations.length; i++) {
      const st = stations[i];
      await supabase.from('stations').update({
        order_index: i + 1,
        title: st.title,
        color: st.color,
        instructions: st.instructions,
        duration_minutes: Number(st.duration_minutes || 10),
        max_score: Number(st.max_score || 2.5),
        unlock_passcode: st.unlock_passcode || null,
        unlock_condition: st.unlock_condition,
        is_active: st.is_active,
      }).eq('id', st.id);

      const blks = blocksByStation[st.id] || [];
      for (let j = 0; j < blks.length; j++) {
        const b = blks[j];
        await supabase.from('station_blocks').update({
          order_index: j + 1,
          points: Number(b.points || 0),
          is_required: b.is_required,
          content: b.content,
          answer_key: b.answer_key,
          is_in_bank: b.is_in_bank || false,
        }).eq('id', b.id);
      }
    }

    setSaving(false);
    alert('Đã lưu toàn bộ phiếu học tập và 4 trạm vào cơ sở dữ liệu!');
  };

  const handleAddStation = async () => {
    const newIndex = stations.length + 1;
    const { data: newSt } = await supabase
      .from('stations')
      .insert({
        worksheet_id: worksheetId,
        order_index: newIndex,
        title: `Trạm ${newIndex}: MỞ RỘNG`,
        color: '#2563EB',
        unlock_passcode: `TRAM${newIndex}`,
      })
      .select()
      .single();
    if (newSt) {
      setStations([...stations, newSt]);
      setBlocksByStation({ ...blocksByStation, [newSt.id]: [] });
    }
  };

  const handleDeleteStation = async (stId: string) => {
    if (!confirm('Xóa trạm này?')) return;
    await supabase.from('stations').delete().eq('id', stId);
    setStations(stations.filter((s) => s.id !== stId));
  };

  const handleAddBlock = async (stationId: string, blockType: string) => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    const currentBlocks = blocksByStation[stationId] || [];

    let defaultContent: any = {};
    let defaultAnswer: any = {};
    let defaultPoints = 1.0;

    if (blockType === 'text') {
      defaultContent = { heading: 'Kiến thức / Nhiệm vụ', text: 'Nhập nội dung học liệu hoặc phương trình hóa học (VD: $\\ce{2H2 + O2 -> 2H2O}$)...' };
      defaultPoints = 0;
    } else if (blockType === 'video') {
      defaultContent = { title: 'Video thí nghiệm', youtubeUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ' };
      defaultPoints = 0;
    } else if (blockType === 'image') {
      defaultContent = { caption: 'Hình minh họa', imageUrl: '' };
      defaultPoints = 0;
    } else if (blockType === 'mcq_single') {
      defaultContent = { question: 'Nhập nội dung câu hỏi trắc nghiệm?', options: ['Đáp án A', 'Đáp án B', 'Đáp án C', 'Đáp án D'] };
      defaultAnswer = { correctIndex: 0 };
    } else if (blockType === 'essay') {
      defaultContent = { prompt: 'Nhập câu hỏi tự luận yêu cầu học sinh trình bày...' };
      defaultAnswer = { sampleAnswer: 'Gợi ý chấm điểm của giáo viên' };
    } else if (blockType === 'matching') {
      defaultContent = { prompt: 'Ghép cột A với cột B tương ứng:' };
      defaultAnswer = { pairs: [{ left: 'Chất A', right: 'Tính chất A' }, { left: 'Chất B', right: 'Tính chất B' }] };
    } else if (blockType === 'puzzle') {
      defaultContent = { prompt: 'Sắp xếp các bước sau theo đúng trình tự:', shuffledItems: ['Bước 2', 'Bước 1', 'Bước 3'] };
      defaultAnswer = { items: ['Bước 1', 'Bước 2', 'Bước 3'] };
    }

    const { data: newBlk } = await supabase
      .from('station_blocks')
      .insert({
        station_id: stationId,
        teacher_id: user.id,
        order_index: currentBlocks.length + 1,
        block_type: blockType,
        is_required: true,
        points: defaultPoints,
        content: defaultContent,
        answer_key: defaultAnswer,
      })
      .select()
      .single();

    if (newBlk) {
      setBlocksByStation({
        ...blocksByStation,
        [stationId]: [...currentBlocks, newBlk],
      });
    }
  };

  const handleDeleteBlock = async (stationId: string, blockId: string) => {
    await supabase.from('station_blocks').delete().eq('id', blockId);
    setBlocksByStation({
      ...blocksByStation,
      [stationId]: (blocksByStation[stationId] || []).filter((b) => b.id !== blockId),
    });
  };

  const updateBlock = (stationId: string, blockId: string, patch: any) => {
    setBlocksByStation({
      ...blocksByStation,
      [stationId]: (blocksByStation[stationId] || []).map((b) => (b.id === blockId ? { ...b, ...patch } : b)),
    });
  };

  if (loading || !worksheet) {
    return <div className="p-8 text-center text-slate-500">Đang tải trình biên soạn...</div>;
  }

  return (
    <div className="pb-20">
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30 px-6 py-4 flex flex-wrap items-center justify-between gap-4 shadow-sm">
        <div className="flex items-center space-x-3">
          <button onClick={() => router.push('/teacher/dashboard')} className="p-2 hover:bg-slate-100 rounded-xl">
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="font-bold text-lg text-slate-900">Biên Soạn Phiếu Học Tập 4 Trạm</h1>
            <p className="text-xs text-slate-500">Mã phiếu: <span className="font-bold text-indigo-600">{worksheet.code}</span></p>
          </div>
        </div>

        <div className="flex items-center space-x-3">
          <a
            href={`/study/${worksheet.code}`}
            target="_blank"
            className="inline-flex items-center space-x-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 px-4 py-2.5 rounded-xl font-bold text-xs transition"
          >
            <Eye className="w-4 h-4" />
            <span>Xem Trước</span>
          </a>
          <button
            onClick={handleSaveAll}
            disabled={saving}
            className="inline-flex items-center space-x-2 bg-indigo-600 hover:bg-indigo-700 text-white px-5 py-2.5 rounded-xl font-bold text-xs shadow transition"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'Đang Lưu...' : 'LƯU TOÀN BỘ PHIẾU'}</span>
          </button>
        </div>
      </header>

      <div className="max-w-6xl mx-auto px-4 py-6">
        <div className="flex space-x-2 border-b border-slate-200 mb-6">
          <button
            onClick={() => setActiveTab('info')}
            className={`pb-3 px-5 font-bold text-sm border-b-2 transition ${activeTab === 'info' ? 'border-indigo-600 text-indigo-600' : 'border-transparent text-slate-500'}`}
          >
            1. Thông Tin Bài Học & Mục Tiêu (GDPT 2018)
          </button>
          <button
            onClick={() => setActiveTab('stations')}
            className={`pb-3 px-5 font-bold text-sm border-b-2 transition ${activeTab === 'stations' ? 'border-indigo-600 text-indigo-600' : 'border-transparent text-slate-500'}`}
          >
            2. Thiết Kế Các Trạm & Câu Hỏi ({stations.length} trạm)
          </button>
        </div>

        {activeTab === 'info' && (
          <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5 shadow-sm">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Tên bài học / Chủ đề *</label>
                <input type="text" value={worksheet.title || ''} onChange={(e) => setWorksheet({ ...worksheet, title: e.target.value })} className="w-full p-2.5 border rounded-xl text-sm" />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Mã phiếu truy cập *</label>
                <input type="text" value={worksheet.code || ''} onChange={(e) => setWorksheet({ ...worksheet, code: e.target.value.toUpperCase() })} className="w-full p-2.5 border rounded-xl text-sm font-mono font-bold uppercase" />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Môn học</label>
                <input type="text" value={worksheet.subject || ''} onChange={(e) => setWorksheet({ ...worksheet, subject: e.target.value })} className="w-full p-2.5 border rounded-xl text-sm" />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Tên trường</label>
                <input type="text" value={worksheet.school_name || ''} onChange={(e) => setWorksheet({ ...worksheet, school_name: e.target.value })} className="w-full p-2.5 border rounded-xl text-sm" />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Tổ chuyên môn</label>
                <input type="text" value={worksheet.department || ''} onChange={(e) => setWorksheet({ ...worksheet, department: e.target.value })} className="w-full p-2.5 border rounded-xl text-sm" />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Khối lớp</label>
                <input type="text" value={worksheet.grade || ''} onChange={(e) => setWorksheet({ ...worksheet, grade: e.target.value })} className="w-full p-2.5 border rounded-xl text-sm" />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Tiết học</label>
                <input type="text" value={worksheet.lesson_period || ''} onChange={(e) => setWorksheet({ ...worksheet, lesson_period: e.target.value })} className="w-full p-2.5 border rounded-xl text-sm" />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Giáo viên phụ trách</label>
                <input type="text" value={worksheet.teacher_name || ''} onChange={(e) => setWorksheet({ ...worksheet, teacher_name: e.target.value })} className="w-full p-2.5 border rounded-xl text-sm" />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Thời gian thực hiện (phút)</label>
                <input type="number" value={worksheet.duration_minutes || 45} onChange={(e) => setWorksheet({ ...worksheet, duration_minutes: e.target.value })} className="w-full p-2.5 border rounded-xl text-sm" />
              </div>
              <div className="flex items-center space-x-2 pt-6">
                <input
                  type="checkbox"
                  id="is_public"
                  checked={worksheet.is_public}
                  onChange={(e) => setWorksheet({ ...worksheet, is_public: e.target.checked })}
                  className="w-4 h-4 text-indigo-600"
                />
                <label htmlFor="is_public" className="text-xs font-bold text-slate-700">Hiển thị công khai trên Trang chủ</label>
              </div>
            </div>

            <div className="border-t pt-4 space-y-3">
              <h3 className="font-bold text-sm text-indigo-700">Mục tiêu Bài học & Yêu cầu cần đạt (GDPT 2018)</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">1. Kiến thức</label>
                  <textarea rows={2} value={worksheet.objectives?.knowledge || ''} onChange={(e) => setWorksheet({ ...worksheet, objectives: { ...worksheet.objectives, knowledge: e.target.value } })} className="w-full p-2.5 border rounded-xl text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">2. Năng lực chung</label>
                  <textarea rows={2} value={worksheet.objectives?.general_competencies || ''} onChange={(e) => setWorksheet({ ...worksheet, objectives: { ...worksheet.objectives, general_competencies: e.target.value } })} className="w-full p-2.5 border rounded-xl text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">3. Năng lực đặc thù môn học</label>
                  <textarea rows={2} value={worksheet.objectives?.specific_competencies || ''} onChange={(e) => setWorksheet({ ...worksheet, objectives: { ...worksheet.objectives, specific_competencies: e.target.value } })} className="w-full p-2.5 border rounded-xl text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">4. Phẩm chất</label>
                  <textarea rows={2} value={worksheet.objectives?.qualities || ''} onChange={(e) => setWorksheet({ ...worksheet, objectives: { ...worksheet.objectives, qualities: e.target.value } })} className="w-full p-2.5 border rounded-xl text-sm" />
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Thiết bị, học liệu & Hướng dẫn chung</label>
                <textarea rows={2} value={worksheet.general_instructions || ''} onChange={(e) => setWorksheet({ ...worksheet, general_instructions: e.target.value })} className="w-full p-2.5 border rounded-xl text-sm" />
              </div>
            </div>
          </div>
        )}

        {activeTab === 'stations' && (
          <div className="space-y-6">
            <div className="flex justify-between items-center bg-indigo-50 p-4 rounded-2xl border border-indigo-100">
              <p className="text-xs font-semibold text-indigo-900">Hỗ trợ công thức Toán/Hóa học bằng dấu $ (VD: $H_2SO_4$, $CH_3COOH$).</p>
              <button onClick={handleAddStation} className="bg-indigo-600 text-white px-4 py-2 rounded-xl text-xs font-bold flex items-center space-x-1">
                <Plus className="w-4 h-4" />
                <span>Thêm Trạm</span>
              </button>
            </div>

            {stations.map((st, sIdx) => (
              <div key={st.id} className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                <div className="bg-slate-50 px-5 py-4 border-b flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center space-x-2">
                    <span className="w-7 h-7 rounded-lg text-white font-bold flex items-center justify-center text-xs" style={{ backgroundColor: st.color }}>
                      {sIdx + 1}
                    </span>
                    <input
                      type="text"
                      value={st.title}
                      onChange={(e) => setStations(stations.map((item) => (item.id === st.id ? { ...item, title: e.target.value } : item)))}
                      className="font-bold text-sm bg-white border px-3 py-1.5 rounded-lg"
                    />
                    <input
                      type="color"
                      value={st.color}
                      onChange={(e) => setStations(stations.map((item) => (item.id === st.id ? { ...item, color: e.target.value } : item)))}
                      className="w-8 h-8 rounded cursor-pointer"
                    />
                  </div>

                  <div className="flex items-center space-x-3 text-xs">
                    {sIdx > 0 && (
                      <div className="flex items-center space-x-1 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-lg">
                        <Lock className="w-3.5 h-3.5 text-amber-600" />
                        <span className="font-semibold text-amber-900">Mật mã mở trạm:</span>
                        <input
                          type="text"
                          value={st.unlock_passcode || ''}
                          onChange={(e) => setStations(stations.map((item) => (item.id === st.id ? { ...item, unlock_passcode: e.target.value.toUpperCase() } : item)))}
                          placeholder="Mật mã"
                          className="w-24 p-1 border rounded font-mono font-bold uppercase text-center bg-white"
                        />
                      </div>
                    )}
                    <button onClick={() => handleDeleteStation(st.id)} className="text-red-500 hover:bg-red-50 p-1.5 rounded-lg">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="p-5 space-y-4">
                  <input
                    type="text"
                    placeholder="Hướng dẫn thực hiện trạm này cho học sinh..."
                    value={st.instructions || ''}
                    onChange={(e) => setStations(stations.map((item) => (item.id === st.id ? { ...item, instructions: e.target.value } : item)))}
                    className="w-full p-2.5 bg-slate-50 border rounded-xl text-xs"
                  />

                  {(blocksByStation[st.id] || []).map((blk, bIdx) => (
                    <div key={blk.id} className="border border-slate-200 rounded-xl p-4 bg-slate-50/60 space-y-3">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-indigo-700 uppercase">#{bIdx + 1} • Loại: {blk.block_type}</span>
                        <div className="flex items-center space-x-3">
                          {!['text', 'image', 'video'].includes(blk.block_type) && (
                            <label className="flex items-center space-x-1">
                              <span>Điểm:</span>
                              <input
                                type="number"
                                step="0.25"
                                value={blk.points}
                                onChange={(e) => updateBlock(st.id, blk.id, { points: e.target.value })}
                                className="w-16 p-1 border rounded bg-white text-center font-bold"
                              />
                            </label>
                          )}
                          <button onClick={() => handleDeleteBlock(st.id, blk.id)} className="text-red-500 hover:underline">Xóa</button>
                        </div>
                      </div>

                      {blk.block_type === 'text' && (
                        <textarea
                          rows={2}
                          value={blk.content?.text || ''}
                          onChange={(e) => updateBlock(st.id, blk.id, { content: { ...blk.content, text: e.target.value } })}
                          className="w-full p-2.5 border rounded-xl text-sm bg-white"
                        />
                      )}

                      {blk.block_type === 'video' && (
                        <input
                          type="text"
                          placeholder="Dán đường link YouTube..."
                          value={blk.content?.youtubeUrl || ''}
                          onChange={(e) => updateBlock(st.id, blk.id, { content: { ...blk.content, youtubeUrl: e.target.value } })}
                          className="w-full p-2.5 border rounded-xl text-sm bg-white"
                        />
                      )}

                      {blk.block_type === 'image' && (
                        <div className="space-y-2">
                          <input
                            type="text"
                            placeholder="Dán đường dẫn hình ảnh (URL)..."
                            value={blk.content?.imageUrl || ''}
                            onChange={(e) => updateBlock(st.id, blk.id, { content: { ...blk.content, imageUrl: e.target.value } })}
                            className="w-full p-2.5 border rounded-xl text-sm bg-white"
                          />
                          <input
                            type="text"
                            placeholder="Chú thích hình ảnh..."
                            value={blk.content?.caption || ''}
                            onChange={(e) => updateBlock(st.id, blk.id, { content: { ...blk.content, caption: e.target.value } })}
                            className="w-full p-2 border rounded-xl text-xs bg-white"
                          />
                        </div>
                      )}

                      {blk.block_type === 'mcq_single' && (
                        <div className="space-y-2">
                          <input
                            type="text"
                            value={blk.content?.question || ''}
                            onChange={(e) => updateBlock(st.id, blk.id, { content: { ...blk.content, question: e.target.value } })}
                            className="w-full p-2.5 border rounded-xl text-sm font-semibold bg-white"
                          />
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {(blk.content?.options || []).map((opt: string, oIdx: number) => (
                              <div key={oIdx} className="flex items-center space-x-2">
                                <input
                                  type="radio"
                                  checked={Number(blk.answer_key?.correctIndex) === oIdx}
                                  onChange={() => updateBlock(st.id, blk.id, { answer_key: { correctIndex: oIdx } })}
                                />
                                <input
                                  type="text"
                                  value={opt}
                                  onChange={(e) => {
                                    const nextOpts = [...blk.content.options];
                                    nextOpts[oIdx] = e.target.value;
                                    updateBlock(st.id, blk.id, { content: { ...blk.content, options: nextOpts } });
                                  }}
                                  className="flex-1 p-2 border rounded-lg text-xs bg-white"
                                />
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {blk.block_type === 'essay' && (
                        <textarea
                          rows={2}
                          value={blk.content?.prompt || ''}
                          onChange={(e) => updateBlock(st.id, blk.id, { content: { ...blk.content, prompt: e.target.value } })}
                          className="w-full p-2.5 border rounded-xl text-sm bg-white"
                        />
                      )}

                      {/* --- MATCHING ĐÃ HOÀN THIỆN THÊM / XÓA DÒNG --- */}
                      {blk.block_type === 'matching' && (
                        <div className="space-y-3">
                          <input
                            type="text"
                            placeholder="Nhập yêu cầu câu hỏi ghép nối..."
                            value={blk.content?.prompt || ''}
                            onChange={(e) => updateBlock(st.id, blk.id, { content: { ...blk.content, prompt: e.target.value } })}
                            className="w-full p-2.5 border rounded-xl text-xs font-bold bg-white"
                          />
                          <label className="block text-xs font-medium text-slate-700">Các cặp ghép nối tương ứng:</label>
                          {(() => {
                            let currentPairs = blk.answer_key?.pairs;
                            if (!currentPairs || !Array.isArray(currentPairs) || currentPairs.length === 0) {
                              const lItems = blk.content?.leftItems || ['Chất A', 'Chất B'];
                              const rItems = blk.content?.rightItems || ['Tính chất A', 'Tính chất B'];
                              currentPairs = lItems.map((l: string, idx: number) => ({
                                left: l,
                                right: rItems[idx] || ''
                              }));
                            }

                            return (
                              <div className="space-y-2">
                                {currentPairs.map((pair: any, pIdx: number) => (
                                  <div key={pIdx} className="flex items-center gap-2">
                                    <input
                                      type="text"
                                      placeholder={`Vế trái ${pIdx + 1}`}
                                      value={pair.left || ''}
                                      onChange={(e) => {
                                        const nextPairs = [...currentPairs];
                                        nextPairs[pIdx] = { ...pair, left: e.target.value };
                                        updateBlock(st.id, blk.id, { answer_key: { ...blk.answer_key, pairs: nextPairs } });
                                      }}
                                      className="flex-1 p-2 border rounded-lg text-xs bg-white"
                                    />
                                    <input
                                      type="text"
                                      placeholder={`Vế phải ${pIdx + 1}`}
                                      value={pair.right || ''}
                                      onChange={(e) => {
                                        const nextPairs = [...currentPairs];
                                        nextPairs[pIdx] = { ...pair, right: e.target.value };
                                        updateBlock(st.id, blk.id, { answer_key: { ...blk.answer_key, pairs: nextPairs } });
                                      }}
                                      className="flex-1 p-2 border rounded-lg text-xs bg-white"
                                    />
                                    {currentPairs.length > 2 && (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          const nextPairs = currentPairs.filter((_: any, i: number) => i !== pIdx);
                                          updateBlock(st.id, blk.id, { answer_key: { ...blk.answer_key, pairs: nextPairs } });
                                        }}
                                        className="text-red-500 hover:text-red-700 p-1 text-xs font-bold"
                                      >
                                        Xóa
                                      </button>
                                    )}
                                  </div>
                                ))}
                                <button
                                  type="button"
                                  onClick={() => {
                                    const nextPairs = [...currentPairs, { left: '', right: '' }];
                                    updateBlock(st.id, blk.id, { answer_key: { ...blk.answer_key, pairs: nextPairs } });
                                  }}
                                  className="mt-1 text-xs bg-indigo-50 text-indigo-600 hover:bg-indigo-100 font-bold px-3 py-1.5 rounded-lg transition"
                                >
                                  + Thêm cặp ghép nối
                                </button>
                              </div>
                            );
                          })()}
                        </div>
                      )}

                      {blk.block_type === 'puzzle' && (
                        <div className="space-y-2">
                          <input
                            type="text"
                            value={blk.content?.prompt || ''}
                            onChange={(e) => updateBlock(st.id, blk.id, { content: { ...blk.content, prompt: e.target.value } })}
                            className="w-full p-2 border rounded-xl text-xs font-bold bg-white"
                          />
                          <input
                            type="text"
                            placeholder="Nhập các bước đúng thứ tự, cách nhau bởi dấu phẩy (,)"
                            value={(blk.answer_key?.items || []).join(', ')}
                            onChange={(e) => {
                              const items = e.target.value.split(',').map((s) => s.trim()).filter(Boolean);
                              updateBlock(st.id, blk.id, {
                                content: { ...blk.content, shuffledItems: [...items].reverse() },
                                answer_key: { items },
                              });
                            }}
                            className="w-full p-2 border rounded-lg text-xs bg-white"
                          />
                        </div>
                      )}
                    </div>
                  ))}

                  <div className="flex flex-wrap gap-2 pt-2">
                    <button onClick={() => handleAddBlock(st.id, 'text')} className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 rounded-lg text-xs font-bold">+ Văn Bản / Công Thức</button>
                    <button onClick={() => handleAddBlock(st.id, 'image')} className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 rounded-lg text-xs font-bold">+ Hình Ảnh</button>
                    <button onClick={() => handleAddBlock(st.id, 'video')} className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 rounded-lg text-xs font-bold">+ Video YouTube</button>
                    <button onClick={() => handleAddBlock(st.id, 'mcq_single')} className="px-3 py-1.5 bg-indigo-50 text-indigo-700 hover:bg-indigo-100 rounded-lg text-xs font-bold">+ Trắc Nghiệm</button>
                    <button onClick={() => handleAddBlock(st.id, 'essay')} className="px-3 py-1.5 bg-indigo-50 text-indigo-700 hover:bg-indigo-100 rounded-lg text-xs font-bold">+ Tự Luận</button>
                    <button onClick={() => handleAddBlock(st.id, 'matching')} className="px-3 py-1.5 bg-indigo-50 text-indigo-700 hover:bg-indigo-100 rounded-lg text-xs font-bold">+ Ghép Nối</button>
                    <button onClick={() => handleAddBlock(st.id, 'puzzle')} className="px-3 py-1.5 bg-indigo-50 text-indigo-700 hover:bg-indigo-100 rounded-lg text-xs font-bold">+ Mảnh Ghép</button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
