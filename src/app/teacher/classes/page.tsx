'use client';

import { useState, useEffect } from 'react';
import { createClient } from '@/lib/supabase/client';
import * as XLSX from 'xlsx';
import { Plus, Upload, Trash2 } from 'lucide-react';

export default function ClassesManagementPage() {
  const supabase = createClient();
  const [classes, setClasses] = useState<any[]>([]);
  const [selectedClass, setSelectedClass] = useState<any>(null);
  const [students, setStudents] = useState<any[]>([]);
  const [newClassName, setNewClassName] = useState('');
  const [newGrade, setNewGrade] = useState('Khối 12');

  const loadClasses = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    const { data } = await supabase.from('classes').select('*').eq('teacher_id', user.id).order('name');
    if (data) setClasses(data);
  };

  useEffect(() => { loadClasses(); }, []);

  const handleAddClass = async (e: React.FormEvent) => {
    e.preventDefault();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user || !newClassName.trim()) return;
    await supabase.from('classes').insert({ teacher_id: user.id, name: newClassName.trim(), grade: newGrade });
    setNewClassName('');
    loadClasses();
  };

  const selectClass = async (cls: any) => {
    setSelectedClass(cls);
    const { data } = await supabase.from('class_students').select('*').eq('class_id', cls.id).order('full_name');
    setStudents(data || []);
  };

  // Nhập danh sách học sinh từ file Excel (.xlsx)
  const handleImportExcel = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!selectedClass || !e.target.files?.[0]) return;
    const file = e.target.files[0];
    const buffer = await file.arrayBuffer();
    const wb = XLSX.read(buffer);
    const sheet = wb.Sheets[wb.SheetNames[0]];
    const rows: any[] = XLSX.utils.sheet_to_json(sheet);

    const records = rows
      .map((r) => ({
        class_id: selectedClass.id,
        full_name: r['Họ tên'] || r['Ho ten'] || r['Full Name'] || Object.values(r)[0],
        group_name: r['Nhóm'] || r['Nhom'] || 'Nhóm 1',
      }))
      .filter((x) => x.full_name);

    if (records.length > 0) {
      await supabase.from('class_students').insert(records);
      selectClass(selectedClass);
      alert(`Đã nhập thành công ${records.length} học sinh từ file Excel!`);
    }
  };

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <div className="bg-white p-6 rounded-2xl border shadow-sm">
        <h1 className="text-xl font-extrabold text-slate-900 mb-4">Quản Lý Lớp Học & Danh Sách Nhóm</h1>
        <form onSubmit={handleAddClass} className="flex flex-wrap gap-3">
          <input type="text" placeholder="Tên lớp (VD: 12/5)" value={newClassName} onChange={(e) => setNewClassName(e.target.value)} className="p-2.5 border rounded-xl text-sm" required />
          <select value={newGrade} onChange={(e) => setNewGrade(e.target.value)} className="p-2.5 border rounded-xl text-sm">
            <option>Khối 10</option>
            <option>Khối 11</option>
            <option>Khối 12</option>
          </select>
          <button type="submit" className="bg-indigo-600 text-white px-5 py-2.5 rounded-xl text-xs font-bold flex items-center space-x-1">
            <Plus className="w-4 h-4" />
            <span>Thêm Lớp</span>
          </button>
        </form>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white p-4 rounded-2xl border space-y-2">
          <h3 className="font-bold text-sm text-slate-700 px-2">Danh Sách Lớp</h3>
          {classes.map((cls) => (
            <div
              key={cls.id}
              onClick={() => selectClass(cls)}
              className={`p-3.5 rounded-xl border cursor-pointer flex justify-between items-center ${selectedClass?.id === cls.id ? 'bg-indigo-50 border-indigo-300 font-bold' : 'hover:bg-slate-50'}`}
            >
              <span>Lớp {cls.name} ({cls.grade})</span>
            </div>
          ))}
        </div>

        <div className="md:col-span-2 bg-white p-6 rounded-2xl border space-y-4">
          {!selectedClass ? (
            <p className="text-xs text-slate-400 text-center py-10">Chọn một lớp để xem danh sách học sinh và nhập từ Excel.</p>
          ) : (
            <>
              <div className="flex items-center justify-between border-b pb-3">
                <h3 className="font-bold text-base">Lớp {selectedClass.name} ({students.length} học sinh)</h3>
                <label className="cursor-pointer bg-emerald-600 text-white px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center space-x-1.5">
                  <Upload className="w-4 h-4" />
                  <span>Nhập Từ Excel (.xlsx)</span>
                  <input type="file" accept=".xlsx,.xls" onChange={handleImportExcel} className="hidden" />
                </label>
              </div>
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="bg-slate-50 text-xs font-bold uppercase">
                    <th className="p-3">STT</th>
                    <th className="p-3">Họ và tên</th>
                    <th className="p-3">Nhóm</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {students.map((st, idx) => (
                    <tr key={st.id}>
                      <td className="p-3">{idx + 1}</td>
                      <td className="p-3 font-medium">{st.full_name}</td>
                      <td className="p-3 text-indigo-600 font-semibold">{st.group_name}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
