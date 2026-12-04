'use client';

import { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import MathChemistryText from '@/components/shared/MathChemistryText';
import { Lock, CheckCircle, Clock, Send, PlayCircle, KeyRound, ChevronRight } from 'lucide-react';

export default function StudentStudyPage() {
  const params = useParams();
  const code = String(params.code || '').toUpperCase();

  const [sessionToken, setSessionToken] = useState('');
  const [joined, setJoined] = useState(false);
  const [studentName, setStudentName] = useState('');
  const [className, setClassName] = useState('');
  const [groupMembers, setGroupMembers] = useState('');

  const [worksheet, setWorksheet] = useState<any>(null);
  const [stations, setStations] = useState<any[]>([]);
  const [submission, setSubmission] = useState<any>(null);
  const [blocks, setBlocks] = useState<any[]>([]);
  const [answersMap, setAnswersMap] = useState<{ [blockId: string]: any }>({});

  const [activeStationIdx, setActiveStationIdx] = useState(0);
  const [passcodeInput, setPasscodeInput] = useState('');
  const [grantedCodeBanner, setGrantedCodeBanner] = useState('');
  const [showSubmitModal, setShowSubmitModal] = useState(false);
  const [remainingSeconds, setRemainingSeconds] = useState<number | null>(null);

  useEffect(() => {
    const storageKey = `pht4t_token_${code}`;
    let token = localStorage.getItem(storageKey);
    if (!token) {
      token = 'stu_' + Math.random().toString(36).substring(2) + Date.now();
      localStorage.setItem(storageKey, token);
    }
    setSessionToken(token);

    // Khôi phục phiên nếu học sinh F5 tải lại trang
    fetch('/api/study/init', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code, sessionToken: token }),
    })
      .then((r) => r.json())
      .then((data) => {
        if (data.worksheet) setWorksheet(data.worksheet);
        if (data.stations) setStations(data.stations);
        if (data.submission) {
          setSubmission(data.submission);
          setJoined(true);
          setBlocks(data.blocks || []);
          const ansObj: any = {};
          (data.answers || []).forEach((a: any) => { ansObj[a.block_id] = a.student_response; });
          setAnswersMap(ansObj);
        }
      });
  }, [code]);

  // Đồng hồ đếm ngược chuẩn thời gian máy chủ
  useEffect(() => {
    if (!worksheet || !joined) return;
    const totalSecs = (worksheet.duration_minutes || 45) * 60;
    const started = worksheet.timer_started_at ? new Date(worksheet.timer_started_at).getTime() : Date.now();
    const interval = setInterval(() => {
      const elapsed = Math.floor((Date.now() - started) / 1000);
      setRemainingSeconds(Math.max(0, totalSecs - elapsed));
    }, 1000);
    return () => clearInterval(interval);
  }, [worksheet, joined]);

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/study/init', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code, studentName, className, groupMembers, sessionToken }),
    });
    const data = await res.json();
    if (data.error) {
      alert(data.error);
      return;
    }
    setWorksheet(data.worksheet);
    setStations(data.stations || []);
    setSubmission(data.submission);
    setBlocks(data.blocks || []);
    setJoined(true);
  };

  // Tự động lưu câu trả lời ngay khi học sinh nhập
  const handleAnswerChange = async (blockId: string, value: any) => {
    const nextAnswers = { ...answersMap, [blockId]: value };
    setAnswersMap(nextAnswers);
    localStorage.setItem(`pht4t_draft_${sessionToken}`, JSON.stringify(nextAnswers));

    await fetch('/api/submissions/submit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessionToken, answersMap: { [blockId]: value }, finalize: false }),
    });
  };

  // Hoàn thành trạm hiện tại & Lấy mật mã trạm kế tiếp
  const handleCompleteCurrentStation = async () => {
    const currentSt = stations[activeStationIdx];
    const nextSt = stations[activeStationIdx + 1];
    if (!nextSt) {
      setShowSubmitModal(true);
      return;
    }
    const res = await fetch('/api/stations/unlock', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sessionToken,
        requestAutoCode: true,
        currentStationId: currentSt.id,
        targetStationId: nextSt.id,
      }),
    });
    const data = await res.json();
    setGrantedCodeBanner(`Chúc mừng! Mật mã mở khóa ${nextSt.title} của bạn là: ${data.grantedPasscode}`);
    setSubmission({
      ...submission,
      completed_station_ids: data.completedStationIds,
      progress_percent: data.progressPercent,
    });
    setActiveStationIdx(activeStationIdx + 1);
  };

  // Nhập mật mã mở khóa trạm
  const handleUnlockStation = async (targetStationId: string) => {
    const res = await fetch('/api/stations/unlock', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessionToken, targetStationId, passcode: passcodeInput }),
    });
    const data = await res.json();
    if (data.error) {
      alert(data.error);
      return;
    }
    setSubmission({ ...submission, unlocked_station_ids: data.unlockedStationIds });
    setBlocks((prev) => [...prev, ...(data.blocks || [])]);
    setPasscodeInput('');
    setGrantedCodeBanner('');
  };

  // Xác nhận nộp bài
  const handleConfirmSubmit = async () => {
    const res = await fetch('/api/submissions/submit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessionToken, answersMap, finalize: true }),
    });
    const data = await res.json();
    if (data.submission) {
      setSubmission(data.submission);
      setShowSubmitModal(false);
    }
  };

  if (!joined) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-indigo-900 via-slate-900 to-indigo-950 flex items-center justify-center p-4">
        <div className="bg-white rounded-3xl max-w-md w-full p-8 shadow-2xl space-y-5">
          <div className="text-center">
            <div className="w-12 h-12 bg-indigo-600 rounded-2xl mx-auto flex items-center justify-center text-white font-bold text-xl mb-2">4T</div>
            <h1 className="text-xl font-extrabold text-slate-900">Vào Học Phiếu 4 Trạm</h1>
            <p className="text-xs text-slate-500">Mã phiếu: <span className="font-mono font-bold text-indigo-600">{code}</span></p>
          </div>

          {worksheet && (
            <div className="bg-indigo-50 p-4 rounded-xl border border-indigo-100">
              <p className="font-bold text-sm text-indigo-900">{worksheet.title}</p>
              <p className="text-xs text-indigo-700 mt-1">{worksheet.subject} • {worksheet.grade} • {worksheet.duration_minutes} phút</p>
            </div>
          )}

          <form onSubmit={handleJoin} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Họ và tên học sinh hoặc Tên nhóm *</label>
              <input type="text" required value={studentName} onChange={(e) => setStudentName(e.target.value)} placeholder="VD: Nguyễn Văn An / Nhóm 1" className="w-full p-3 border rounded-xl text-sm" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Lớp *</label>
              <input type="text" required value={className} onChange={(e) => setClassName(e.target.value)} placeholder="VD: 12/5" className="w-full p-3 border rounded-xl text-sm" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Thành viên nhóm (nếu làm theo nhóm)</label>
              <input type="text" value={groupMembers} onChange={(e) => setGroupMembers(e.target.value)} placeholder="VD: An, Bình, Chi" className="w-full p-3 border rounded-xl text-sm" />
            </div>
            <button type="submit" className="w-full bg-indigo-600 hover:bg-indigo-700 text-white py-3.5 rounded-xl font-bold text-sm flex items-center justify-center space-x-2 shadow-lg">
              <span>BẮT ĐẦU TRẠM 1</span>
              <PlayCircle className="w-5 h-5" />
            </button>
          </form>
        </div>
      </div>
    );
  }

  if (submission?.status === 'submitted') {
    return (
      <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4">
        <div className="bg-white rounded-3xl max-w-md w-full p-8 text-center shadow-xl space-y-4">
          <CheckCircle className="w-16 h-16 text-emerald-500 mx-auto" />
          <h1 className="text-2xl font-extrabold text-slate-900">Nộp Bài Thành Công!</h1>
          <p className="text-sm text-slate-600">Học sinh/Nhóm: <span className="font-bold">{submission.student_name}</span> ({submission.class_name})</p>
          <div className="bg-indigo-50 p-4 rounded-2xl">
            <p className="text-xs text-indigo-700 font-semibold">Điểm chấm tự động hiện tại:</p>
            <p className="text-3xl font-extrabold text-indigo-900 mt-1">{submission.auto_score} điểm</p>
            {!submission.is_final_graded && <p className="text-[11px] text-amber-700 mt-1">(Điểm tạm tính — đang chờ giáo viên chấm câu tự luận)</p>}
          </div>
        </div>
      </div>
    );
  }

  const currentStation = stations[activeStationIdx];
  const isCurrentUnlocked = currentStation && (submission?.unlocked_station_ids || []).includes(currentStation.id);
  const stationBlocks = currentStation ? blocks.filter((b) => b.station_id === currentStation.id) : [];

  const mins = remainingSeconds !== null ? Math.floor(remainingSeconds / 60) : 45;
  const secs = remainingSeconds !== null ? remainingSeconds % 60 : 0;

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col">
      {/* Header & Thanh tiến độ */}
      <header className="bg-white border-b sticky top-0 z-40 shadow-sm">
        <div className="max-w-6xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-bold text-sm sm:text-base text-slate-900">{worksheet?.title}</h1>
            <p className="text-xs text-slate-500">{submission?.student_name} • Lớp {submission?.class_name}</p>
          </div>
          <div className="flex items-center space-x-3">
            <div className="bg-slate-900 text-white px-3.5 py-2 rounded-xl font-mono font-bold text-xs flex items-center space-x-1.5">
              <Clock className="w-4 h-4 text-amber-400" />
              <span>{String(mins).padStart(2, '0')}:{String(secs).padStart(2, '0')}</span>
            </div>
            <button
              onClick={() => setShowSubmitModal(true)}
              className="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-xl font-bold text-xs flex items-center space-x-1.5 shadow"
            >
              <Send className="w-3.5 h-3.5" />
              <span>NỘP BÀI</span>
            </button>
          </div>
        </div>

        {/* Thanh tiến độ & Chọn trạm */}
        <div className="bg-slate-50 border-t px-4 py-2.5">
          <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center space-x-2">
              <span className="text-xs font-bold text-indigo-700">Tiến độ: {submission?.progress_percent || 0}%</span>
              <div className="w-36 bg-slate-200 h-2 rounded-full overflow-hidden">
                <div className="bg-indigo-600 h-full transition-all" style={{ width: `${submission?.progress_percent || 0}%` }} />
              </div>
            </div>

            <div className="flex items-center space-x-2 overflow-x-auto">
              {stations.map((st, idx) => {
                const unlocked = (submission?.unlocked_station_ids || []).includes(st.id);
                const completed = (submission?.completed_station_ids || []).includes(st.id);
                return (
                  <button
                    key={st.id}
                    onClick={() => setActiveStationIdx(idx)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center space-x-1 shrink-0 transition ${
                      activeStationIdx === idx
                        ? 'bg-indigo-600 text-white'
                        : completed
                        ? 'bg-emerald-100 text-emerald-800'
                        : unlocked
                        ? 'bg-white border text-slate-700'
                        : 'bg-slate-200 text-slate-500'
                    }`}
                  >
                    {!unlocked && <Lock className="w-3 h-3" />}
                    {completed && <CheckCircle className="w-3 h-3" />}
                    <span>{st.title}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 py-6 w-full flex-1 space-y-4">
        {grantedCodeBanner && (
          <div className="bg-emerald-600 text-white p-4 rounded-2xl font-bold text-sm flex items-center justify-between shadow-lg">
            <span>{grantedCodeBanner}</span>
          </div>
        )}

        {currentStation && (
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="p-5 text-white font-bold flex items-center justify-between" style={{ backgroundColor: currentStation.color || '#2563EB' }}>
              <div>
                <h2 className="text-lg">{currentStation.title}</h2>
                {currentStation.instructions && <p className="text-xs opacity-90 mt-1">{currentStation.instructions}</p>}
              </div>
            </div>

            <div className="p-6">
              {!isCurrentUnlocked ? (
                <div className="max-w-md mx-auto text-center bg-amber-50 border border-amber-200 p-6 rounded-2xl space-y-4">
                  <KeyRound className="w-10 h-10 text-amber-600 mx-auto" />
                  <h3 className="font-bold text-amber-900">Trạm Này Đang Khóa</h3>
                  <p className="text-xs text-amber-700">Hoàn thành trạm trước để nhận mật mã hoặc nhập mật mã từ giáo viên:</p>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={passcodeInput}
                      onChange={(e) => setPasscodeInput(e.target.value.toUpperCase())}
                      placeholder="NHẬP MẬT MÃ"
                      className="flex-1 p-3 border rounded-xl font-mono font-bold text-center uppercase"
                    />
                    <button
                      onClick={() => handleUnlockStation(currentStation.id)}
                      className="bg-amber-600 hover:bg-amber-700 text-white px-5 rounded-xl font-bold text-xs"
                    >
                      Mở Khóa
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-6">
                  {stationBlocks.map((blk, idx) => (
                    <div key={blk.id} className="p-5 rounded-2xl border border-slate-200 bg-slate-50/50 space-y-3">
                      {blk.block_type === 'text' && (
                        <div className="text-sm text-slate-800">
                          <MathChemistryText text={blk.content?.text || ''} />
                        </div>
                      )}

                      {blk.block_type === 'image' && blk.content?.imageUrl && (
                        <figure className="space-y-1 text-center">
                          <img src={blk.content.imageUrl} alt={blk.content.caption} className="max-h-80 mx-auto rounded-xl border" />
                          {blk.content.caption && <figcaption className="text-xs text-slate-500">{blk.content.caption}</figcaption>}
                        </figure>
                      )}

                      {blk.block_type === 'video' && blk.content?.youtubeUrl && (
                        <div className="aspect-video rounded-xl overflow-hidden border">
                          <iframe
                            className="w-full h-full"
                            src={blk.content.youtubeUrl.replace('watch?v=', 'embed/')}
                            allowFullScreen
                          />
                        </div>
                      )}

                      {blk.block_type === 'mcq_single' && (
                        <div className="space-y-3">
                          <p className="font-bold text-sm text-slate-900">
                            Câu {idx + 1} ({blk.points} điểm): <MathChemistryText text={blk.content?.question || ''} />
                          </p>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            {(blk.content?.options || []).map((opt: string, oIdx: number) => (
                              <label key={oIdx} className="flex items-center space-x-2.5 p-3 bg-white border rounded-xl cursor-pointer hover:border-indigo-400 text-sm">
                                <input
                                  type="radio"
                                  name={`q_${blk.id}`}
                                  checked={Number(answersMap[blk.id]) === oIdx}
                                  onChange={() => handleAnswerChange(blk.id, oIdx)}
                                />
                                <MathChemistryText text={opt} />
                              </label>
                            ))}
                          </div>
                        </div>
                      )}

                      {blk.block_type === 'essay' && (
                        <div className="space-y-2">
                          <p className="font-bold text-sm text-slate-900">
                            Câu {idx + 1} ({blk.points} điểm): <MathChemistryText text={blk.content?.prompt || ''} />
                          </p>
                          <textarea
                            rows={4}
                            value={answersMap[blk.id] || ''}
                            onChange={(e) => handleAnswerChange(blk.id, e.target.value)}
                            placeholder="Nhập câu trả lời chi tiết của bạn (tự động lưu)..."
                            className="w-full p-3.5 border rounded-xl text-sm bg-white"
                          />
                        </div>
                      )}

                      {blk.block_type === 'matching' && (
                        <div className="space-y-2">
                          <p className="font-bold text-sm text-slate-900">{blk.content?.prompt}</p>
                          {(blk.content?.leftItems || []).map((leftText: string, lIdx: number) => (
                            <div key={lIdx} className="grid grid-cols-2 gap-3 items-center bg-white p-2.5 rounded-xl border text-xs">
                              <span className="font-semibold">{leftText}</span>
                              <select
                                value={answersMap[blk.id]?.[lIdx] ?? ''}
                                onChange={(e) => {
                                  const nextMatch = { ...(answersMap[blk.id] || {}), [lIdx]: e.target.value };
                                  handleAnswerChange(blk.id, nextMatch);
                                }}
                                className="p-2 border rounded-lg"
                              >
                                <option value="">-- Chọn cặp tương ứng --</option>
                                {(blk.content?.rightItems || []).map((rText: string, rIdx: number) => (
                                  <option key={rIdx} value={rIdx}>{rText}</option>
                                ))}
                              </select>
                            </div>
                          ))}
                        </div>
                      )}

                      {blk.block_type === 'puzzle' && (
                        <div className="space-y-2">
                          <p className="font-bold text-sm text-slate-900">{blk.content?.prompt}</p>
                          <p className="text-xs text-slate-500">Các mảnh ghép: {(blk.content?.shuffledItems || []).join(' | ')}</p>
                          <input
                            type="text"
                            placeholder="Nhập lại các mảnh ghép theo đúng thứ tự, cách nhau bởi dấu phẩy (,)"
                            value={Array.isArray(answersMap[blk.id]) ? answersMap[blk.id].join(', ') : (answersMap[blk.id] || '')}
                            onChange={(e) => handleAnswerChange(blk.id, e.target.value.split(',').map((x) => x.trim()))}
                            className="w-full p-3 border rounded-xl text-xs bg-white"
                          />
                        </div>
                      )}
                    </div>
                  ))}

                  <div className="flex justify-end pt-4 border-t">
                    <button
                      onClick={handleCompleteCurrentStation}
                      className="bg-indigo-600 hover:bg-indigo-700 text-white px-6 py-3 rounded-xl font-bold text-xs flex items-center space-x-2 shadow"
                    >
                      <span>{activeStationIdx < stations.length - 1 ? 'HOÀN THÀNH TRẠM & LẤY MẬT MÃ TIẾP THEO' : 'HOÀN THÀNH & NỘP BÀI'}</span>
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </main>

      {/* Hộp thoại xác nhận nộp bài (Mục H) */}
      {showSubmitModal && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl">
            <h3 className="font-extrabold text-lg text-slate-900">Xác Nhận Nộp Bài</h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Bạn có chắc chắn muốn nộp bài không?
              <br />
              Hệ thống sẽ ghi nhận toàn bộ câu trả lời hiện có. Những câu hỏi chưa hoàn thành sẽ được đánh dấu là chưa làm.
              <br />
              Bạn có chắc chắn muốn nộp bài?
            </p>
            <div className="flex gap-3 pt-2">
              <button
                onClick={() => setShowSubmitModal(false)}
                className="flex-1 py-3 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl font-bold text-xs"
              >
                QUAY LẠI LÀM TIẾP
              </button>
              <button
                onClick={handleConfirmSubmit}
                className="flex-1 py-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold text-xs"
              >
                XÁC NHẬN NỘP BÀI
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
