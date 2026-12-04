'use client';

import { useState, useEffect } from 'react';
import { createClient } from '@/lib/supabase/client';

export default function TeacherProfilePage() {
  const supabase = createClient();
  const [profile, setProfile] = useState<any>(null);

  useEffect(() => {
    async function load() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const { data } = await supabase.from('profiles').select('*').eq('id', user.id).single();
      if (data) setProfile(data);
    }
    load();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    await supabase.from('profiles').update({
      full_name: profile.full_name,
      school_name: profile.school_name,
      department: profile.department,
      subject: profile.subject,
    }).eq('id', profile.id);
    alert('Đã cập nhật hồ sơ giáo viên!');
  };

  if (!profile) return <div className="p-6 text-sm text-slate-500">Đang tải hồ sơ...</div>;

  return (
    <div className="p-6 max-w-2xl mx-auto">
      <form onSubmit={handleSave} className="bg-white p-6 rounded-2xl border shadow-sm space-y-4">
        <h1 className="text-xl font-extrabold text-slate-900">Hồ Sơ Giáo Viên (Mẫu Tự Động Điền Khi Tạo Phiếu)</h1>
        <div>
          <label className="block text-xs font-bold mb-1">Họ và tên</label>
          <input type="text" value={profile.full_name || ''} onChange={(e) => setProfile({ ...profile, full_name: e.target.value })} className="w-full p-2.5 border rounded-xl text-sm" />
        </div>
        <div>
          <label className="block text-xs font-bold mb-1">Trường THPT</label>
          <input type="text" value={profile.school_name || ''} onChange={(e) => setProfile({ ...profile, school_name: e.target.value })} className="w-full p-2.5 border rounded-xl text-sm" />
        </div>
        <div>
          <label className="block text-xs font-bold mb-1">Tổ chuyên môn</label>
          <input type="text" value={profile.department || ''} onChange={(e) => setProfile({ ...profile, department: e.target.value })} className="w-full p-2.5 border rounded-xl text-sm" />
        </div>
        <div>
          <label className="block text-xs font-bold mb-1">Môn học giảng dạy</label>
          <input type="text" value={profile.subject || ''} onChange={(e) => setProfile({ ...profile, subject: e.target.value })} className="w-full p-2.5 border rounded-xl text-sm" />
        </div>
        <button type="submit" className="bg-indigo-600 text-white px-6 py-2.5 rounded-xl font-bold text-xs">Lưu Hồ Sơ</button>
      </form>
    </div>
  );
}
