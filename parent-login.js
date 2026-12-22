import { createClient } from "@supabase/supabase-js";
import { timingSafeEqual } from "node:crypto";

function safeEqual(a, b) {
  const left = Buffer.from(String(a));
  const right = Buffer.from(String(b));
  return left.length === right.length && timingSafeEqual(left, right);
}

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

  const expectedCode = process.env.PARENT_ACCESS_CODE;
  const viewerEmail = process.env.PARENT_VIEWER_EMAIL;
  const viewerPassword = process.env.PARENT_VIEWER_PASSWORD;
  const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const supabaseAnonKey = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY;

  if (!expectedCode || !viewerEmail || !viewerPassword || !supabaseUrl || !supabaseAnonKey) {
    return res.status(503).json({ error: "ระบบรหัสผู้ปกครองยังตั้งค่าไม่ครบ กรุณาติดต่อผู้ดูแล" });
  }

  const code = typeof req.body?.code === "string" ? req.body.code : "";
  if (!code || !safeEqual(code, expectedCode)) {
    return res.status(401).json({ error: "รหัสไม่ถูกต้อง กรุณาตรวจสอบกับโรงเรียน" });
  }

  const client = createClient(supabaseUrl, supabaseAnonKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }
  });
  const { data, error } = await client.auth.signInWithPassword({
    email: viewerEmail,
    password: viewerPassword
  });
  if (error || !data.session) {
    return res.status(503).json({ error: "บัญชีสำหรับผู้ปกครองยังไม่พร้อม กรุณาติดต่อผู้ดูแล" });
  }
  return res.status(200).json({
    access_token: data.session.access_token,
    refresh_token: data.session.refresh_token,
    token_type: data.session.token_type,
    expires_in: data.session.expires_in
  });
}
