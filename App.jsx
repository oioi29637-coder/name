import React, { useEffect, useMemo, useState } from "react";
import { supabase, isConfigured } from "./supabase";
import {
  CalendarDays, Users, Search, LogOut, ShieldCheck, Plus, RefreshCw,
  ClipboardCheck, UserRound, LayoutDashboard, LockKeyhole, Pencil, Trash2,
  ChevronDown, AlertCircle, CheckCircle2
} from "lucide-react";

const STATUSES = ["มา", "ขาด", "ลา", "มาสาย"];
const today = () => new Date().toLocaleDateString("en-CA");
const statusClass = (s) => ({ "มา":"present", "ขาด":"absent", "ลา":"leave", "มาสาย":"late" }[s] || "");

export default function App() {
  const [session, setSession] = useState(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [parentCode, setParentCode] = useState("");
  const [loginMode, setLoginMode] = useState("parent");
  const [authLoading, setAuthLoading] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [tab, setTab] = useState("attendance");
  const [students, setStudents] = useState([]);
  const [records, setRecords] = useState([]);
  const [date, setDate] = useState(today());
  const [room, setRoom] = useState("ทั้งหมด");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState("");
  const [studentModal, setStudentModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [studentForm, setStudentForm] = useState({ student_code:"", full_name:"", room:"ม.2/1" });

  useEffect(() => {
    if (!isConfigured) return;
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: listener } = supabase.auth.onAuthStateChange((_event, next) => setSession(next));
    return () => listener.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (session) checkRole();
    else { setIsAdmin(false); setStudents([]); setRecords([]); }
  }, [session]);

  useEffect(() => {
    if (session) loadData();
  }, [session, date]);

  async function checkRole() {
    const { data, error } = await supabase.rpc("is_admin");
    setIsAdmin(!error && data === true);
  }

  async function loadData() {
    setLoading(true);
    setNotice("");
    const [s, a] = await Promise.all([
      supabase.from("students").select("*").eq("active", true).order("room").order("student_code"),
      supabase.from("attendance").select("*").eq("attendance_date", date)
    ]);
    if (s.error || a.error) setNotice(s.error?.message || a.error?.message || "โหลดข้อมูลไม่สำเร็จ");
    else { setStudents(s.data || []); setRecords(a.data || []); }
    setLoading(false);
  }

  async function signIn(e) {
    e.preventDefault(); setAuthLoading(true); setNotice("");
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) setNotice("เข้าสู่ระบบไม่สำเร็จ: " + error.message);
    setAuthLoading(false);
  }

  async function parentSignIn(e) {
    e.preventDefault(); setAuthLoading(true); setNotice("");
    try {
      const response = await fetch("/api/parent-login", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: parentCode })
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok || !result.access_token || !result.refresh_token) {
        setNotice(result.error || "รหัสไม่ถูกต้อง หรือระบบยังตั้งค่าไม่ครบ");
      } else {
        const { error } = await supabase.auth.setSession({
          access_token: result.access_token, refresh_token: result.refresh_token
        });
        if (error) setNotice("เข้าสู่ระบบไม่สำเร็จ กรุณาลองใหม่");
      }
    } catch {
      setNotice("เชื่อมต่อระบบไม่สำเร็จ กรุณาลองใหม่ภายหลัง");
    }
    setAuthLoading(false);
  }

  async function signOut() { await supabase.auth.signOut(); }

  async function setAttendance(studentId, status) {
    if (!isAdmin) return;
    const existing = records.find(r => r.student_id === studentId);
    const payload = { student_id: studentId, attendance_date: date, status, updated_by: session.user.id };
    const result = existing
      ? await supabase.from("attendance").update(payload).eq("id", existing.id)
      : await supabase.from("attendance").insert(payload);
    if (result.error) setNotice("บันทึกไม่สำเร็จ: " + result.error.message);
    else {
      setRecords(old => {
        const rest = old.filter(r => r.student_id !== studentId);
        return [...rest, { ...(existing || {}), ...payload, id: existing?.id || crypto.randomUUID() }];
      });
      setNotice("บันทึกสถานะเรียบร้อย");
    }
  }

  async function saveStudent(e) {
    e.preventDefault();
    if (!isAdmin) return;
    const payload = { ...studentForm, grade: "ม.2" };
    const result = editing
      ? await supabase.from("students").update(payload).eq("id", editing.id)
      : await supabase.from("students").insert(payload);
    if (result.error) setNotice("บันทึกนักเรียนไม่สำเร็จ: " + result.error.message);
    else { setStudentModal(false); setEditing(null); setStudentForm({student_code:"",full_name:"",room:"ม.2/1"}); await loadData(); setNotice("บันทึกข้อมูลนักเรียนแล้ว"); }
  }

  async function deleteStudent(student) {
    if (!isAdmin || !confirm(`ยืนยันปิดใช้งาน ${student.full_name} ใช่ไหม?`)) return;
    const { error } = await supabase.from("students").update({ active:false }).eq("id", student.id);
    if (error) setNotice(error.message); else { await loadData(); setNotice("ปิดใช้งานรายชื่อนักเรียนแล้ว"); }
  }

  const rooms = useMemo(() => ["ทั้งหมด", ...new Set(students.map(s => s.room).filter(Boolean))], [students]);
  const filtered = students.filter(s =>
    (room === "ทั้งหมด" || s.room === room) &&
    `${s.student_code} ${s.full_name} ${s.room}`.toLowerCase().includes(search.toLowerCase())
  );
  const recordFor = (id) => records.find(r => r.student_id === id);
  const counts = STATUSES.reduce((o, s) => ({...o, [s]: records.filter(r => r.status === s).length}), {});

  if (!isConfigured) return <Setup />;
  if (!session) return <Login mode={loginMode} setMode={setLoginMode} email={email} setEmail={setEmail} password={password} setPassword={setPassword} parentCode={parentCode} setParentCode={setParentCode} onSubmit={signIn} onParentSubmit={parentSignIn} loading={authLoading} notice={notice} />;

  return <div className="app-shell">
    <aside className="sidebar">
      <div className="brand"><div className="brand-icon"><ClipboardCheck size={23}/></div><div><b>เช็กชื่อเข้าแถว</b><small>ระบบนักเรียนระดับ ม.2</small></div></div>
      <div className="side-label">เมนูหลัก</div>
      <button className={`nav-item ${tab==="attendance"?"active":""}`} onClick={()=>setTab("attendance")}><LayoutDashboard size={18}/> เช็กชื่อประจำวัน</button>
      <button className={`nav-item ${tab==="students"?"active":""}`} onClick={()=>setTab("students")}><Users size={18}/> รายชื่อนักเรียน</button>
      <div className="side-bottom">
        <div className="user-chip"><div className="avatar"><UserRound size={17}/></div><div className="user-info"><b>{session.user.email}</b><small>{isAdmin ? "ผู้ดูแลระบบ" : "ผู้ใช้งาน / ดูข้อมูล"}</small></div></div>
        <button className="logout" onClick={signOut}><LogOut size={17}/> ออกจากระบบ</button>
      </div>
    </aside>

    <main className="main">
      <header className="topbar"><div><div className="eyebrow">SCHOOL ATTENDANCE</div><h1>{tab==="attendance"?"เช็กชื่อเข้าแถวประจำวัน":"จัดการรายชื่อนักเรียน"}</h1></div><div className="top-actions"><span className={`role-pill ${isAdmin?"admin":""}`}><ShieldCheck size={15}/>{isAdmin?"ผู้ดูแลระบบ":"บัญชีดูข้อมูล"}</span><button className="icon-btn" onClick={loadData} title="รีเฟรชข้อมูล"><RefreshCw size={18}/></button></div></header>
      {notice && <div className="notice"><AlertCircle size={17}/>{notice}<button onClick={()=>setNotice("")}>×</button></div>}
      {tab==="attendance" ? <>
        <section className="welcome"><div><span className="welcome-tag">ระดับชั้นมัธยมศึกษาปีที่ 2</span><h2>บันทึกการเข้าแถว</h2><p>เลือกวันที่และห้องเรียน เพื่อตรวจสอบสถานะการเข้าแถวของนักเรียน</p></div><div className="welcome-art"><CalendarDays size={54}/></div></section>
        <div className="toolbar"><label className="date-control"><CalendarDays size={17}/><input type="date" value={date} onChange={e=>setDate(e.target.value)}/></label><label className="select-control"><Users size={17}/><select value={room} onChange={e=>setRoom(e.target.value)}>{rooms.map(r=><option key={r}>{r}</option>)}</select><ChevronDown size={15}/></label><label className="search-control"><Search size={17}/><input placeholder="ค้นหาชื่อหรือเลขประจำตัว..." value={search} onChange={e=>setSearch(e.target.value)}/></label></div>
        <section className="stats">
          <Stat label="นักเรียนทั้งหมด" value={filtered.length} icon={<Users/>} tone="blue"/>
          <Stat label="มา" value={counts["มา"]||0} icon={<CheckCircle2/>} tone="green"/>
          <Stat label="ขาด" value={counts["ขาด"]||0} icon={<AlertCircle/>} tone="red"/>
          <Stat label="ลา / มาสาย" value={(counts["ลา"]||0)+(counts["มาสาย"]||0)} icon={<CalendarDays/>} tone="amber"/>
        </section>
        <section className="panel"><div className="panel-head"><div><h3>รายชื่อนักเรียน</h3><p>{new Date(date+"T00:00:00").toLocaleDateString("th-TH",{dateStyle:"long"})}</p></div><span className="count-label">{filtered.length} คน</span></div>
          <div className="table-wrap"><table><thead><tr><th>เลขประจำตัว</th><th>ชื่อ-นามสกุล</th><th>ห้อง</th><th>สถานะเข้าแถว</th></tr></thead><tbody>
            {filtered.map((s,i)=>{const rec=recordFor(s.id);return <tr key={s.id}><td className="code">{s.student_code}</td><td><div className="student-name"><span className="student-avatar">{s.full_name?.slice(0,1)}</span><b>{s.full_name}</b></div></td><td>{s.room}</td><td>{isAdmin?<div className="status-buttons">{STATUSES.map(st=><button key={st} className={`status-btn ${statusClass(st)} ${rec?.status===st?"chosen":""}`} onClick={()=>setAttendance(s.id,st)}>{st}</button>)}</div>:<span className={`status-tag ${statusClass(rec?.status)}`}>{rec?.status||"ยังไม่บันทึก"}</span>}</td></tr>})}
            {!filtered.length&&<tr><td colSpan="4" className="empty">{loading?"กำลังโหลดข้อมูล...":"ยังไม่มีรายชื่อนักเรียนในรายการนี้"}</td></tr>}
          </tbody></table></div>
          <div className="panel-foot">{isAdmin?"เลือกสถานะเพื่อบันทึกได้ทันที ข้อมูลจะถูกเก็บในฐานข้อมูล":"บัญชีนี้ดูข้อมูลได้เท่านั้น หากต้องการแก้ไขให้ติดต่อผู้ดูแลระบบ"}</div>
        </section>
      </> : <section className="panel students-panel"><div className="panel-head"><div><h3>จัดการรายชื่อนักเรียน ม.2</h3><p>เพิ่มและแก้ไขรายชื่อนักเรียนในระบบ</p></div>{isAdmin&&<button className="primary-btn" onClick={()=>{setEditing(null);setStudentForm({student_code:"",full_name:"",room:"ม.2/1"});setStudentModal(true)}}><Plus size={17}/> เพิ่มนักเรียน</button>}</div>
        <div className="toolbar compact"><label className="search-control"><Search size={17}/><input placeholder="ค้นหาชื่อหรือเลขประจำตัว..." value={search} onChange={e=>setSearch(e.target.value)}/></label></div>
        <div className="table-wrap"><table><thead><tr><th>เลขประจำตัว</th><th>ชื่อ-นามสกุล</th><th>ระดับชั้น</th><th>ห้อง</th>{isAdmin&&<th>จัดการ</th>}</tr></thead><tbody>{filtered.map(s=><tr key={s.id}><td className="code">{s.student_code}</td><td><b>{s.full_name}</b></td><td>ม.2</td><td>{s.room}</td>{isAdmin&&<td><div className="row-actions"><button onClick={()=>{setEditing(s);setStudentForm({student_code:s.student_code,full_name:s.full_name,room:s.room});setStudentModal(true)}}><Pencil size={16}/></button><button className="danger" onClick={()=>deleteStudent(s)}><Trash2 size={16}/></button></div></td>}</tr>)}{!filtered.length&&<tr><td colSpan={isAdmin?5:4} className="empty">ยังไม่มีรายชื่อนักเรียน</td></tr>}</tbody></table></div>
      </section>}
      <footer>ระบบเช็กชื่อเข้าแถว • ระดับชั้น ม.2 <span>ข้อมูลจัดเก็บบนฐานข้อมูลออนไลน์</span></footer>
    </main>
    {studentModal&&<div className="modal-backdrop" onClick={()=>setStudentModal(false)}><form className="modal" onSubmit={saveStudent} onClick={e=>e.stopPropagation()}><div className="modal-head"><div><h3>{editing?"แก้ไขข้อมูลนักเรียน":"เพิ่มนักเรียน"}</h3><p>กรอกข้อมูลนักเรียนระดับชั้น ม.2</p></div><button type="button" onClick={()=>setStudentModal(false)}>×</button></div><label>เลขประจำตัวนักเรียน<input required value={studentForm.student_code} onChange={e=>setStudentForm({...studentForm,student_code:e.target.value})}/></label><label>ชื่อ-นามสกุล<input required value={studentForm.full_name} onChange={e=>setStudentForm({...studentForm,full_name:e.target.value})}/></label><label>ห้องเรียน<select value={studentForm.room} onChange={e=>setStudentForm({...studentForm,room:e.target.value})}>{["ม.2/1","ม.2/2","ม.2/3","ม.2/4","ม.2/5","ม.2/6","ม.2/7","ม.2/8","ม.2/9","ม.2/10"].map(x=><option key={x}>{x}</option>)}</select></label><button className="primary-btn full" type="submit">บันทึกข้อมูล</button></form></div>}
  </div>;
}

