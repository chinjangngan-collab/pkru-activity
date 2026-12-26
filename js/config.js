/**
 * การตั้งค่าหลักของ ระบบกิจกรรม กยศ. และทุนการศึกษา
 * งานบริการและสวัสดิการนักศึกษา มหาวิทยาลัยราชภัฏภูเก็ต
 */
window.APP_CONFIG = {
  APP_NAME: 'ระบบกิจกรรม กยศ. และทุนการศึกษา',
  ORG_NAME: 'งานบริการและสวัสดิการนักศึกษา',
  UNIVERSITY_NAME: 'มหาวิทยาลัยราชภัฏภูเก็ต',
  MOTTO: 'ดูแล | ใส่ใจ | ห่วงใยนักศึกษา',
  LOGO_PATH: 'assets/logo.jpg',

  // การตั้งค่าฐานข้อมูล Supabase (คัดลอก Project URL และ Publishable/anon key มาจาก Supabase -> Project Settings -> API)
  // หากเว้นว่างไว้ ระบบจะใช้โหมดเซิร์ฟเวอร์ (server.ps1) หรือ localStorage อัตโนมัติ
  SUPABASE_URL: 'https://jstnfllfwykbjowcwpam.supabase.co',
  SUPABASE_ANON_KEY: 'sb_publishable_Zuuu9TRF3mTo4Ipt17m-4w_Jc7W6Qmf',
  SUPABASE_OVERRIDE_KEY: 'pkru_supabase_config_v1',
  OTP_EDGE_FUNCTION_NAME: 'send-reset-otp',

  // โดเมนอีเมลมหาวิทยาลัยที่อนุญาตให้ลงทะเบียน
  // ค่าเริ่มต้นบังคับใช้อีเมลของมหาวิทยาลัยราชภัฏภูเก็ต (@pkru.ac.th) เท่านั้น
  ALLOWED_EMAIL_DOMAINS: ['pkru.ac.th'],

  // คณะและวิทยาลัยในมหาวิทยาลัยราชภัฏภูเก็ต
  FACULTIES: [
    'คณะวิทยาศาสตร์และเทคโนโลยี',
    'คณะครุศาสตร์',
    'คณะวิทยาการจัดการ',
    'คณะมนุษยศาสตร์และสังคมศาสตร์',
    'คณะเทคโนโลยีการเกษตร',
    'วิทยาลัยการท่องเที่ยวและการบริการ',
    'บัณฑิตวิทยาลัย'
  ],

  // หมวดหมู่กิจกรรม
  ACTIVITY_CATEGORIES: [
    'กิจกรรมมหาวิทยาลัย',
    'จิตอาสาและบำเพ็ญประโยชน์',
    'วิชาการและพัฒนาทักษะ',
    'กีฬาและนันทนาการ',
    'ศิลปวัฒนธรรมและสิ่งแวดล้อม'
  ],

  // สีแยกตามประเภทกิจกรรมสำหรับปฏิทินกิจกรรม
  CATEGORY_COLORS: {
    'กิจกรรมมหาวิทยาลัย': { bg: '#dbeafe', text: '#1e40af', border: '#93c5fd', dot: '#2563eb' },
    'จิตอาสาและบำเพ็ญประโยชน์': { bg: '#d1fae5', text: '#065f46', border: '#6ee7b7', dot: '#059669' },
    'วิชาการและพัฒนาทักษะ': { bg: '#ede9fe', text: '#5b21b6', border: '#c4b5fd', dot: '#7c3aed' },
    'กีฬาและนันทนาการ': { bg: '#fef3c7', text: '#92400e', border: '#fcd34d', dot: '#d97706' },
    'ศิลปวัฒนธรรมและสิ่งแวดล้อม': { bg: '#cffafe', text: '#155e75', border: '#67e8f9', dot: '#0891b2' }
  },

  // คีย์สำหรับจัดเก็บในเบราว์เซอร์ (Fallback กรณีเปิดไฟล์ HTML โดยตรง)
  STORAGE_KEY: 'pkru_activity_hours_db_v2',
  STUDENT_SESSION_KEY: 'pkru_student_session_v1',
  ADMIN_SESSION_KEY: 'pkru_admin_session_v1'
};
