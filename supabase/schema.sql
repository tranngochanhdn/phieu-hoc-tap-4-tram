-- CHẠY TOÀN BỘ FILE NÀY TRONG SQL EDITOR CỦA SUPABASE
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. HỒ SƠ GIÁO VIÊN
CREATE TABLE IF NOT EXISTS profiles (
  id UUID REFERENCES auth.users(id) ON DELETE CASCADE PRIMARY KEY,
  full_name TEXT NOT NULL,
  email TEXT UNIQUE NOT NULL,
  school_name TEXT DEFAULT 'Trường THPT Cẩm Lệ',
  department TEXT DEFAULT 'Tổ Hóa - Sinh',
  subject TEXT DEFAULT 'Hóa học',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Tự động tạo profile khi đăng ký tài khoản
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, email)
  VALUES (new.id, COALESCE(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)), new.email);
  RETURN new;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE PROCEDURE public.handle_new_user();

-- 2. LỚP HỌC & DANH SÁCH HỌC SINH / NHÓM
CREATE TABLE IF NOT EXISTS classes (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  teacher_id UUID REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  name TEXT NOT NULL,
  grade TEXT NOT NULL,
  academic_year TEXT DEFAULT '2026-2027',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS class_students (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  class_id UUID REFERENCES classes(id) ON DELETE CASCADE NOT NULL,
  student_code TEXT,
  full_name TEXT NOT NULL,
  group_name TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. PHIẾU HỌC TẬP
CREATE TABLE IF NOT EXISTS worksheets (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  teacher_id UUID REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  code TEXT UNIQUE NOT NULL,
  school_name TEXT,
  department TEXT,
  subject TEXT NOT NULL,
  grade TEXT NOT NULL,
  title TEXT NOT NULL,
  lesson_period TEXT,
  teacher_name TEXT,
  duration_minutes INT DEFAULT 45,
  execution_date DATE DEFAULT CURRENT_DATE,
  objectives JSONB DEFAULT '{"knowledge": "", "general_competencies": "", "specific_competencies": "", "qualities": ""}'::jsonb,
  equipment_materials TEXT,
  general_instructions TEXT,
  required_outcomes TEXT,
  status TEXT DEFAULT 'published' CHECK (status IN ('draft', 'published', 'archived')),
  is_public BOOLEAN DEFAULT TRUE,
  access_mode TEXT DEFAULT 'open' CHECK (access_mode IN ('open', 'class_only', 'passcode')),
  access_passcode TEXT,
  target_class_ids UUID[] DEFAULT '{}',
  timer_status TEXT DEFAULT 'running' CHECK (timer_status IN ('stopped', 'running', 'paused', 'ended')),
  timer_started_at TIMESTAMPTZ DEFAULT NOW(),
  timer_remaining_seconds INT DEFAULT 2700,
  auto_submit_on_timeout BOOLEAN DEFAULT FALSE,
  leaderboard_config JSONB DEFAULT '{"enabled": true, "mode": "individual", "anonymous": false, "show_score": true}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Lịch sử chỉnh sửa
CREATE TABLE IF NOT EXISTS worksheet_revisions (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  worksheet_id UUID REFERENCES worksheets(id) ON DELETE CASCADE NOT NULL,
  snapshot JSONB NOT NULL,
  saved_by UUID REFERENCES profiles(id),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 4. CÁC TRẠM HỌC TẬP
CREATE TABLE IF NOT EXISTS stations (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  worksheet_id UUID REFERENCES worksheets(id) ON DELETE CASCADE NOT NULL,
  order_index INT NOT NULL,
  title TEXT NOT NULL,
  icon TEXT DEFAULT 'compass',
  color TEXT DEFAULT '#2563EB',
  instructions TEXT,
  is_active BOOLEAN DEFAULT TRUE,
  duration_minutes INT DEFAULT 10,
  max_score NUMERIC(6,2) DEFAULT 2.5,
  unlock_passcode TEXT,
  unlock_condition TEXT DEFAULT 'required_done' CHECK (unlock_condition IN ('all_required', 'min_score', 'required_done', 'manual_teacher')),
  min_score_to_unlock NUMERIC(6,2) DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 5. THÀNH PHẦN NỘI DUNG & CÂU HỎI (BLOCKS)
CREATE TABLE IF NOT EXISTS station_blocks (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  station_id UUID REFERENCES stations(id) ON DELETE CASCADE,
  teacher_id UUID REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  order_index INT NOT NULL,
  block_type TEXT NOT NULL, -- text, image, video, mcq_single, mcq_multi, essay, matching, puzzle
  is_required BOOLEAN DEFAULT TRUE,
  points NUMERIC(6,2) DEFAULT 1.0,
  content JSONB NOT NULL,
  answer_key JSONB,
  is_in_bank BOOLEAN DEFAULT FALSE,
  bank_metadata JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 6. BÀI LÀM CỦA HỌC SINH / NHÓM
CREATE TABLE IF NOT EXISTS submissions (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  worksheet_id UUID REFERENCES worksheets(id) ON DELETE CASCADE NOT NULL,
  class_id UUID REFERENCES classes(id) ON DELETE SET NULL,
  participant_type TEXT DEFAULT 'individual' CHECK (participant_type IN ('individual', 'group')),
  student_name TEXT NOT NULL,
  class_name TEXT NOT NULL,
  group_members TEXT,
  session_token TEXT UNIQUE NOT NULL,
  unlocked_station_ids UUID[] DEFAULT '{}',
  completed_station_ids UUID[] DEFAULT '{}',
  current_station_index INT DEFAULT 1,
  progress_percent INT DEFAULT 0,
  status TEXT DEFAULT 'in_progress' CHECK (status IN ('in_progress', 'submitted')),
  started_at TIMESTAMPTZ DEFAULT NOW(),
  submitted_at TIMESTAMPTZ,
  auto_score NUMERIC(6,2) DEFAULT 0,
  manual_score NUMERIC(6,2) DEFAULT 0,
  total_score NUMERIC(6,2) DEFAULT 0,
  is_final_graded BOOLEAN DEFAULT FALSE,
  teacher_feedback TEXT,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 7. CHI TIẾT CÂU TRẢ LỜI
CREATE TABLE IF NOT EXISTS submission_answers (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  submission_id UUID REFERENCES submissions(id) ON DELETE CASCADE NOT NULL,
  block_id UUID REFERENCES station_blocks(id) ON DELETE CASCADE NOT NULL,
  station_id UUID REFERENCES stations(id) ON DELETE CASCADE NOT NULL,
  student_response JSONB,
  is_correct BOOLEAN,
  score_awarded NUMERIC(6,2) DEFAULT 0,
  teacher_comment TEXT,
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(submission_id, block_id)
);

-- Bật Realtime
ALTER PUBLICATION supabase_realtime ADD TABLE submissions;
ALTER PUBLICATION supabase_realtime ADD TABLE worksheets;
