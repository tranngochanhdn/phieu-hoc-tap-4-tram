export interface GradeResult {
  is_correct: boolean | null;
  score_awarded: number;
}

export function gradeBlockResponse(
  blockType: string,
  points: number,
  studentResponse: any,
  answerKey: any
): GradeResult {
  if (studentResponse === null || studentResponse === undefined || studentResponse === '') {
    return { is_correct: false, score_awarded: 0 };
  }

  // Học liệu chỉ đọc (text, image, video) -> 0 điểm câu hỏi
  if (['text', 'image', 'video'].includes(blockType)) {
    return { is_correct: true, score_awarded: 0 };
  }

  // Tự luận -> Chờ giáo viên chấm thủ công
  if (blockType === 'essay') {
    return { is_correct: null, score_awarded: 0 };
  }

  // Trắc nghiệm 1 đáp án
  if (blockType === 'mcq_single') {
    const isCorrect = Number(studentResponse) === Number(answerKey?.correctIndex);
    return {
      is_correct: isCorrect,
      score_awarded: isCorrect ? Number(points) : 0,
    };
  }

  // Trắc nghiệm nhiều đáp án
  if (blockType === 'mcq_multi') {
    const expected: number[] = (answerKey?.correctIndices || []).map(Number).sort();
    const actual: number[] = Array.isArray(studentResponse) ? studentResponse.map(Number).sort() : [];
    const isCorrect =
      expected.length === actual.length &&
      expected.every((val, idx) => val === actual[idx]);
    return {
      is_correct: isCorrect,
      score_awarded: isCorrect ? Number(points) : 0,
    };
  }

  // Ghép nối (Matching): studentResponse = { "0": "1", "1": "0" }
  if (blockType === 'matching') {
    const pairs: { left: string; right: string }[] = answerKey?.pairs || [];
    if (pairs.length === 0) return { is_correct: false, score_awarded: 0 };
    let correctPairs = 0;
    pairs.forEach((_, idx) => {
      if (String(studentResponse?.[idx]) === String(idx)) {
        correctPairs++;
      }
    });
    const ratio = correctPairs / pairs.length;
    return {
      is_correct: ratio === 1,
      score_awarded: Math.round(Number(points) * ratio * 100) / 100,
    };
  }

  // Mảnh ghép sắp xếp thứ tự (Puzzle): studentResponse = ["Bước 1", "Bước 2", ...]
  if (blockType === 'puzzle') {
    const expectedOrder: string[] = answerKey?.items || [];
    const actualOrder: string[] = Array.isArray(studentResponse) ? studentResponse : [];
    const isCorrect =
      expectedOrder.length === actualOrder.length &&
      expectedOrder.every((val, idx) => val.trim() === actualOrder[idx]?.trim());
    return {
      is_correct: isCorrect,
      score_awarded: isCorrect ? Number(points) : 0,
    };
  }

  return { is_correct: false, score_awarded: 0 };
}
