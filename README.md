# เปิดโต๊ะ

เว็บหน้าเดียวสำหรับสร้างและเล่น D&D กับเพื่อน โดยมี DM คุมเกม

## เอาขึ้น GitHub Pages
1. สร้าง repo ใหม่แบบ Public แล้วอัปโหลด `index.html`
2. ไปที่ Settings > Pages เลือก Deploy from a branch, `main`, `/ (root)` แล้ว Save
3. รอสักครู่ แล้วเปิด `https://<ชื่อผู้ใช้>.github.io/<ชื่อ repo>/`

ไม่ต้องมีเซิร์ฟเวอร์ ไม่ต้องอัปโหลดไฟล์อื่น

## วิธีทำงาน
- เบราว์เซอร์ของ DM เก็บสถานะเกม ผู้เล่นต่อเข้าหาโดยตรงผ่าน WebRTC ใช้เซิร์ฟเวอร์สาธารณะของ PeerJS จับคู่ห้อง
- ผู้เล่นได้รับเฉพาะสิ่งที่ตัวละครเห็น กับดัก ของซ่อน และโน้ต DM ไม่ถูกส่งไป ยกเว้นรูปแผนที่ที่อัปโหลดเอง ซึ่งส่งไปทั้งรูปแล้วบังไว้
- ใช้เซิร์ฟเวอร์จับคู่ของตัวเองได้ด้วย `?signal=https://host/path`

## แก้โค้ด
```
npm install
npm run build          # รวม src/ เป็น index.html
npm test               # ทดสอบกฎ
npm run test:browser   # เล่นจริงในเบราว์เซอร์ (ต้องมี Chrome และ pip install playwright)
```
`src/engine.js` กฎและสถานะ, `src/draw.js` ภาพ, `src/net.js` การเชื่อมต่อ, `src/ui.js` หน้าจอ, `src/sample.js` แคมเปญตัวอย่าง

## ที่มา
กฎและตัวเลขบางส่วน: This work includes material from the System Reference Document 5.2.1 ("SRD 5.2.1") by Wizards of the Coast LLC, available at https://www.dndbeyond.com/srd. The SRD 5.2.1 is licensed under the Creative Commons Attribution 4.0 International License, available at https://creativecommons.org/licenses/by/4.0/legalcode.

ไลบรารีและฟอนต์: PeerJS (MIT), Mali และ IBM Plex Sans Thai (SIL OFL 1.1)
