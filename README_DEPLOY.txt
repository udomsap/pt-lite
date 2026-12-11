=== PT LITE (Cloudflare Pages + D1 SQLite) ===

วิธี Deploy ขึ้น Cloudflare:
1. แตกไฟล์ zip นี้ลงในโฟลเดอร์บนเครื่อง (เช่น C:\pt-lite-cloudflare)
2. เปิด Terminal / cmd เข้าไปในโฟลเดอร์นี้:
   cd C:\pt-lite-cloudflare
3. สร้างฐานข้อมูล D1:
   npx wrangler d1 create pt-lite-db
   (นำค่า database_id ที่ได้ไปใส่แทน REPLACE_WITH_YOUR_D1_DATABASE_ID ในไฟล์ wrangler.toml แล้วกด Save)
4. สร้างตารางฐานข้อมูล:
   npx wrangler d1 execute pt-lite-db --remote --file=schema.sql
5. Deploy ขึ้น Cloudflare Pages:
   npx wrangler pages deploy public --project-name=pt-lite

หลัง Deploy เสร็จ:
- หน้าโค้ช: https://pt-lite.pages.dev
- หน้าลูกค้า (LINE LIFF): https://pt-lite.pages.dev/client
