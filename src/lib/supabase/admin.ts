import { createClient } from '@supabase/supabase-js';

// Client quyền Service Role chỉ dùng ở Server API Routes để bảo vệ đáp án và mật mã
export function createAdminClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } }
  );
}
