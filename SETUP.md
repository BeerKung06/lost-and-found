# ตั้งค่าฐานข้อมูลกลาง (Supabase, ฟรี) ให้ทุกคนเห็นโพสต์ร่วมกัน

1. สมัคร https://supabase.com แล้วกด New project (ตั้งชื่ออะไรก็ได้ และจดรหัสผ่านไว้)
2. เมนูซ้าย **SQL Editor** > New query > วางโค้ดด้านล่าง > Run

```sql
create table public.items (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('lost','found')),
  title text not null,
  cat text,
  place text,
  date text,
  "desc" text,
  contact text,
  photo text,
  resolved boolean not null default false,
  "authorId" text,
  "createdAt" bigint not null
);
alter table public.items enable row level security;
create policy "read"   on public.items for select to anon using (true);
create policy "post"   on public.items for insert to anon with check (true);
create policy "update" on public.items for update to anon using (true) with check (true);
create policy "delete" on public.items for delete to anon using (true);
```

3. เมนู **Project Settings > API** คัดลอก **Project URL** และ **anon / publishable key**
4. เปิด `index.html` หาบรรทัด `SUPABASE_URL` และ `SUPABASE_KEY` แล้ววางสองค่านั้นในเครื่องหมายคำพูด
5. อัปโหลด `index.html` ทับไฟล์เดิมใน GitHub repo แล้วรอ 1-2 นาที

ข้อควรรู้: anon key เป็นกุญแจสาธารณะ เห็นในโค้ดหน้าเว็บได้ตามปกติ แต่ด้วยนโยบายข้างบน ใครก็แก้หรือลบโพสต์ผ่าน API ได้
หากต้องการกันการลบ ให้ลบ policy "delete" และ "update" ออก (ปุ่มลบและปุ่ม "เจอแล้ว/ส่งคืนแล้ว" จะใช้ไม่ได้)