function Stat({label,value,icon,tone}){return <div className="stat-card"><div className={`stat-icon ${tone}`}>{icon}</div><div><small>{label}</small><strong>{value}</strong></div></div>}

function Login({mode,setMode,email,setEmail,password,setPassword,parentCode,setParentCode,onSubmit,onParentSubmit,loading,notice}) {
  return <div className="login-page"><div className="login-card"><div className="login-logo"><ClipboardCheck size={30}/></div><div className="eyebrow">SCHOOL ATTENDANCE SYSTEM</div><h1>ระบบเช็กชื่อเข้าแถว</h1><p>เลือกรูปแบบการเข้าสู่ระบบ</p>
    <div className="login-switch"><button type="button" className={mode==="parent"?"selected":""} onClick={()=>setMode("parent")}>ผู้ปกครอง</button><button type="button" className={mode==="admin"?"selected":""} onClick={()=>setMode("admin")}>ผู้ดูแลระบบ</button></div>
    {notice&&<div className="notice"><AlertCircle size={16}/>{notice}</div>}
    {mode==="parent" ? <form onSubmit={onParentSubmit}><label>รหัสเข้าดูข้อมูล<input type="password" required value={parentCode} onChange={e=>setParentCode(e.target.value)} placeholder="กรอกรหัสจากโรงเรียน" autoComplete="current-password"/></label><button className="primary-btn full" disabled={loading}>{loading?"กำลังตรวจสอบ...":"เข้าสู่ระบบสำหรับผู้ปกครอง"}</button><div className="login-note"><LockKeyhole size={15}/> ดูข้อมูลได้อย่างเดียว • ขอรหัสจากโรงเรียน</div></form> : <form onSubmit={onSubmit}><label>อีเมล<input type="email" required value={email} onChange={e=>setEmail(e.target.value)} placeholder="name@school.ac.th"/></label><label>รหัสผ่าน<input type="password" required value={password} onChange={e=>setPassword(e.target.value)} placeholder="กรอกรหัสผ่าน"/></label><button className="primary-btn full" disabled={loading}>{loading?"กำลังเข้าสู่ระบบ...":"เข้าสู่ระบบผู้ดูแล"}</button><div className="login-note"><LockKeyhole size={15}/> บัญชีผู้ดูแลสำหรับผู้ได้รับอนุญาตเท่านั้น</div></form>}
  </div><div className="login-foot">ระบบบันทึกข้อมูลออนไลน์ • ข้อมูลไม่หายเมื่อรีเฟรช</div></div>
}

function Setup(){return <div className="setup-page"><div className="setup-card"><div className="login-logo"><ClipboardCheck size={30}/></div><h1>ตั้งค่าฐานข้อมูลก่อนใช้งาน</h1><p>โปรเจกต์นี้เตรียมระบบ Supabase ไว้แล้ว กรุณาสร้างโปรเจกต์ Supabase และตั้งค่าตามคู่มือ README.md จากนั้นใส่ URL และ Publishable/anon key ในไฟล์ <code>.env</code></p><ol><li>สร้างโปรเจกต์ Supabase</li><li>รันคำสั่ง SQL ในไฟล์ <code>supabase/schema.sql</code></li><li>สร้างบัญชีผู้ดูแลและกำหนดสิทธิ์ตามคู่มือ</li><li>คัดลอก <code>.env.example</code> เป็น <code>.env</code> แล้วใส่ค่าจริง</li></ol><div className="setup-warning"><ShieldCheck size={18}/> ห้ามนำ Service Role Key มาใส่ในเว็บไซต์หรือส่งให้ผู้อื่น</div></div></div>}
