# ระบบเช็กชื่อเข้าแถว ม.2

เว็บแอป React + Supabase สำหรับบันทึกการเข้าแถวรายบุคคล โดยข้อมูลอยู่ใน PostgreSQL ของ Supabase ไม่ได้เก็บไว้แค่ในหน้าเว็บ จึงไม่หายเมื่อรีเฟรช

## สิ่งที่มีให้
- เข้าสู่ระบบด้วยอีเมลและรหัสผ่าน
- แยกสิทธิ์ `admin` และ `viewer`
- เฉพาะ `admin` เพิ่ม/แก้ไขรายชื่อนักเรียน และบันทึก/แก้ไขสถานะเข้าแถวได้
- `viewer` ดูข้อมูลได้อย่างเดียว
- เลือกวันที่และห้องเรียน, ค้นหานักเรียน
- สถานะ มา / ขาด / ลา / มาสาย
- RLS บังคับสิทธิ์ที่ฐานข้อมูล ไม่ได้พึ่งการซ่อนปุ่มในหน้าเว็บ

## 1) สร้าง Supabase
1. เข้า https://supabase.com/ แล้วสร้างโปรเจกต์ใหม่
2. ไปที่ **SQL Editor** แล้วเปิดไฟล์ `supabase/schema.sql` คัดลอกไปรัน
3. ไปที่ **Project Settings > API** คัดลอก Project URL และ Publishable key (หรือ anon key แบบ legacy)

## 2) สร้างบัญชีผู้ใช้
1. ใน Supabase ไปที่ **Authentication > Users**
2. สร้างบัญชีผู้ดูแลด้วยอีเมลของโรงเรียน/ผู้รับผิดชอบ และตั้งรหัสผ่านที่ปลอดภัย
3. คัดลอก User UID ของบัญชีนั้น
4. กลับไป SQL Editor แล้วรันคำสั่งนี้ โดยแทน UUID ด้วย UID จริง:

```sql
insert into public.user_roles (user_id, role)
values ('ใส่-USER-UID-ตรงนี้', 'admin')
on conflict (user_id) do update set role = 'admin';
```

5. หากต้องการบัญชีดูข้อมูลอย่างเดียว ให้สร้างผู้ใช้ใน Authentication แล้วเพิ่ม role เป็น `viewer`:

```sql
insert into public.user_roles (user_id, role)
values ('ใส่-USER-UID-ตรงนี้', 'viewer')
on conflict (user_id) do update set role = 'viewer';
```

**คำแนะนำ:** ปิดการสมัครสมาชิกสาธารณะใน Authentication settings และให้เจ้าของ/ผู้ดูแลสร้างบัญชีให้ผู้ใช้เท่านั้น อย่าแชร์บัญชีผู้ดูแลร่วมกัน

## 3) ตั้งค่าโปรเจกต์
ต้องติดตั้ง Node.js ก่อน จากนั้นเปิด Terminal ในโฟลเดอร์นี้:

```bash
npm install
```

คัดลอก `.env.example` เป็น `.env` แล้วใส่ค่าจาก Supabase:

```env
VITE_SUPABASE_URL=https://YOUR-PROJECT.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR_PUBLISHABLE_OR_ANON_KEY
```

จากนั้นเริ่มเว็บ:

```bash
npm run dev
```

เปิด URL ที่ Vite แสดงใน Terminal

## 4) นำขึ้นใช้งานออนไลน์
สามารถนำโฟลเดอร์นี้ขึ้น Vercel หรือ Netlify แล้วตั้ง Environment Variables สองตัวเดียวกับใน `.env` จากนั้น Deploy ได้

## ความปลอดภัยและข้อมูลนักเรียน
- ห้ามใส่ `service_role` key ใน `.env` ฝั่งเว็บเด็ดขาด ใช้เฉพาะ Publishable/anon key
- RLS ใน SQL จำกัดการแก้ไขให้เฉพาะ role `admin`
- เวอร์ชันเริ่มต้นนี้กำหนดให้ผู้ใช้ที่ล็อกอินแล้วอ่านรายชื่อและประวัติได้ ดังนั้นควรสร้างบัญชี viewer ให้เฉพาะผู้ที่โรงเรียนอนุญาต และปิด public sign-up
- ก่อนใช้ข้อมูลนักเรียนจริง ควรได้รับอนุญาตจากโรงเรียน/ผู้รับผิดชอบ และกำหนดระยะเวลาเก็บข้อมูล
- ควรสำรองฐานข้อมูลเป็นประจำ

## ข้อจำกัดของชุดเริ่มต้น
นี่คือโค้ดเว็บพร้อมระบบฐานข้อมูลและนโยบายสิทธิ์ แต่ยังไม่ถูกเชื่อมกับ Supabase ของโรงเรียน เพราะต้องใช้บัญชีและ Project URL/Key ของเจ้าของระบบก่อน ไม่มีข้อมูลตัวอย่างปลอมถูกบันทึกลงฐานข้อมูล
