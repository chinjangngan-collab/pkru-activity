/**
 * ศูนย์กลางจัดการข้อมูล ตรรกะการตรวจสอบ และการเชื่อมต่อ Storage/API
 * รองรับทั้งโหมดเชื่อมต่อ Local Server (data/db.json) และโหมดทำงานในเบราว์เซอร์ (localStorage)
 */
(function (global) {
  'use strict';

  const CFG = global.APP_CONFIG;

  /**
   * ป้องกัน XSS เมื่อนำข้อความมาแสดงผลใน HTML
   */
  function escapeHtml(value) {
    if (value === null || value === undefined) return '';
    return String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  /**
   * ฟังก์ชันคำนวณ SHA-256 แบบ Pure JS เพื่อให้ทำงานได้ทั้งบน http:// และ file://
   */
  function sha256(ascii) {
    function rightRotate(value, amount) {
      return (value >>> amount) | (value << (32 - amount));
    }
    const mathPow = Math.pow;
    const maxWord = mathPow(2, 32);
    let result = '';

    let hash = sha256.h = sha256.h || [];
    const k = sha256.k = sha256.k || [];
    let primeCounter = k.length;
    const isComposite = {};

    for (let candidate = 2; primeCounter < 64; candidate++) {
      if (!isComposite[candidate]) {
        for (let i = 0; i < 313; i += candidate) {
          isComposite[i] = candidate;
        }
        hash[primeCounter] = (mathPow(candidate, 0.5) * maxWord) | 0;
        k[primeCounter++] = (mathPow(candidate, 1 / 3) * maxWord) | 0;
      }
    }

    const utf8 = unescape(encodeURIComponent(String(ascii || '')));
    const len = utf8.length;
    const bitLen = len * 8;
    const totalWords = (((bitLen + 64) >> 9) + 1) << 4;
    const words = [];
    for (let i = 0; i < totalWords; i++) {
      words[i] = 0;
    }
    for (let i = 0; i < len; i++) {
      words[i >> 2] |= (utf8.charCodeAt(i) & 0xff) << ((3 - (i % 4)) * 8);
    }
    words[bitLen >> 5] |= 0x80 << (24 - (bitLen % 32));
    words[totalWords - 1] = bitLen;

    const h = hash.slice(0, 8);
    for (let j = 0; j < words.length; j += 16) {
      const w = words.slice(j, j + 16);
      const oldHash = h.slice(0);
      for (let i = 0; i < 64; i++) {
        const w15 = w[i - 15], w2 = w[i - 2];
        const a = h[0], e = h[4];
        const temp1 =
          h[7] +
          (rightRotate(e, 6) ^ rightRotate(e, 11) ^ rightRotate(e, 25)) +
          ((e & h[5]) ^ ((~e) & h[6])) +
          k[i] +
          (w[i] =
            i < 16
              ? w[i]
              : (w[i - 16] +
                  (rightRotate(w15, 7) ^ rightRotate(w15, 18) ^ (w15 >>> 3)) +
                  w[i - 7] +
                  (rightRotate(w2, 17) ^ rightRotate(w2, 19) ^ (w2 >>> 10))) |
                0);
        const temp2 =
          (rightRotate(a, 2) ^ rightRotate(a, 13) ^ rightRotate(a, 22)) +
          ((a & h[1]) ^ (a & h[2]) ^ (h[1] & h[2]));
        h[7] = h[6];
        h[6] = h[5];
        h[5] = h[4];
        h[4] = (h[3] + temp1) | 0;
        h[3] = h[2];
        h[2] = h[1];
        h[1] = h[0];
        h[0] = (temp1 + temp2) | 0;
      }
      for (let i = 0; i < 8; i++) {
        h[i] = (h[i] + oldHash[i]) | 0;
      }
    }
    for (let i = 0; i < 8; i++) {
      for (let j = 3; j >= 0; j--) {
        const b = (h[i] >> (j * 8)) & 255;
        result += (b < 16 ? '0' : '') + b.toString(16);
      }
    }
    return result;
  }

  /**
   * ตรวจสอบรูปแบบอีเมลมหาวิทยาลัย (บังคับ @pkru.ac.th หรือโดเมนย่อยของมหาวิทยาลัย)
   */
  function isUniversityEmail(email, allowedDomains) {
    const clean = String(email || '').trim().toLowerCase();
    const match = clean.match(/^[a-z0-9._%+-]+@([a-z0-9-]+(?:\.[a-z0-9-]+)+)$/);
    if (!match) return false;
    const domain = match[1];
    const domains = (allowedDomains && allowedDomains.length ? allowedDomains : CFG.ALLOWED_EMAIL_DOMAINS)
      .map((d) => String(d).trim().toLowerCase())
      .filter(Boolean);
    return domains.some((d) => domain === d || domain.endsWith('.' + d));
  }

  function normalizePhoneNumber(phone) {
    let clean = String(phone || '').replace(/[\s\-().]+/g, '').trim();
    if (/^\+66\d{8,9}$/.test(clean)) {
      clean = '0' + clean.slice(3);
    }
    return clean;
  }

  function isValidPhoneNumber(phone) {
    return /^0\d{8,9}$/.test(normalizePhoneNumber(phone));
  }

  /**
   * ตรวจสอบรูปโปรไฟล์ว่ามีการอัปโหลดจริงและเป็น Data URL รูปภาพที่ถูกต้อง
   */
  function isValidProfileImage(dataUrl) {
    if (typeof dataUrl !== 'string') return false;
    return /^data:image\/(jpeg|jpg|png|webp|gif|svg\+xml);base64,/i.test(dataUrl) ||
      /^data:image\/svg\+xml;charset=utf-8,/i.test(dataUrl) ||
      /^https:\/\/[a-z0-9.-]+\/storage\/v1\/object\/public\/avatars\/[^\s"'<>]+$/i.test(dataUrl);
  }

  function shrinkProfileDataUrl(dataUrl, options) {
    const forceSquare = Boolean(options && options.forceSquare);
    return new Promise((resolve) => {
      if (typeof dataUrl !== 'string' || !/^data:image\//i.test(dataUrl) || (!forceSquare && dataUrl.length <= 18000)) {
        resolve(dataUrl);
        return;
      }
      if (typeof Image !== 'function' || typeof document === 'undefined') {
        resolve(dataUrl);
        return;
      }
      const img = new Image();
      img.onload = () => {
        try {
          const maxDataUrlLen = 18000;
          const probeWebp = renderSquareAvatar(img, 64, 'image/webp', 0.7);
          const mime = probeWebp.startsWith('data:image/webp') ? 'image/webp' : 'image/jpeg';
          const steps = [
            { size: 160, q: 0.72 },
            { size: 160, q: 0.56 },
            { size: 140, q: 0.48 },
            { size: 120, q: 0.42 }
          ];
          let best = '';
          for (let i = 0; i < steps.length; i += 1) {
            const candidate = renderSquareAvatar(img, steps[i].size, mime, steps[i].q);
            if (!best || candidate.length < best.length) {
              best = candidate;
            }
            if (candidate.length <= maxDataUrlLen) {
              best = candidate;
              break;
            }
          }
          resolve(best && (forceSquare || best.length < dataUrl.length) ? best : dataUrl);
        } catch (_err) {
          resolve(dataUrl);
        }
      };
      img.onerror = () => resolve(dataUrl);
      img.src = dataUrl;
    });
  }

  function renderSquareAvatar(img, size, mime, quality) {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, size, size);
    ctx.imageSmoothingEnabled = true;
    if ('imageSmoothingQuality' in ctx) {
      ctx.imageSmoothingQuality = 'high';
    }
    const minSide = Math.min(img.width, img.height);
    const sx = (img.width - minSide) / 2;
    const sy = (img.height - minSide) / 2;
    ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
    return canvas.toDataURL(mime, quality);
  }

  /**
   * แปลงและบีบอัดไฟล์รูปภาพที่อัปโหลดให้เป็นสี่เหลี่ยมจัตุรัสขนาดเล็กพิเศษ (ไม่เกิน ~13.5 KB)
   */
  function processProfileImage(file) {
    return new Promise((resolve, reject) => {
      if (!file) {
        reject(new Error('กรุณาเลือกรูปโปรไฟล์'));
        return;
      }
      const allowedTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
      if (!allowedTypes.includes(file.type)) {
        reject(new Error('รองรับเฉพาะไฟล์รูปภาพ JPG, PNG, WebP หรือ GIF เท่านั้น'));
        return;
      }
      if (file.size > 10 * 1024 * 1024) {
        reject(new Error('ขนาดไฟล์รูปภาพต้องไม่เกิน 10 MB'));
        return;
      }

      const reader = new FileReader();
      reader.onerror = () => reject(new Error('ไม่สามารถอ่านไฟล์รูปภาพได้'));
      reader.onload = async () => {
        const rawUrl = String(reader.result || '');
        try {
          const optimized = await shrinkProfileDataUrl(rawUrl, { forceSquare: true });
          if (optimized && isValidProfileImage(optimized) && /^data:image\/(webp|jpeg|jpg)/i.test(optimized)) {
            resolve(optimized);
            return;
          }
        } catch (_err) {
          // fallback below
        }
        const img = new Image();
        img.onerror = () => reject(new Error('ไฟล์ที่เลือกไม่ใช่รูปภาพที่สมบูรณ์'));
        img.onload = () => resolve(renderSquareAvatar(img, 160, 'image/jpeg', 0.65));
        img.src = rawUrl;
      };
      reader.readAsDataURL(file);
    });
  }

  function roundHours(num) {
    const parsed = Number(num);
    if (!Number.isFinite(parsed)) return 0;
    return Math.round(parsed * 100) / 100;
  }

  function getRecordStatusMeta(status) {
    if (status === 'registered') {
      return {
        label: '2. อนุมัติสมัครแล้ว (รอเช็คชื่อจบงาน)',
        shortLabel: 'รอเช็คชื่อจบงาน',
        badgeClass: 'badge-blue'
      };
    }
    if (status === 'approved') {
      return {
        label: '✓ เช็คชื่อจบงานแล้ว',
        shortLabel: 'เช็คชื่อจบงานแล้ว',
        badgeClass: 'badge-success'
      };
    }
    if (status === 'rejected') {
      return {
        label: 'ไม่อนุมัติ / ไม่ผ่าน',
        shortLabel: 'ไม่อนุมัติ',
        badgeClass: 'badge-danger'
      };
    }
    return {
      label: '1. รออนุมัติสมัคร',
      shortLabel: 'รออนุมัติสมัคร',
      badgeClass: 'badge-warning'
    };
  }

  function formatDateTimeThai(isoStr) {
    if (!isoStr) return '-';
    const d = new Date(isoStr);
    if (Number.isNaN(d.getTime())) return escapeHtml(isoStr);
    const months = [
      'ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.',
      'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'
    ];
    const beYear = d.getFullYear() < 2400 ? d.getFullYear() + 543 : d.getFullYear();
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    return `${d.getDate()} ${months[d.getMonth()]} ${beYear} เวลา ${hh}:${mm} น.`;
  }

  function formatDurationMinutesThai(totalMinutes) {
    const mins = parseInt(totalMinutes, 10) || 0;
    if (mins <= 0) return 'ถาวร';
    const d = Math.floor(mins / 1440);
    const rem = mins % 1440;
    const h = Math.floor(rem / 60);
    const m = rem % 60;
    const parts = [];
    if (d > 0) parts.push(`${d} วัน`);
    if (h > 0) parts.push(`${h} ชั่วโมง`);
    if (m > 0) parts.push(`${m} นาที`);
    return parts.join(' ');
  }

  function formatBanDurationText(student) {
    if (!student || !student.isBanned) return 'ปกติ';
    const mins = parseInt(student.banMinutes, 10) || ((parseInt(student.banDays, 10) || 0) * 1440);
    if (student.banUntil) {
      const untilText = formatDateTimeThai(student.banUntil);
      return mins > 0 ? `แบน ${formatDurationMinutesThai(mins)} (ถึง ${untilText})` : `ถึง ${untilText}`;
    }
    return 'แบนถาวร';
  }

  function getStudentBanMessage(student) {
    const reason = student && student.banReason ? String(student.banReason).trim() : '';
    const mins = student ? (parseInt(student.banMinutes, 10) || ((parseInt(student.banDays, 10) || 0) * 1440)) : 0;
    const durationText = student && student.banUntil
      ? (mins > 0
          ? `แบน ${formatDurationMinutesThai(mins)} (ปลดแบนอัตโนมัติ ${formatDateTimeThai(student.banUntil)})`
          : `ปลดแบนอัตโนมัติ ${formatDateTimeThai(student.banUntil)}`)
      : 'แบนถาวร';
    if (reason) {
      return `ไม่สามารถสมัครกิจกรรมได้: บัญชีของท่านถูกแบน (${durationText}) เหตุผล: ${reason} — กรุณาติดต่องานบริการและสวัสดิการนักศึกษา`;
    }
    return `ไม่สามารถสมัครกิจกรรมได้: บัญชีของท่านถูกแบน (${durationText}) — กรุณาติดต่องานบริการและสวัสดิการนักศึกษา`;
  }

  function formatHours(num) {
    const val = roundHours(num);
    return Number.isInteger(val) ? String(val) : val.toFixed(1).replace(/\.0$/, '');
  }

  function formatSemesterLabel(term, academicYear, fallbackLabel) {
    const cleanTerm = String(term || '').trim();
    const cleanYear = String(academicYear || '').trim();
    const cleanFallback = String(fallbackLabel || '').trim();

    let termText = '';
    if (cleanTerm === '1') termText = 'เทอม 1';
    else if (cleanTerm === '2') termText = 'เทอม 2';
    else if (cleanTerm) termText = cleanTerm;

    if (termText && cleanYear) return `${termText} ปีการศึกษา ${cleanYear}`;
    if (termText) return termText;
    if (cleanYear) return `ปีการศึกษา ${cleanYear}`;
    return cleanFallback;
  }

  function inferSemesterFromDate(dateText) {
    const clean = String(dateText || '').trim();
    let y = 0;
    let m = 0;
    const match = clean.match(/^(\d{4})-(\d{2})/);
    if (match) {
      y = parseInt(match[1], 10);
      m = parseInt(match[2], 10);
    } else {
      const now = new Date();
      y = now.getFullYear();
      m = now.getMonth() + 1;
    }
    const beYear = y < 2400 ? y + 543 : y;
    let semesterTerm = '1';
    let academicYear = String(beYear);
    if (m >= 5 && m <= 10) {
      semesterTerm = '1';
      academicYear = String(beYear);
    } else if (m >= 11) {
      semesterTerm = '2';
      academicYear = String(beYear);
    } else {
      semesterTerm = '2';
      academicYear = String(beYear - 1);
    }
    return {
      semesterTerm,
      academicYear,
      label: formatSemesterLabel(semesterTerm, academicYear, '')
    };
  }

  function getActivityTermLabel(act, settings) {
    if (act) {
      const direct = String(act.termLabel || '').trim();
      if (direct) return direct;
      const fromParts = formatSemesterLabel(act.semesterTerm, act.academicYear, '');
      if (fromParts) return fromParts;
      if (act.date) return inferSemesterFromDate(act.date).label;
    }
    const setLabel = settings ? String(settings.currentSemester || '').trim() : '';
    return setLabel || inferSemesterFromDate('').label;
  }

  function getRecordTermLabel(rec, settings) {
    if (!rec) {
      const setLabel = settings ? String(settings.currentSemester || '').trim() : '';
      return setLabel || inferSemesterFromDate('').label;
    }
    if (rec.termArchived) {
      const archived = String(rec.archivedTermLabel || '').trim();
      if (archived) return archived;
    }
    const direct = String(rec.termLabel || '').trim();
    if (direct) return direct;
    const fromParts = formatSemesterLabel(rec.semesterTerm, rec.academicYear, '');
    if (fromParts) return fromParts;
    if (!rec.termArchived && settings && String(settings.currentSemester || '').trim()) {
      return String(settings.currentSemester).trim();
    }
    return inferSemesterFromDate(rec.date || rec.createdAt || '').label;
  }

  function todayIso() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function canStudentCancelRecord(record, activitiesOrAct, todayStr) {
    if (!record) return { allowed: false, reason: 'ไม่พบรายการลงทะเบียน' };
    if (record.status === 'approved') {
      return { allowed: false, reason: 'ไม่สามารถยกเลิกกิจกรรมที่ทำกิจกรรมสำเร็จแล้วได้' };
    }
    if (record.status !== 'pending' && record.status !== 'registered') {
      return { allowed: false, reason: 'ไม่สามารถยกเลิกรายการนี้ได้' };
    }
    let act = null;
    if (Array.isArray(activitiesOrAct)) {
      act = record.activityId ? activitiesOrAct.find((a) => a && a.id === record.activityId) : null;
    } else if (activitiesOrAct && typeof activitiesOrAct === 'object') {
      act = activitiesOrAct;
    }
    const actDate = String((act && act.date) || record.date || '').slice(0, 10);
    const today = todayStr || todayIso();
    if (/^\d{4}-\d{2}-\d{2}$/.test(actDate) && today >= actDate) {
      return {
        allowed: false,
        reason: 'ถึงวันจัดกิจกรรมแล้ว ไม่สามารถยกเลิกได้ (ยกเลิกได้เฉพาะก่อนถึงวันกิจกรรม)'
      };
    }
    return { allowed: true, reason: '' };
  }

  function extractStartMinutes(timeStr) {
    const m = String(timeStr || '').match(/(\d{1,2})\s*[:.]\s*(\d{2})/);
    if (!m) return 9999;
    return parseInt(m[1], 10) * 60 + parseInt(m[2], 10);
  }

  function compareActivitiesUpcoming(a, b, todayStr) {
    const today = todayStr || todayIso();
    const dateA = String((a && a.date) || '').slice(0, 10);
    const dateB = String((b && b.date) || '').slice(0, 10);

    const aUpcoming = Boolean(dateA && dateA >= today && a.status !== 'completed');
    const bUpcoming = Boolean(dateB && dateB >= today && b.status !== 'completed');

    if (aUpcoming !== bUpcoming) {
      return aUpcoming ? -1 : 1;
    }

    if (aUpcoming && bUpcoming) {
      const dateCmp = dateA.localeCompare(dateB);
      if (dateCmp !== 0) return dateCmp;
      const timeCmp = extractStartMinutes(a.time) - extractStartMinutes(b.time);
      if (timeCmp !== 0) return timeCmp;
      if (a.status !== b.status) {
        if (a.status === 'open') return -1;
        if (b.status === 'open') return 1;
      }
      return String(a.title || '').localeCompare(String(b.title || ''), 'th');
    }

    if (dateA && dateB && dateA !== dateB) {
      return dateB.localeCompare(dateA);
    }
    if (dateA !== dateB) return dateA ? -1 : 1;
    const timeCmp = extractStartMinutes(a && a.time) - extractStartMinutes(b && b.time);
    if (timeCmp !== 0) return timeCmp;
    return String((b && b.createdAt) || '').localeCompare(String((a && a.createdAt) || ''));
  }

  function sortActivitiesUpcoming(list, todayStr) {
    const today = todayStr || todayIso();
    return (Array.isArray(list) ? list.slice() : []).sort((a, b) =>
      compareActivitiesUpcoming(a, b, today)
    );
  }

  function formatDateThai(dateStr) {
    if (!dateStr) return '-';
    const months = [
      'ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.',
      'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'
    ];
    const parts = String(dateStr).slice(0, 10).split('-');
    if (parts.length !== 3) return escapeHtml(dateStr);
    const y = parseInt(parts[0], 10);
    const m = parseInt(parts[1], 10);
    const d = parseInt(parts[2], 10);
    if (!y || !m || !d || m < 1 || m > 12) return escapeHtml(dateStr);
    const beYear = y < 2400 ? y + 543 : y;
    return `${d} ${months[m - 1]} ${beYear}`;
  }

  function generateId(prefix) {
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  }

  function computeDbSignature(db) {
    if (!db) return '';
    const byIdAsc = (a, b) => String((a && a.id) || '').localeCompare(String((b && b.id) || ''));
    const s = db.settings || {};
    const domains = Array.isArray(s.allowedDomains) ? s.allowedDomains.join(',') : '';
    const settingsSig = [
      domains,
      s.adminPasswordHash || '',
      s.semesterTerm || '',
      s.academicYear || '',
      s.currentSemester || '',
      s.lastHoursResetAt || '',
      s.termResetCount || 0
    ].join('|');

    const studentsSig = (db.students || [])
      .slice()
      .sort(byIdAsc)
      .map((st) => {
        const av = st.avatar ? `${st.avatar.length}:${st.avatar.slice(-16)}` : '';
        return [
          st.id,
          st.studentId,
          st.fullName,
          st.email,
          st.phone || '',
          st.faculty,
          st.major,
          st.year,
          roundHours(st.hours || 0),
          roundHours(st.manualHoursOffset || 0),
          st.isBanned ? 1 : 0,
          st.banReason || '',
          st.banDays || 0,
          st.banMinutes || 0,
          st.banUntil || '',
          av
        ].join('~');
      })
      .join(';');

    const actsSig = (db.activities || [])
      .slice()
      .sort(byIdAsc)
      .map((a) =>
        [
          a.id,
          a.title,
          a.category,
          a.date,
          a.time || '',
          a.location || '',
          roundHours(a.hours || 0),
          a.maxParticipants || 0,
          a.status,
          a.autoClosedFull ? 1 : 0,
          a.semesterTerm || '',
          a.academicYear || '',
          a.termLabel || '',
          a.description || ''
        ].join('~')
      )
      .join(';');

    const recsSig = (db.records || [])
      .slice()
      .sort(byIdAsc)
      .map((r) =>
        [
          r.id,
          r.studentId,
          r.activityId || '',
          r.title,
          r.category || '',
          r.date || '',
          roundHours(r.hours || 0),
          r.status,
          r.note || '',
          r.updatedBy || '',
          r.applicantStudentId || '',
          r.applicantName || '',
          r.applicantPhone || '',
          r.applicantNote || '',
          r.termArchived ? 1 : 0,
          r.archivedAt || '',
          r.termLabel || '',
          r.archivedTermLabel || ''
        ].join('~')
      )
      .join(';');

    const reqsSig = (db.profileRequests || [])
      .slice()
      .sort(byIdAsc)
      .map((pq) =>
        [
          pq.id,
          pq.studentId,
          pq.requestedEmail || '',
          pq.requestedStudentId || '',
          pq.reason || '',
          pq.status || '',
          pq.adminNote || '',
          pq.reviewedAt || ''
        ].join('~')
      )
      .join(';');

    return `${settingsSig}||${(db.students || []).length}:${studentsSig}||${(db.activities || []).length}:${actsSig}||${(db.records || []).length}:${recsSig}||${(db.profileRequests || []).length}:${reqsSig}`;
  }

  let supabaseSdkPromise = null;
  function loadSupabaseSdkOnce() {
    if (global.supabase && typeof global.supabase.createClient === 'function') {
      return Promise.resolve(global.supabase);
    }
    if (supabaseSdkPromise) return supabaseSdkPromise;
    if (typeof document === 'undefined' || !document.head) {
      return Promise.resolve(null);
    }
    supabaseSdkPromise = new Promise((resolve) => {
      const done = (val) => resolve(val);
      const timer = setTimeout(() => done(null), 6000);
      const script = document.createElement('script');
      script.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2';
      script.async = true;
      script.onload = () => {
        clearTimeout(timer);
        done(global.supabase && typeof global.supabase.createClient === 'function' ? global.supabase : null);
      };
      script.onerror = () => {
        clearTimeout(timer);
        done(null);
      };
      document.head.appendChild(script);
    });
    return supabaseSdkPromise;
  }

  /**
   * โครงสร้างฐานข้อมูลเริ่มต้นสำหรับเปิดใช้งานครั้งแรก
   */
  function createSeedDatabase() {
    const defaultAdminHash = sha256('1223');
    const defSem = inferSemesterFromDate('');

    return {
      settings: {
        allowedDomains: CFG.ALLOWED_EMAIL_DOMAINS.slice(),
        adminUsername: 'admin@pkru.ac.th',
        adminDisplayName: 'เจ้าหน้าที่งานบริการและสวัสดิการนักศึกษา',
        adminPasswordHash: defaultAdminHash,
        semesterTerm: defSem.semesterTerm,
        academicYear: defSem.academicYear,
        currentSemester: defSem.label,
        lastHoursResetAt: '',
        termResetCount: 0
      },
      students: [],
      activities: [],
      records: [],
      profileRequests: []
    };
  }

  function syncSemesterMetadata(db) {
    if (!db || !db.settings) return false;
    let dirty = false;
    const defSem = inferSemesterFromDate('');

    let curTerm = String(db.settings.semesterTerm || '').trim();
    let curYear = String(db.settings.academicYear || '').trim();
    if (curTerm !== '1' && curTerm !== '2') {
      curTerm = defSem.semesterTerm;
      db.settings.semesterTerm = curTerm;
      dirty = true;
    }
    if (!/^\d{4}$/.test(curYear)) {
      curYear = defSem.academicYear;
      db.settings.academicYear = curYear;
      dirty = true;
    }
    const expectedCurLabel = formatSemesterLabel(curTerm, curYear, '');
    if (db.settings.currentSemester !== expectedCurLabel) {
      db.settings.currentSemester = expectedCurLabel;
      dirty = true;
    }

    const actMap = new Map();
    (db.activities || []).forEach((a) => {
      let aTerm = String(a.semesterTerm || '').trim();
      let aYear = String(a.academicYear || '').trim();
      if ((aTerm !== '1' && aTerm !== '2') || !/^\d{4}$/.test(aYear)) {
        const infA = inferSemesterFromDate(a.date || '');
        if (aTerm !== '1' && aTerm !== '2') {
          aTerm = infA.semesterTerm;
          a.semesterTerm = aTerm;
          dirty = true;
        }
        if (!/^\d{4}$/.test(aYear)) {
          aYear = infA.academicYear;
          a.academicYear = aYear;
          dirty = true;
        }
      }
      const aLabel = formatSemesterLabel(aTerm, aYear, '');
      if (a.termLabel !== aLabel) {
        a.termLabel = aLabel;
        dirty = true;
      }
      actMap.set(a.id, a);
    });

    (db.records || []).forEach((r) => {
      const linkedAct = r.activityId ? actMap.get(r.activityId) : null;
      let rTerm = String(r.semesterTerm || '').trim();
      let rYear = String(r.academicYear || '').trim();
      if (rTerm !== '1' && rTerm !== '2') {
        rTerm = (linkedAct && linkedAct.semesterTerm) || inferSemesterFromDate(r.date || r.createdAt || '').semesterTerm;
        r.semesterTerm = rTerm;
        dirty = true;
      }
      if (!/^\d{4}$/.test(rYear)) {
        rYear = (linkedAct && linkedAct.academicYear) || inferSemesterFromDate(r.date || r.createdAt || '').academicYear;
        r.academicYear = rYear;
        dirty = true;
      }
      const rLabel = formatSemesterLabel(rTerm, rYear, '');
      if (!r.termLabel) {
        r.termLabel = rLabel;
        dirty = true;
      }
      if (r.termArchived && !r.archivedTermLabel) {
        r.archivedTermLabel = r.termLabel || rLabel;
        dirty = true;
      }
    });

    return dirty;
  }

  function syncExpiredBansInDb(db) {
    if (!db || !Array.isArray(db.students)) return [];
    const changedIds = [];
    db.students.forEach((s) => {
      if (s.isBanned && s.banUntil) {
        const untilMs = Date.parse(s.banUntil);
        if (!Number.isNaN(untilMs) && Date.now() >= untilMs) {
          s.isBanned = false;
          s.banReason = '';
          s.bannedAt = '';
          s.banDays = 0;
          s.banMinutes = 0;
          s.banUntil = '';
          changedIds.push(s.id);
        }
      }
    });
    return changedIds;
  }

  function normalizeSupabaseUrl(rawUrl) {
    return String(rawUrl || '')
      .trim()
      .replace(/\/rest\/v1\/?$/i, '')
      .replace(/\/+$/, '');
  }

  function getConfiguredSupabase() {
    const cfgUrl = normalizeSupabaseUrl(CFG.SUPABASE_URL);
    const cfgKey = String(CFG.SUPABASE_ANON_KEY || '').trim();
    if (cfgUrl && cfgKey) {
      return { url: cfgUrl, anonKey: cfgKey, source: 'config' };
    }
    let override = null;
    try {
      const raw = CFG.SUPABASE_OVERRIDE_KEY && global.localStorage
        ? global.localStorage.getItem(CFG.SUPABASE_OVERRIDE_KEY)
        : '';
      if (raw) override = JSON.parse(raw);
    } catch (_e) {
      override = null;
    }
    const ovUrl = override && override.url ? normalizeSupabaseUrl(override.url) : '';
    const ovKey = override && override.anonKey ? String(override.anonKey).trim() : '';
    if (ovUrl && ovKey) {
      return { url: ovUrl, anonKey: ovKey, source: 'override' };
    }
    return { url: '', anonKey: '', source: 'none' };
  }

  function normalizeAdminPasswordHash(rawHash, fallbackHash) {
    const clean = String(rawHash || '').trim().toLowerCase();
    const fallback = fallbackHash || sha256('1223');
    if (
      !clean ||
      clean === '1223' ||
      clean === 'bad37803e50c60fec774a7aeac4946e2594203f49d4c7237f3fa16b23ba48b79' ||
      !/^[a-f0-9]{64}$/.test(clean)
    ) {
      return fallback;
    }
    return clean;
  }

  function mapRowToSettings(row, fallbackSeed) {
    const base = (fallbackSeed && fallbackSeed.settings) || createSeedDatabase().settings;
    if (!row) return { ...base };
    let domains = base.allowedDomains;
    if (Array.isArray(row.allowed_domains) && row.allowed_domains.length) {
      domains = row.allowed_domains;
    } else if (typeof row.allowed_domains === 'string') {
      try {
        const parsed = JSON.parse(row.allowed_domains);
        if (Array.isArray(parsed) && parsed.length) domains = parsed;
      } catch (_e) {
        // keep default
      }
    }
    const adminPwHash = normalizeAdminPasswordHash(row.admin_password_hash, base.adminPasswordHash);
    return {
      allowedDomains: domains,
      adminUsername: row.admin_username || base.adminUsername,
      adminDisplayName: row.admin_display_name || base.adminDisplayName,
      adminPasswordHash: adminPwHash,
      semesterTerm: row.semester_term || '',
      academicYear: row.academic_year || '',
      currentSemester: row.current_semester || '',
      lastHoursResetAt: row.last_hours_reset_at || '',
      termResetCount: parseInt(row.term_reset_count, 10) || 0
    };
  }

  function mapSettingsToRow(s) {
    return {
      id: 'main',
      allowed_domains: Array.isArray(s.allowedDomains) ? s.allowedDomains : CFG.ALLOWED_EMAIL_DOMAINS.slice(),
      admin_username: s.adminUsername || 'admin@pkru.ac.th',
      admin_display_name: s.adminDisplayName || 'เจ้าหน้าที่งานบริการและสวัสดิการนักศึกษา',
      admin_password_hash: s.adminPasswordHash || sha256('1223'),
      semester_term: s.semesterTerm || '',
      academic_year: s.academicYear || '',
      current_semester: s.currentSemester || '',
      last_hours_reset_at: s.lastHoursResetAt || '',
      term_reset_count: parseInt(s.termResetCount, 10) || 0,
      updated_at: new Date().toISOString()
    };
  }

  function mapRowToStudent(row) {
    return {
      id: row.id,
      studentId: row.student_id || '',
      fullName: row.full_name || '',
      email: row.email || '',
      phone: row.phone || '',
      faculty: row.faculty || '',
      major: row.major || '',
      year: row.year || '1',
      hours: roundHours(row.hours || 0),
      manualHoursOffset: roundHours(row.manual_hours_offset || 0),
      avatar: row.avatar || '',
      isBanned: Boolean(row.is_banned),
      banReason: row.ban_reason || '',
      bannedAt: row.banned_at || '',
      banDays: parseInt(row.ban_days, 10) || 0,
      banMinutes: parseInt(row.ban_minutes, 10) || 0,
      banUntil: row.ban_until || '',
      passwordHash: row.password_hash || '',
      createdAt: row.created_at || new Date().toISOString()
    };
  }

  function mapStudentToRow(s) {
    return {
      id: s.id,
      student_id: s.studentId,
      full_name: s.fullName,
      email: s.email,
      phone: s.phone || '',
      faculty: s.faculty,
      major: s.major,
      year: String(s.year || '1'),
      avatar: s.avatar || '',
      password_hash: s.passwordHash || '',
      hours: roundHours(s.hours || 0),
      manual_hours_offset: roundHours(s.manualHoursOffset || 0),
      is_banned: Boolean(s.isBanned),
      ban_reason: s.banReason || '',
      banned_at: s.bannedAt || '',
      ban_days: parseInt(s.banDays, 10) || 0,
      ban_minutes: parseInt(s.banMinutes, 10) || 0,
      ban_until: s.banUntil || '',
      created_at: s.createdAt || new Date().toISOString()
    };
  }

  function mapRowToActivity(row) {
    return {
      id: row.id,
      title: row.title || '',
      category: row.category || CFG.ACTIVITY_CATEGORIES[0],
      date: row.date || todayIso(),
      time: row.time || '',
      location: row.location || '',
      hours: roundHours(row.hours || 0),
      maxParticipants: parseInt(row.max_participants, 10) || 0,
      status: row.status || 'open',
      semesterTerm: row.semester_term || '',
      academicYear: row.academic_year || '',
      termLabel: row.term_label || '',
      autoClosedFull: Boolean(row.auto_closed_full),
      description: row.description || '',
      createdAt: row.created_at || new Date().toISOString()
    };
  }

  function mapActivityToRow(a) {
    return {
      id: a.id,
      title: a.title,
      category: a.category,
      date: a.date || todayIso(),
      time: a.time || '',
      location: a.location || '',
      hours: roundHours(a.hours || 0),
      max_participants: parseInt(a.maxParticipants, 10) || 0,
      status: a.status || 'open',
      semester_term: a.semesterTerm || '',
      academic_year: a.academicYear || '',
      term_label: a.termLabel || '',
      auto_closed_full: Boolean(a.autoClosedFull),
      description: a.description || '',
      created_at: a.createdAt || new Date().toISOString()
    };
  }

  function mapRowToRecord(row) {
    return {
      id: row.id,
      studentId: row.student_id,
      activityId: row.activity_id || null,
      title: row.title || '',
      category: row.category || 'กิจกรรมมหาวิทยาลัย',
      date: row.date || todayIso(),
      hours: roundHours(row.hours || 0),
      status: row.status || 'pending',
      note: row.note || '',
      applicantStudentId: row.applicant_student_id || '',
      applicantName: row.applicant_name || '',
      applicantPhone: row.applicant_phone || '',
      applicantEmail: row.applicant_email || '',
      applicantFaculty: row.applicant_faculty || '',
      applicantMajor: row.applicant_major || '',
      applicantYear: row.applicant_year || '',
      applicantNote: row.applicant_note || '',
      semesterTerm: row.semester_term || '',
      academicYear: row.academic_year || '',
      termLabel: row.term_label || '',
      termArchived: Boolean(row.term_archived),
      archivedAt: row.archived_at || '',
      archivedTermLabel: row.archived_term_label || '',
      updatedBy: row.updated_by || 'student',
      createdAt: row.created_at || new Date().toISOString()
    };
  }

  function mapRecordToRow(r) {
    return {
      id: r.id,
      student_id: r.studentId,
      activity_id: r.activityId || null,
      title: r.title,
      category: r.category || 'กิจกรรมมหาวิทยาลัย',
      date: r.date || todayIso(),
      hours: roundHours(r.hours || 0),
      status: r.status || 'pending',
      note: r.note || '',
      applicant_student_id: r.applicantStudentId || '',
      applicant_name: r.applicantName || '',
      applicant_phone: r.applicantPhone || '',
      applicant_email: r.applicantEmail || '',
      applicant_faculty: r.applicantFaculty || '',
      applicant_major: r.applicantMajor || '',
      applicant_year: r.applicantYear || '',
      applicant_note: r.applicantNote || '',
      semester_term: r.semesterTerm || '',
      academic_year: r.academicYear || '',
      term_label: r.termLabel || '',
      term_archived: Boolean(r.termArchived),
      archived_at: r.archivedAt || '',
      archived_term_label: r.archivedTermLabel || '',
      updated_by: r.updatedBy || 'student',
      created_at: r.createdAt || new Date().toISOString()
    };
  }

  function mapRowToProfileRequest(row) {
    return {
      id: row.id,
      studentId: row.student_id || '',
      currentEmail: row.current_email || '',
      currentStudentId: row.current_student_id || '',
      requestedEmail: row.requested_email || '',
      requestedStudentId: row.requested_student_id || '',
      reason: row.reason || '',
      status: row.status || 'pending',
      adminNote: row.admin_note || '',
      reviewedAt: row.reviewed_at || '',
      createdAt: row.created_at || new Date().toISOString()
    };
  }

  function mapProfileRequestToRow(pq) {
    return {
      id: pq.id,
      student_id: pq.studentId,
      current_email: pq.currentEmail || '',
      current_student_id: pq.currentStudentId || '',
      requested_email: pq.requestedEmail || '',
      requested_student_id: pq.requestedStudentId || '',
      reason: pq.reason || '',
      status: pq.status || 'pending',
      admin_note: pq.adminNote || '',
      reviewed_at: pq.reviewedAt || '',
      created_at: pq.createdAt || new Date().toISOString()
    };
  }

  function syncActivityCapacityStatuses(db) {
    if (!db || !Array.isArray(db.activities)) return false;
    let dirty = false;
    const records = Array.isArray(db.records) ? db.records : [];
    db.activities.forEach((a) => {
      if (a.status === 'completed') return;
      const maxP = parseInt(a.maxParticipants || 0, 10) || 0;
      const activeCount = records.filter((r) => r.activityId === a.id && r.status !== 'rejected').length;
      const isAutoClosed = Boolean(a.autoClosedFull);
      if (a.status === 'open' && maxP > 0 && activeCount >= maxP) {
        a.status = 'closed';
        a.autoClosedFull = true;
        dirty = true;
      } else if (a.status === 'closed' && isAutoClosed && (maxP <= 0 || activeCount < maxP)) {
        a.status = 'open';
        a.autoClosedFull = false;
        dirty = true;
      }
    });
    return dirty;
  }

  function syncStudentCollectedHours(db) {
    if (!db || !Array.isArray(db.students)) return false;
    let dirty = false;
    const records = Array.isArray(db.records) ? db.records : [];
    db.students.forEach((s) => {
      const approvedSum = roundHours(
        records
          .filter((r) => r.studentId === s.id && r.status === 'approved' && !r.termArchived)
          .reduce((acc, r) => acc + (Number(r.hours) || 0), 0)
      );
      const currentHours = roundHours(s.hours || 0);
      if (typeof s.manualHoursOffset !== 'number' || !Number.isFinite(s.manualHoursOffset)) {
        s.manualHoursOffset = (currentHours > 0 && Math.abs(currentHours - approvedSum) > 0.001)
          ? roundHours(currentHours - approvedSum)
          : 0;
        dirty = true;
      }
      const expected = Math.max(0, roundHours(approvedSum + s.manualHoursOffset));
      if (s.hours === undefined || s.hours === null || Math.abs(currentHours - expected) > 0.001) {
        s.hours = expected;
        dirty = true;
      }
    });
    return dirty;
  }

  /**
   * Toast แจ้งเตือนแบบนุ่มนวล
   */
  function showToast(message, type) {
    let container = document.getElementById('toast-container');
    if (!container) {
      container = document.createElement('div');
      container.id = 'toast-container';
      container.className = 'toast-container';
      document.body.appendChild(container);
    }
    const toast = document.createElement('div');
    toast.className = `toast toast-${type || 'info'}`;
    const icon = type === 'success' ? '✓' : type === 'error' ? '!' : 'i';
    toast.innerHTML = `<span class="toast-icon">${icon}</span><span class="toast-msg">${escapeHtml(message)}</span>`;
    container.appendChild(toast);
    requestAnimationFrame(() => toast.classList.add('show'));
    setTimeout(() => {
      toast.classList.remove('show');
      setTimeout(() => toast.remove(), 250);
    }, 3600);
  }

  /**
   * ตัวจัดการข้อมูลหลัก (Data Store)
   */
  class ActivityStore {
    constructor() {
      this.useSupabase = false;
      this.useServer = false;
      this.storageMode = 'local';
      this.realtimeStatus = 'idle';
      this.supabaseConfig = { url: '', anonKey: '', source: 'none' };
      this.supabaseError = '';
      this.db = null;
      this._listeners = new Set();
      this._instanceId = generateId('tab');
      this._lastSig = '';
      this._syncPromise = null;
      this._isPollingSync = false;
      this._pollTimer = null;
      this._supaChannel = null;
      this._supaClient = null;
      this._supaClientKey = '';
      this._supaDebounceTimer = null;
      this._reconnectTimer = null;
      this._reconnectAttempt = 0;
      this._resyncDeferredTimer = null;
      this._resyncQueued = false;
      this._reconnectingCloud = false;
      this._lastSyncAt = 0;
      this._activeMutations = 0;
      this._mutationSeq = 0;
      this._initSeq = 0;
      this._clientRole = 'public';
      this._activeStudentId = null;
      this._avatarCache = new Map();
      this._rpcSupported = true;
      this._broadcast = null;
      this._realtimeBound = false;
    }

    setClientContext(ctx) {
      if (!ctx || typeof ctx !== 'object') return;
      const prevRole = this._clientRole;
      const prevStudentId = this._activeStudentId;
      if (ctx.role === 'admin' || ctx.role === 'student' || ctx.role === 'public') {
        this._clientRole = ctx.role;
      }
      if (Object.prototype.hasOwnProperty.call(ctx, 'studentId')) {
        this._activeStudentId = ctx.studentId || null;
      }
      if (
        this._listeners.size &&
        this.useSupabase &&
        (prevRole !== this._clientRole || prevStudentId !== this._activeStudentId || (this._activeStudentId && !this._supaChannel))
      ) {
        this._restartRealtime();
      }
    }

    async _runMutation(fn) {
      this._activeMutations += 1;
      this._mutationSeq += 1;
      try {
        return await fn();
      } finally {
        this._activeMutations = Math.max(0, this._activeMutations - 1);
        this._mutationSeq += 1;
      }
    }

    getSupabaseStatus() {
      const cfg = getConfiguredSupabase();
      return {
        configured: Boolean(cfg.url && cfg.anonKey),
        active: this.useSupabase,
        url: cfg.url,
        anonKey: cfg.anonKey,
        source: cfg.source,
        realtimeStatus: this.realtimeStatus,
        error: this.supabaseError || ''
      };
    }

    subscribe(listener) {
      if (typeof listener !== 'function') return () => {};
      this._listeners.add(listener);
      this._ensureRealtimeStarted();
      return () => {
        this._listeners.delete(listener);
        if (!this._listeners.size) {
          this.stopRealtime();
        }
      };
    }

    _emitChange(source, statusOnly) {
      this._listeners.forEach((fn) => {
        try {
          fn({
            db: this.db,
            source: source || 'sync',
            statusOnly: Boolean(statusOnly),
            storageMode: this.storageMode,
            realtimeStatus: this.realtimeStatus
          });
        } catch (_err) {
          // ignore listener error to avoid breaking sync loop
        }
      });
    }

    _setRealtimeStatus(nextStatus) {
      if (this.realtimeStatus === nextStatus) return;
      this.realtimeStatus = nextStatus;
      this._emitChange('status', true);
    }

    _broadcastSync(sig) {
      if (!this._broadcast) return;
      try {
        this._broadcast.postMessage({
          type: 'db-updated',
          sig: sig || '',
          sender: this._instanceId,
          ts: Date.now()
        });
      } catch (_err) {
        // ignore channel errors
      }
    }

    _notifyDataUpdated(db) {
      const nextSig = computeDbSignature(db);
      const changed = Boolean(this._lastSig && nextSig !== this._lastSig);
      this._lastSig = nextSig;
      if (!this._isPollingSync && changed) {
        this._broadcastSync(nextSig);
      }
      return changed;
    }

    async syncIfChanged(source) {
      if (this._initPromise) {
        try {
          await this._initPromise;
        } catch (_e) {
          return false;
        }
      }
      if (this._activeMutations > 0) {
        if (!this._resyncDeferredTimer) {
          this._resyncDeferredTimer = setTimeout(() => {
            this._resyncDeferredTimer = null;
            this.syncIfChanged(source || 'deferred');
          }, 300);
        }
        return false;
      }
      if (this._syncPromise) {
        this._resyncQueued = true;
        return await this._syncPromise;
      }
      this._resyncQueued = false;
      this._syncPromise = (async () => {
        const seqAtStart = this._mutationSeq;
        const prevSig = this._lastSig || computeDbSignature(this.db);
        this._isPollingSync = true;
        try {
          await this.refresh({ readOnlySync: true, expectedMutationSeq: seqAtStart });
        } catch (_err) {
          return false;
        } finally {
          this._isPollingSync = false;
        }
        if (this._mutationSeq !== seqAtStart || this._activeMutations > 0) {
          return false;
        }
        this._lastSyncAt = Date.now();
        const nextSig = computeDbSignature(this.db);
        this._lastSig = nextSig;
        if (nextSig !== prevSig) {
          this._emitChange(source || 'sync', false);
          return true;
        }
        return false;
      })();
      try {
        return await this._syncPromise;
      } finally {
        this._syncPromise = null;
        if (this._resyncQueued && this._activeMutations === 0) {
          this._resyncQueued = false;
          setTimeout(() => {
            this.syncIfChanged('queued');
          }, 50);
        }
      }
    }

    _ensureRealtimeStarted() {
      if (!this._realtimeBound) {
        this._realtimeBound = true;
        if (typeof global.BroadcastChannel === 'function') {
          try {
            this._broadcast = new global.BroadcastChannel('pkru_activity_sync_v1');
            this._broadcast.addEventListener('message', (evt) => {
              const data = evt && evt.data;
              if (!data || data.type !== 'db-updated' || data.sender === this._instanceId) return;
              this.syncIfChanged('broadcast');
            });
          } catch (_err) {
            this._broadcast = null;
          }
        }
        if (global.addEventListener) {
          global.addEventListener('storage', (evt) => {
            if (!evt) return;
            if (evt.key === CFG.STORAGE_KEY) {
              this.syncIfChanged('storage');
            } else if (evt.key === CFG.SUPABASE_OVERRIDE_KEY) {
              this.init().then(() => this._emitChange('config', false)).catch(() => {});
            }
          });
          global.addEventListener('focus', () => {
            if (Date.now() - this._lastSyncAt > 900) {
              this.syncIfChanged('focus');
            }
          });
          global.addEventListener('online', () => {
            this._reconnectAttempt = 0;
            this._restartRealtime();
            this.syncIfChanged('online');
          });
        }
        if (typeof document !== 'undefined' && document.addEventListener) {
          document.addEventListener('visibilitychange', () => {
            if (!document.hidden && Date.now() - this._lastSyncAt > 900) {
              this.syncIfChanged('visibility');
            }
          });
        }
      }
      this._restartRealtime();
    }

    _clearPollTimer() {
      if (this._pollTimer) {
        clearInterval(this._pollTimer);
        this._pollTimer = null;
      }
    }

    _clearReconnectTimer() {
      if (this._reconnectTimer) {
        clearTimeout(this._reconnectTimer);
        this._reconnectTimer = null;
      }
    }

    _isCloudConfigured() {
      const cfg = this.supabaseConfig && this.supabaseConfig.url ? this.supabaseConfig : getConfiguredSupabase();
      return Boolean(cfg.url && cfg.anonKey);
    }

    isCloudOffline() {
      return Boolean(this._isCloudConfigured() && !this.useSupabase && !this.useServer);
    }

    async _tryReconnectCloud() {
      if (this._reconnectingCloud || this.useSupabase || !this._isCloudConfigured()) return false;
      this._reconnectingCloud = true;
      try {
        await this.init();
        if (this.useSupabase) {
          this._emitChange('reconnected', false);
          return true;
        }
      } catch (_err) {
        // remain offline and retry later
      } finally {
        this._reconnectingCloud = false;
      }
      return false;
    }

    _schedulePollTimer(baseIntervalMs) {
      this._clearPollTimer();
      const jitter = Math.floor(Math.random() * 1400);
      this._pollTimer = setInterval(() => {
        if (typeof document !== 'undefined' && document.hidden) return;
        if (!this.useSupabase && !this.useServer && this._isCloudConfigured()) {
          this._tryReconnectCloud();
          return;
        }
        this.syncIfChanged('poll');
      }, baseIntervalMs + jitter);
    }

    _scheduleRealtimeReconnect() {
      if (!this.useSupabase || !this._listeners.size || this._reconnectTimer) return;
      const delayMs = Math.min(30000, 6000 * Math.pow(2, this._reconnectAttempt));
      this._reconnectAttempt = Math.min(this._reconnectAttempt + 1, 3);
      this._reconnectTimer = setTimeout(() => {
        this._reconnectTimer = null;
        if (this.useSupabase && this._listeners.size && this.realtimeStatus !== 'subscribed') {
          this._startSupabaseRealtime();
        }
      }, delayMs);
    }

    _teardownSupabaseChannel() {
      this._clearReconnectTimer();
      if (this._supaDebounceTimer) {
        clearTimeout(this._supaDebounceTimer);
        this._supaDebounceTimer = null;
      }
      if (this._supaChannel && this._supaClient && typeof this._supaClient.removeChannel === 'function') {
        try {
          this._supaClient.removeChannel(this._supaChannel);
        } catch (_e) {}
      }
      this._supaChannel = null;
    }

    stopRealtime() {
      this._clearPollTimer();
      if (this._resyncDeferredTimer) {
        clearTimeout(this._resyncDeferredTimer);
        this._resyncDeferredTimer = null;
      }
      this._teardownSupabaseChannel();
      this._setRealtimeStatus('idle');
    }

    _restartRealtime() {
      this._clearPollTimer();
      this._teardownSupabaseChannel();
      if (!this._listeners.size) return;

      if (this.useSupabase) {
        // หน้าเข้าสู่ระบบนักศึกษาที่ยังไม่ล็อกอิน ไม่ต้องเปิด WebSocket Realtime ค้างไว้เพื่อลดโหลดการเชื่อมต่อพร้อมกัน
        if (this._clientRole === 'student' && !this._activeStudentId) {
          this._setRealtimeStatus('idle');
          return;
        }
        this._setRealtimeStatus('connecting');
        this._schedulePollTimer(6000);
        this._startSupabaseRealtime();
      } else if (this.useServer) {
        this._setRealtimeStatus('polling');
        this._schedulePollTimer(3500);
      } else {
        this._setRealtimeStatus('local');
        this._schedulePollTimer(5000);
      }
    }

    async _startSupabaseRealtime() {
      if (!this.useSupabase || !this._listeners.size) return;
      const cfg = this.supabaseConfig && this.supabaseConfig.url ? this.supabaseConfig : getConfiguredSupabase();
      if (!cfg.url || !cfg.anonKey) return;

      const sdk = await loadSupabaseSdkOnce();
      if (!sdk || !this.useSupabase || !this._listeners.size) {
        this._setRealtimeStatus('polling');
        return;
      }

      const activeCfg = this.supabaseConfig && this.supabaseConfig.url ? this.supabaseConfig : getConfiguredSupabase();
      const clientKey = `${activeCfg.url}|${activeCfg.anonKey}`;
      if (!this._supaClient || this._supaClientKey !== clientKey) {
        try {
          this._supaClient = sdk.createClient(activeCfg.url, activeCfg.anonKey, {
            auth: {
              persistSession: false,
              autoRefreshToken: false,
              detectSessionInUrl: false
            }
          });
          this._supaClientKey = clientKey;
        } catch (_err) {
          this._setRealtimeStatus('polling');
          return;
        }
      }

      this._teardownSupabaseChannel();
      const scheduleRealtimeRefresh = (payload) => {
        if (payload && payload.table === 'students' && payload.new && payload.new.id) {
          this._avatarCache.delete(payload.new.id);
        }
        if (this._supaDebounceTimer) clearTimeout(this._supaDebounceTimer);
        const jitterMs = this._clientRole === 'admin'
          ? 120
          : 180 + Math.floor(Math.random() * 450);
        this._supaDebounceTimer = setTimeout(() => {
          this._supaDebounceTimer = null;
          this.syncIfChanged('supabase-realtime');
        }, jitterMs);
      };

      try {
        const channel = this._supaClient
          .channel(`pkru_activity_realtime_${this._instanceId}_${Date.now()}`)
          .on('postgres_changes', { event: '*', schema: 'public', table: 'app_settings' }, () => scheduleRealtimeRefresh())
          .on('postgres_changes', { event: '*', schema: 'public', table: 'students' }, (payload) => scheduleRealtimeRefresh(payload))
          .on('postgres_changes', { event: '*', schema: 'public', table: 'activities' }, () => scheduleRealtimeRefresh())
          .on('postgres_changes', { event: '*', schema: 'public', table: 'records' }, () => scheduleRealtimeRefresh())
          .on('postgres_changes', { event: '*', schema: 'public', table: 'profile_requests' }, () => scheduleRealtimeRefresh());

        this._supaChannel = channel;
        channel.subscribe((status) => {
          if (this._supaChannel !== channel || !this.useSupabase) return;
          if (status === 'SUBSCRIBED') {
            this._reconnectAttempt = 0;
            this._clearReconnectTimer();
            this._setRealtimeStatus('subscribed');
            this._schedulePollTimer(this._clientRole === 'admin' ? 15000 : 30000);
            this.syncIfChanged('subscribed');
          } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
            this._setRealtimeStatus('polling');
            this._schedulePollTimer(4000);
            this._scheduleRealtimeReconnect();
          }
        });
      } catch (_err) {
        this._setRealtimeStatus('polling');
        this._scheduleRealtimeReconnect();
      }
    }

    async _supaReq(path, options) {
      const cfg = this.supabaseConfig && this.supabaseConfig.url ? this.supabaseConfig : getConfiguredSupabase();
      if (!cfg.url || !cfg.anonKey) {
        throw new Error('ยังไม่ได้ตั้งค่า SUPABASE_URL และ SUPABASE_ANON_KEY');
      }
      const opt = options || {};
      const method = opt.method || 'GET';
      const isJwtKey = cfg.anonKey.split('.').length === 3 && cfg.anonKey.startsWith('eyJ');
      const headers = {
        apikey: cfg.anonKey,
        Accept: 'application/json'
      };
      if (isJwtKey) {
        headers.Authorization = `Bearer ${cfg.anonKey}`;
      }
      if (opt.prefer) {
        headers.Prefer = opt.prefer;
      }
      if (opt.headers && typeof opt.headers === 'object') {
        Object.keys(opt.headers).forEach((k) => {
          headers[k] = opt.headers[k];
        });
      }
      if (opt.body !== undefined) {
        headers['Content-Type'] = 'application/json';
      }

      const timeoutMs = opt.timeoutMs || 25000;
      const maxAttempts = method === 'GET' && !opt.noRetry ? 2 : 1;
      let res = null;
      let lastFetchErr = null;
      for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
        const controller = typeof AbortController === 'function' ? new AbortController() : null;
        const timerId = controller
          ? setTimeout(() => {
              try { controller.abort(); } catch (_e) {}
            }, timeoutMs)
          : null;
        try {
          res = await fetch(`${cfg.url}/rest/v1/${path}`, {
            method,
            headers,
            cache: 'no-store',
            signal: controller ? controller.signal : undefined,
            body: opt.body !== undefined ? JSON.stringify(opt.body) : undefined
          });
          lastFetchErr = null;
          break;
        } catch (fetchErr) {
          lastFetchErr = fetchErr;
          if (fetchErr && fetchErr.name !== 'AbortError' && attempt + 1 < maxAttempts) {
            await new Promise((r) => setTimeout(r, 150));
            continue;
          }
          break;
        } finally {
          if (timerId) clearTimeout(timerId);
        }
      }
      if (lastFetchErr) {
        if (lastFetchErr.name === 'AbortError') {
          throw new Error('เชื่อมต่อ Supabase เกินเวลาที่กำหนด กรุณาตรวจสอบอินเทอร์เน็ตหรือ Project URL');
        }
        throw lastFetchErr;
      }
      const text = await res.text();
      let data = null;
      try {
        data = text ? JSON.parse(text) : null;
      } catch (_e) {
        data = null;
      }
      if (!res.ok) {
        const rawMsg = (data && (data.message || data.error || data.hint)) || text || `HTTP ${res.status}`;
        const code = (data && data.code) || '';
        const makeErr = (msg) => {
          const e = new Error(msg);
          e.status = res.status;
          e.code = code;
          e.rawMessage = rawMsg;
          return e;
        };
        if (code === '23505') {
          throw makeErr('ข้อมูลซ้ำในฐานข้อมูล Supabase (อีเมล รหัสนักศึกษา หรือรายการสมัครซ้ำ)');
        }
        if (code === 'PGRST202' || (res.status === 404 && String(path).startsWith('rpc/')) || /Could not find the function/i.test(rawMsg)) {
          const rpcErr = makeErr(rawMsg);
          rpcErr.rpcMissing = true;
          throw rpcErr;
        }
        if (res.status === 404 || code === 'PGRST205' || code === '42P01' || /does not exist|schema cache/i.test(rawMsg)) {
          throw makeErr('ยังไม่ได้สร้างตารางใน Supabase กรุณานำไฟล์ supabase-setup.sql ไปรันใน SQL Editor ก่อน');
        }
        if (res.status === 401 || res.status === 403) {
          throw makeErr('Supabase Anon Key ไม่ถูกต้อง หรือ Policy RLS ยังไม่เปิดสิทธิ์ใช้งาน');
        }
        throw makeErr(`ข้อผิดพลาดจาก Supabase: ${rawMsg}`);
      }
      return data;
    }

    async _supaRpc(fnName, params) {
      if (!this._missingRpcs) this._missingRpcs = new Set();
      if (!this._rpcSupported || this._missingRpcs.has(fnName)) {
        const skipped = new Error('RPC fallback active');
        skipped.rpcMissing = true;
        throw skipped;
      }
      try {
        return await this._supaReq(`rpc/${fnName}`, {
          method: 'POST',
          timeoutMs: 25000,
          body: params || {}
        });
      } catch (err) {
        if (err && err.rpcMissing) {
          this._missingRpcs.add(fnName);
        }
        throw err;
      }
    }

    async _supaFetchAll(path, options) {
      const pageSize = 1000;
      const baseOpt = { ...(options || {}) };
      const firstPage = await this._supaReq(path, baseOpt);
      if (!Array.isArray(firstPage) || firstPage.length < pageSize) {
        return Array.isArray(firstPage) ? firstPage : [];
      }
      const all = firstPage.slice();
      const seenIds = new Set(firstPage.map((r) => r && r.id).filter(Boolean));
      for (let page = 1; page < 25; page += 1) {
        const start = page * pageSize;
        const end = start + pageSize - 1;
        const rows = await this._supaReq(path, {
          ...baseOpt,
          headers: {
            ...(baseOpt.headers || {}),
            Range: `${start}-${end}`,
            'Range-Unit': 'items'
          }
        });
        if (!Array.isArray(rows) || !rows.length) break;
        let added = 0;
        rows.forEach((r) => {
          const rid = r && r.id;
          if (!rid || !seenIds.has(rid)) {
            if (rid) seenIds.add(rid);
            all.push(r);
            added += 1;
          }
        });
        if (rows.length < pageSize || added === 0) break;
      }
      return all;
    }

    async _supaFetchDb(options) {
      const readOnlySync = Boolean(options && options.readOnlySync);
      const forceAvatars = Boolean(options && options.forceAvatars);
      const fullTables = Boolean(options && options.fullTables);
      const timeoutMs = options && options.timeoutMs ? options.timeoutMs : 25000;
      const loginScreenOnly = Boolean(!fullTables && this._clientRole === 'student' && !this._activeStudentId);
      const stuQuery = 'students?select=id,student_id,full_name,email,phone,faculty,major,year,hours,manual_hours_offset,is_banned,ban_reason,banned_at,ban_days,ban_minutes,ban_until,created_at&order=created_at.desc,id.asc';

      const reqs = [
        this._supaReq('app_settings?id=eq.main&select=*', { timeoutMs })
      ];
      if (!loginScreenOnly) {
        const profReqQuery = this._clientRole === 'student' && this._activeStudentId
          ? `profile_requests?student_id=eq.${encodeURIComponent(this._activeStudentId)}&select=*&order=created_at.desc`
          : 'profile_requests?select=*&order=created_at.desc';
        reqs.push(
          this._supaFetchAll(stuQuery, { timeoutMs }),
          this._supaFetchAll('activities?select=*&order=date.asc,id.asc', { timeoutMs }),
          this._supaFetchAll('records?select=*&order=created_at.desc,id.desc', { timeoutMs }),
          this._supaFetchAll(profReqQuery, { timeoutMs }).catch(() => [])
        );
        if (this._clientRole === 'student' && this._activeStudentId) {
          reqs.push(this._supaReq(`students?id=eq.${encodeURIComponent(this._activeStudentId)}&select=id,avatar`, { timeoutMs }));
        }
      }

      const [settingsRows, studentRows, activityRows, recordRows, profileRequestRows, ownAvatarRows] = await Promise.all(reqs);

      const seed = createSeedDatabase();
      let settings;
      let needsPwHashHeal = false;
      if (!Array.isArray(settingsRows) || !settingsRows.length) {
        settings = seed.settings;
        if (!readOnlySync && this._clientRole === 'admin') {
          try {
            await this._supaReq('app_settings?on_conflict=id', {
              method: 'POST',
              prefer: 'resolution=merge-duplicates,return=representation',
              body: mapSettingsToRow(settings)
            });
          } catch (seedErr) {
            if (global.console && global.console.warn) {
              global.console.warn('Supabase app_settings seed warning:', seedErr && seedErr.message ? seedErr.message : seedErr);
            }
          }
        }
      } else {
        settings = mapRowToSettings(settingsRows[0], seed);
        if (settingsRows[0].admin_password_hash !== settings.adminPasswordHash) {
          needsPwHashHeal = true;
        }
      }

      const prevStudentsMap = new Map(
        (this.db && Array.isArray(this.db.students) ? this.db.students : []).map((s) => [s.id, s])
      );
      if (Array.isArray(ownAvatarRows)) {
        ownAvatarRows.forEach((r) => {
          if (r && r.id && r.avatar) {
            this._avatarCache.set(r.id, r.avatar);
          }
        });
      }

      // ฝั่งแอดมิน: ดึงรูปโปรไฟล์เฉพาะรายที่ยังไม่มีในแคช (หรือเมื่อกดอัปเดตด้วยตนเอง) แบ่งชุดละ 25 คนแบบขนานชุดละ 4 คำขอเพื่อความเร็ว
      if (this._clientRole === 'admin' && Array.isArray(studentRows) && studentRows.length) {
        const missingIds = studentRows
          .map((r) => r && r.id)
          .filter((id) => id && (forceAvatars || !this._avatarCache.has(id)));
        if (missingIds.length) {
          const chunkSize = 25;
          const chunks = [];
          for (let i = 0; i < missingIds.length; i += chunkSize) {
            chunks.push(missingIds.slice(i, i + chunkSize));
          }
          const avatarTimeout = Math.min(timeoutMs, 10000);
          for (let b = 0; b < chunks.length; b += 4) {
            const batch = chunks.slice(b, b + 4);
            const batchResults = await Promise.all(
              batch.map((chunk) => {
                const inExpr = chunk.map((id) => encodeURIComponent(id)).join(',');
                return this._supaReq(
                  `students?select=id,avatar&id=in.(${inExpr})`,
                  { timeoutMs: avatarTimeout, noRetry: true }
                ).catch(() => []);
              })
            );
            batchResults.forEach((avatarRows) => {
              if (Array.isArray(avatarRows)) {
                avatarRows.forEach((ar) => {
                  if (ar && ar.id && ar.avatar) {
                    this._avatarCache.set(ar.id, ar.avatar);
                  }
                });
              }
            });
          }
        }
      }

      const students = (Array.isArray(studentRows) ? studentRows : []).map((row) => {
        const mapped = mapRowToStudent(row);
        const prev = prevStudentsMap.get(mapped.id);
        if (mapped.avatar) {
          this._avatarCache.set(mapped.id, mapped.avatar);
        } else if (this._avatarCache.has(mapped.id)) {
          mapped.avatar = this._avatarCache.get(mapped.id);
        } else if (prev && prev.avatar) {
          mapped.avatar = prev.avatar;
          this._avatarCache.set(mapped.id, prev.avatar);
        }
        if (!mapped.passwordHash && prev && prev.passwordHash) {
          mapped.passwordHash = prev.passwordHash;
        }
        return mapped;
      });
      const activities = (Array.isArray(activityRows) ? activityRows : []).map(mapRowToActivity);
      const records = (Array.isArray(recordRows) ? recordRows : []).map(mapRowToRecord);
      const profileRequests = (Array.isArray(profileRequestRows) ? profileRequestRows : []).map(mapRowToProfileRequest);

      const db = { settings, students, activities, records, profileRequests };
      syncExpiredBansInDb(db);
      const semDirty = syncSemesterMetadata(db);
      syncActivityCapacityStatuses(db);
      syncStudentCollectedHours(db);

      // ป้องกันการยิง PATCH แข่งกันจากหลายร้อยเบราว์เซอร์ขณะอ่านข้อมูล (ปล่อยให้ Trigger/Admin RPC จัดการบนฐานข้อมูลโดยตรง)
      if (!readOnlySync && this._clientRole === 'admin' && (semDirty || needsPwHashHeal)) {
        const patchBody = {
          updated_at: new Date().toISOString()
        };
        if (semDirty) {
          patchBody.semester_term = db.settings.semesterTerm;
          patchBody.academic_year = db.settings.academicYear;
          patchBody.current_semester = db.settings.currentSemester;
        }
        if (needsPwHashHeal) {
          patchBody.admin_password_hash = db.settings.adminPasswordHash;
        }
        await this._supaReq('app_settings?id=eq.main', {
          method: 'PATCH',
          body: patchBody
        }).catch(() => null);
      }

      if (
        options &&
        options.initSeq !== undefined &&
        options.initSeq !== this._initSeq
      ) {
        return this.db;
      }
      if (
        options &&
        options.expectedMutationSeq !== undefined &&
        (this._mutationSeq !== options.expectedMutationSeq || this._activeMutations > 0)
      ) {
        return this.db;
      }
      this.db = db;
      this._notifyDataUpdated(db);
      return db;
    }

    async _supaSyncDerived(db, actIds, stuIds) {
      syncActivityCapacityStatuses(db);
      syncStudentCollectedHours(db);
      const tasks = [];
      (actIds || []).forEach((actId) => {
        const a = db.activities.find((x) => x.id === actId);
        if (a) {
          tasks.push(
            this._supaReq(`activities?id=eq.${encodeURIComponent(actId)}`, {
              method: 'PATCH',
              body: {
                status: a.status,
                auto_closed_full: Boolean(a.autoClosedFull)
              }
            })
          );
        }
      });
      (stuIds || []).forEach((stuId) => {
        const s = db.students.find((x) => x.id === stuId);
        if (s) {
          tasks.push(
            this._supaReq(`students?id=eq.${encodeURIComponent(stuId)}`, {
              method: 'PATCH',
              body: {
                hours: roundHours(s.hours || 0),
                manual_hours_offset: roundHours(s.manualHoursOffset || 0)
              }
            })
          );
        }
      });
      if (tasks.length) {
        await Promise.all(tasks);
      }
      this.db = db;
    }

    async _uploadAvatarToSupabaseStorage(studentId, avatarValue) {
      if (typeof avatarValue !== 'string' || !/^data:image\//i.test(avatarValue)) {
        return avatarValue;
      }
      const compactUrl = await shrinkProfileDataUrl(avatarValue);
      if (!this.useSupabase) return compactUrl;

      const cfg = this.supabaseConfig && this.supabaseConfig.url ? this.supabaseConfig : getConfiguredSupabase();
      if (!cfg.url || !cfg.anonKey) return compactUrl;

      const match = compactUrl.match(/^data:(image\/[a-z0-9.+-]+);base64,(.+)$/i);
      if (!match) return compactUrl;
      const mime = match[1].toLowerCase();
      const b64 = match[2];
      const ext = mime.includes('webp') ? 'webp' : (mime.includes('png') ? 'png' : 'jpg');

      try {
        const binStr = global.atob(b64);
        const bytes = new Uint8Array(binStr.length);
        for (let i = 0; i < binStr.length; i += 1) {
          bytes[i] = binStr.charCodeAt(i);
        }
        const isJwtKey = cfg.anonKey.split('.').length === 3 && cfg.anonKey.startsWith('eyJ');
        const headers = {
          apikey: cfg.anonKey,
          'Content-Type': mime,
          'x-upsert': 'true',
          'cache-control': '31536000'
        };
        if (isJwtKey) {
          headers.Authorization = `Bearer ${cfg.anonKey}`;
        }
        const safeId = encodeURIComponent(String(studentId || generateId('stu')).replace(/[^a-zA-Z0-9_-]/g, '_'));
        const objectPath = `${safeId}.${ext}`;
        const controller = typeof AbortController === 'function' ? new AbortController() : null;
        const timerId = controller ? setTimeout(() => { try { controller.abort(); } catch (_e) {} }, 12000) : null;
        try {
          const res = await fetch(`${cfg.url}/storage/v1/object/avatars/${objectPath}`, {
            method: 'POST',
            headers,
            signal: controller ? controller.signal : undefined,
            body: bytes
          });
          if (res.ok) {
            return `${cfg.url}/storage/v1/object/public/avatars/${objectPath}?v=${Date.now()}`;
          }
        } finally {
          if (timerId) clearTimeout(timerId);
        }
      } catch (_storageErr) {
        // หากยังไม่เปิด Bucket หรืออัปโหลด Storage ไม่ผ่าน ให้เก็บ Data URL ขนาดเล็ก (~5 KB) ไว้ในคอลัมน์ avatar แทน
      }
      return compactUrl;
    }

    _optimizeLegacyStudentAvatar(student) {
      if (!student || !this.useSupabase || typeof student.avatar !== 'string') return;
      if (!/^data:image\//i.test(student.avatar) || student.avatar.length <= 20000) return;
      setTimeout(async () => {
        try {
          const optimized = await this._uploadAvatarToSupabaseStorage(student.id, student.avatar);
          if (!optimized || optimized === student.avatar) return;
          if (optimized.length >= student.avatar.length) return;
          await this._supaReq(`students?id=eq.${encodeURIComponent(student.id)}`, {
            method: 'PATCH',
            body: { avatar: optimized }
          });
          student.avatar = optimized;
          this._avatarCache.set(student.id, optimized);
          if (this.db && Array.isArray(this.db.students)) {
            const target = this.db.students.find((s) => s.id === student.id);
            if (target) target.avatar = optimized;
          }
        } catch (_err) {
          // ignore background optimization failure
        }
      }, 1500);
    }

    async connectSupabaseOverride(url, anonKey) {
      const cleanUrl = normalizeSupabaseUrl(url);
      const cleanKey = String(anonKey || '').trim();
      if (!/^https:\/\/[a-z0-9.-]+/i.test(cleanUrl)) {
        throw new Error('กรุณาระบุ Supabase Project URL ให้ถูกต้อง (ขึ้นต้นด้วย https://)');
      }
      if (cleanKey.length < 20) {
        throw new Error('กรุณาระบุ Supabase Anon Key ให้ถูกต้อง');
      }
      this.supabaseConfig = { url: cleanUrl, anonKey: cleanKey, source: 'override' };
      try {
        await this._supaReq('app_settings?select=id&limit=1');
      } catch (err) {
        this.supabaseConfig = getConfiguredSupabase();
        throw err;
      }
      if (CFG.SUPABASE_OVERRIDE_KEY && global.localStorage) {
        global.localStorage.setItem(CFG.SUPABASE_OVERRIDE_KEY, JSON.stringify({ url: cleanUrl, anonKey: cleanKey }));
      }
      this.useSupabase = true;
      this.useServer = false;
      this.storageMode = 'supabase';
      this.supabaseError = '';
      await this.refresh();
      if (this._listeners.size) {
        this._restartRealtime();
      }
      return true;
    }

    async clearSupabaseOverride() {
      if (CFG.SUPABASE_OVERRIDE_KEY && global.localStorage) {
        global.localStorage.removeItem(CFG.SUPABASE_OVERRIDE_KEY);
      }
      await this.init();
      return true;
    }

    async pushLocalBackupToSupabase() {
      if (!this.useSupabase) {
        throw new Error('กรุณาเชื่อมต่อ Supabase ให้สำเร็จก่อนซิงก์ข้อมูล');
      }
      const localDb = this._readLocal();
      await this.importDatabase(localDb);
      await this.refresh();
      return {
        students: (this.db.students || []).length,
        activities: (this.db.activities || []).length,
        records: (this.db.records || []).length
      };
    }

    async init() {
      const myInitSeq = ++this._initSeq;
      const runInit = async () => {
        if (myInitSeq !== this._initSeq) return this.db;
        this.useSupabase = false;
        this.useServer = false;
        this.storageMode = 'local';
        this.supabaseError = '';
        this.supabaseConfig = getConfiguredSupabase();

        if (this.supabaseConfig.url && this.supabaseConfig.anonKey) {
          try {
            this.useSupabase = true;
            this.storageMode = 'supabase';
            await this._supaFetchDb({ timeoutMs: 15000, initSeq: myInitSeq });
            return this.db;
          } catch (err) {
            if (myInitSeq !== this._initSeq) return this.db;
            this.useSupabase = false;
            this.storageMode = 'local';
            this.supabaseError = (err && err.message) || 'ไม่สามารถเชื่อมต่อ Supabase ได้';
          }
        }

        if (myInitSeq !== this._initSeq) return this.db;
        if (global.location && /^https?:$/i.test(global.location.protocol)) {
          try {
            const res = await fetch('/api/health', { cache: 'no-store' });
            if (myInitSeq !== this._initSeq) return this.db;
            if (res.ok) {
              const health = await res.json();
              if (health && health.ok) {
                this.useServer = true;
                this.storageMode = 'server';
              }
            }
          } catch (_err) {
            if (myInitSeq !== this._initSeq) return this.db;
            this.useServer = false;
          }
        }
        if (myInitSeq !== this._initSeq) return this.db;
        await this.refresh();
        return this.db;
      };
      this._initPromise = runInit();
      const loadedDb = await this._initPromise;
      if (myInitSeq !== this._initSeq) {
        return this.db;
      }
      this._lastSig = computeDbSignature(loadedDb);
      if (this._listeners.size) {
        this._restartRealtime();
      }
      return loadedDb;
    }

    _readLocal() {
      try {
        const raw = global.localStorage.getItem(CFG.STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && parsed.settings && Array.isArray(parsed.students)) {
            let dirty = false;
            const defaultAdminHash = sha256('1223');
            const normalizedAdminHash = normalizeAdminPasswordHash(parsed.settings.adminPasswordHash, defaultAdminHash);
            if (parsed.settings.adminPasswordHash !== normalizedAdminHash) {
              parsed.settings.adminPasswordHash = normalizedAdminHash;
              dirty = true;
            }
            parsed.students.forEach((s) => {
              if (s.hours === undefined || s.hours === null) {
                s.hours = 0;
                dirty = true;
              }
              if (s.phone === undefined || s.phone === null) {
                s.phone = '';
                dirty = true;
              }
              if (typeof s.isBanned !== 'boolean') {
                s.isBanned = false;
                s.banReason = s.banReason || '';
                s.bannedAt = s.bannedAt || '';
                s.banDays = 0;
                s.banMinutes = 0;
                s.banUntil = '';
                dirty = true;
              } else if (s.isBanned && s.banUntil) {
                const untilMs = Date.parse(s.banUntil);
                if (!Number.isNaN(untilMs) && Date.now() >= untilMs) {
                  s.isBanned = false;
                  s.banReason = '';
                  s.bannedAt = '';
                  s.banDays = 0;
                  s.banMinutes = 0;
                  s.banUntil = '';
                  dirty = true;
                }
              }
              if (typeof s.banDays !== 'number') {
                s.banDays = parseInt(s.banDays, 10) || 0;
                dirty = true;
              }
              if (typeof s.banMinutes !== 'number') {
                s.banMinutes = s.banDays * 1440;
                dirty = true;
              }
              if (s.banUntil === undefined || s.banUntil === null) {
                s.banUntil = '';
                dirty = true;
              }
            });
            if (syncSemesterMetadata(parsed)) {
              dirty = true;
            }
            if (syncActivityCapacityStatuses(parsed)) {
              dirty = true;
            }
            if (syncStudentCollectedHours(parsed)) {
              dirty = true;
            }
            if (dirty) this._writeLocal(parsed);
            return parsed;
          }
        }
      } catch (_err) {
        // ignore parse errors and reseed
      }
      const seeded = createSeedDatabase();
      this._writeLocal(seeded);
      return seeded;
    }

    _writeLocal(data) {
      this.db = data;
      try {
        global.localStorage.setItem(CFG.STORAGE_KEY, JSON.stringify(data));
      } catch (err) {
        throw new Error('พื้นที่จัดเก็บในเบราว์เซอร์เต็ม กรุณาลดขนาดรูปภาพหรือใช้โหมดเซิร์ฟเวอร์');
      }
      this._notifyDataUpdated(data);
    }

    async refresh(options) {
      if (this.useSupabase) {
        return await this._supaFetchDb(options);
      }
      if (this.useServer) {
        const res = await fetch('/api/data', { cache: 'no-store' });
        if (!res.ok) throw new Error('ไม่สามารถโหลดข้อมูลจากเซิร์ฟเวอร์ได้');
        const nextDb = await res.json();
        if (
          options &&
          options.expectedMutationSeq !== undefined &&
          (this._mutationSeq !== options.expectedMutationSeq || this._activeMutations > 0)
        ) {
          return this.db;
        }
        this.db = nextDb;
        this._notifyDataUpdated(this.db);
        return this.db;
      }
      if (this._clientRole === 'student' && this._isCloudConfigured()) {
        this.db = createSeedDatabase();
        if (!this._lastSig) {
          this._lastSig = computeDbSignature(this.db);
        }
        return this.db;
      }
      this.db = this._readLocal();
      if (!this._lastSig) {
        this._lastSig = computeDbSignature(this.db);
      }
      return this.db;
    }

    async _api(method, url, body) {
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: body !== undefined ? JSON.stringify(body) : undefined
      });
      let payload = null;
      try {
        payload = await res.json();
      } catch (_e) {
        payload = null;
      }
      if (!res.ok || (payload && payload.ok === false)) {
        const err = new Error((payload && payload.error) || 'เกิดข้อผิดพลาดในการติดต่อเซิร์ฟเวอร์');
        if (payload && payload.banned) err.banned = true;
        throw err;
      }
      if (payload && payload.db) {
        this.db = payload.db;
        this._notifyDataUpdated(this.db);
      }
      return payload;
    }

    getAllowedDomains() {
      return (this.db && this.db.settings && this.db.settings.allowedDomains) || CFG.ALLOWED_EMAIL_DOMAINS;
    }

    // =========================================================
    // ระบบนักศึกษา: ลงทะเบียน / เข้าสู่ระบบ / โปรไฟล์ / เข้าร่วมกิจกรรม
    // =========================================================

    async registerStudent(input) {
      if (this._initPromise) await this._initPromise;
      const email = String(input.email || '').trim().toLowerCase();
      const studentId = String(input.studentId || '').trim();
      const fullName = String(input.fullName || '').trim();
      const phone = normalizePhoneNumber(input.phone);
      const faculty = String(input.faculty || '').trim();
      const major = String(input.major || '').trim();
      const year = String(input.year || '').trim();
      const password = String(input.password || '');
      const avatar = input.avatar || '';

      if (!isValidProfileImage(avatar)) {
        throw new Error('กรุณาอัปโหลดรูปโปรไฟล์ก่อนลงทะเบียน (บังคับตั้งรูปโปรไฟล์)');
      }
      if (!isUniversityEmail(email, this.getAllowedDomains())) {
        const domainText = this.getAllowedDomains().map((d) => '@' + d).join(', ');
        throw new Error(`บังคับใช้อีเมลมหาวิทยาลัยเท่านั้น (${domainText})`);
      }
      if (!studentId || studentId.length < 5) {
        throw new Error('กรุณากรอกรหัสนักศึกษาให้ถูกต้อง');
      }
      if (!fullName) {
        throw new Error('กรุณากรอกชื่อ-นามสกุล');
      }
      if (!isValidPhoneNumber(phone)) {
        throw new Error('กรุณากรอกเบอร์โทรศัพท์ให้ถูกต้อง (ตัวเลข 9-10 หลัก ขึ้นต้นด้วย 0 เช่น 0812345678)');
      }
      if (!faculty || !major) {
        throw new Error('กรุณาระบุคณะและสาขาวิชา');
      }
      if (password.length < 6) {
        throw new Error('รหัสผ่านต้องมีความยาวอย่างน้อย 6 ตัวอักษร');
      }

      const passwordHash = sha256(password);

      if (this.useSupabase) {
        return await this._runMutation(async () => {
          const cleanQEmail = email.replace(/[(),]/g, '');
          const cleanQId = studentId.replace(/[(),]/g, '');
          const existingRows = await this._supaReq(
            `students?or=(email.eq.${encodeURIComponent(cleanQEmail)},student_id.eq.${encodeURIComponent(cleanQId)})&select=id,email,student_id&limit=10`
          );
          const existingList = (Array.isArray(existingRows) ? existingRows : []).map(mapRowToStudent);
          if (existingList.some((s) => s.email.toLowerCase() === email)) {
            throw new Error('อีเมลมหาวิทยาลัยนี้ถูกลงทะเบียนในระบบแล้ว');
          }
          if (existingList.some((s) => s.studentId === studentId)) {
            throw new Error('รหัสนักศึกษานี้ถูกลงทะเบียนในระบบแล้ว');
          }
          const stuId = generateId('stu');
          const finalAvatar = await this._uploadAvatarToSupabaseStorage(stuId, avatar);
          const student = {
            id: stuId,
            studentId,
            fullName,
            email,
            phone,
            faculty,
            major,
            year: year || '1',
            hours: 0,
            manualHoursOffset: 0,
            avatar: finalAvatar,
            isBanned: false,
            banReason: '',
            bannedAt: '',
            banDays: 0,
            banMinutes: 0,
            banUntil: '',
            passwordHash,
            createdAt: new Date().toISOString()
          };
          try {
            await this._supaReq('students', {
              method: 'POST',
              prefer: 'return=representation',
              body: mapStudentToRow(student)
            });
          } catch (postErr) {
            if (postErr && postErr.code === '23505') {
              const raw = String(postErr.rawMessage || '');
              if (/student_id/i.test(raw)) {
                throw new Error('รหัสนักศึกษานี้ถูกลงทะเบียนในระบบแล้ว');
              }
              if (/email/i.test(raw)) {
                throw new Error('อีเมลมหาวิทยาลัยนี้ถูกลงทะเบียนในระบบแล้ว');
              }
              throw new Error('อีเมลหรือรหัสนักศึกษานี้ถูกลงทะเบียนในระบบแล้ว');
            }
            throw postErr;
          }
          this._activeStudentId = student.id;
          if (student.avatar) {
            this._avatarCache.set(student.id, student.avatar);
          }
          await this._supaFetchDb();
          return student;
        });
      }

      if (this._clientRole === 'student' && this.isCloudOffline()) {
        throw new Error('ไม่สามารถเชื่อมต่อฐานข้อมูลกลาง (Supabase) ได้ กรุณาตรวจสอบอินเทอร์เน็ตแล้วกดลองเชื่อมต่อใหม่');
      }

      if (this.useServer) {
        return await this._runMutation(async () => {
          const res = await this._api('POST', '/api/register', {
            studentId,
            fullName,
            email,
            phone,
            faculty,
            major,
            year,
            avatar,
            passwordHash
          });
          return res.student;
        });
      }

      return await this._runMutation(async () => {
        const db = this._readLocal();
        if (db.students.some((s) => s.email.toLowerCase() === email)) {
          throw new Error('อีเมลมหาวิทยาลัยนี้ถูกลงทะเบียนในระบบแล้ว');
        }
        if (db.students.some((s) => s.studentId === studentId)) {
          throw new Error('รหัสนักศึกษานี้ถูกลงทะเบียนในระบบแล้ว');
        }

        const student = {
          id: generateId('stu'),
          studentId,
          fullName,
          email,
          phone,
          faculty,
          major,
          year: year || '1',
          hours: 0,
          manualHoursOffset: 0,
          avatar,
          isBanned: false,
          banReason: '',
          bannedAt: '',
          banDays: 0,
          banMinutes: 0,
          banUntil: '',
          passwordHash,
          createdAt: new Date().toISOString()
        };
        db.students.push(student);
        this._writeLocal(db);
        return student;
      });
    }

    async loginStudent(identifier, password) {
      if (this._initPromise) await this._initPromise;
      const idOrEmail = String(identifier || '').trim().toLowerCase();
      const passwordHash = sha256(String(password || ''));
      if (!idOrEmail || !password) {
        throw new Error('กรุณากรอกอีเมล/รหัสนักศึกษา และรหัสผ่าน');
      }

      if (this.useSupabase) {
        const cleanQuery = idOrEmail.replace(/[(),]/g, '');
        const rows = await this._supaReq(
          `students?or=(email.eq.${encodeURIComponent(cleanQuery)},student_id.ilike.${encodeURIComponent(cleanQuery)})&select=*&limit=5`
        );
        const candidates = (Array.isArray(rows) ? rows : []).map(mapRowToStudent);
        const student = candidates.find(
          (s) => s.email.toLowerCase() === idOrEmail || s.studentId.toLowerCase() === idOrEmail
        );
        if (!student || student.passwordHash !== passwordHash) {
          throw new Error('อีเมล/รหัสนักศึกษา หรือรหัสผ่านไม่ถูกต้อง');
        }
        this._activeStudentId = student.id;
        if (student.avatar) {
          this._avatarCache.set(student.id, student.avatar);
        }
        await this._supaFetchDb();
        this._optimizeLegacyStudentAvatar(student);
        return student;
      }

      if (this.useServer) {
        const res = await this._api('POST', '/api/login', {
          identifier: idOrEmail,
          passwordHash
        });
        return res.student;
      }

      if (this._clientRole === 'student' && this.isCloudOffline()) {
        throw new Error('ไม่สามารถเชื่อมต่อฐานข้อมูลกลาง (Supabase) ได้ กรุณาตรวจสอบอินเทอร์เน็ตแล้วกดลองเชื่อมต่อใหม่');
      }

      const db = this._readLocal();
      const student = db.students.find(
        (s) => s.email.toLowerCase() === idOrEmail || s.studentId.toLowerCase() === idOrEmail
      );
      if (!student || student.passwordHash !== passwordHash) {
        throw new Error('อีเมล/รหัสนักศึกษา หรือรหัสผ่านไม่ถูกต้อง');
      }
      return student;
    }

    async resetStudentPassword(input) {
      if (this._initPromise) await this._initPromise;
      const info = input || {};
      const email = String(info.email || '').trim().toLowerCase();
      const studentId = String(info.studentId || '').trim();
      const phone = normalizePhoneNumber(info.phone);
      const newPassword = String(info.newPassword || '');

      if (!isUniversityEmail(email, this.getAllowedDomains())) {
        const domainText = this.getAllowedDomains().map((d) => '@' + d).join(', ');
        throw new Error(`กรุณากรอกอีเมลมหาวิทยาลัยให้ถูกต้อง (${domainText})`);
      }
      if (!studentId || studentId.length < 5) {
        throw new Error('กรุณากรอกรหัสนักศึกษาให้ถูกต้อง');
      }
      if (!isValidPhoneNumber(phone)) {
        throw new Error('กรุณากรอกเบอร์โทรศัพท์ที่ลงทะเบียนให้ถูกต้อง (เช่น 0812345678)');
      }
      if (newPassword.length < 6) {
        throw new Error('รหัสผ่านใหม่ต้องมีความยาวอย่างน้อย 6 ตัวอักษร');
      }

      const newPasswordHash = sha256(newPassword);

      return await this._runMutation(async () => {
        if (this.useSupabase) {
          try {
            const rpcRes = await this._supaRpc('pkru_reset_student_password', {
              p_email: email,
              p_student_id: studentId,
              p_phone: phone,
              p_new_password_hash: newPasswordHash
            });
            if (rpcRes && rpcRes.ok === false) {
              throw new Error(rpcRes.error || 'ไม่พบข้อมูลนักศึกษาที่ตรงกัน');
            }
            if (rpcRes && rpcRes.ok === true) {
              if (this.db && Array.isArray(this.db.students)) {
                const target = this.db.students.find((s) => s.email.toLowerCase() === email && s.studentId === studentId);
                if (target) target.passwordHash = newPasswordHash;
              }
              return { ok: true };
            }
          } catch (rpcErr) {
            if (rpcErr && rpcErr.code !== '42883' && rpcErr.code !== 'PGRST202') {
              throw rpcErr;
            }
            const cleanEmail = email.replace(/[(),]/g, '');
            const cleanId = studentId.replace(/[(),]/g, '');
            const rows = await this._supaReq(
              `students?email=eq.${encodeURIComponent(cleanEmail)}&student_id=eq.${encodeURIComponent(cleanId)}&select=id,email,student_id,phone&limit=1`
            );
            const match = Array.isArray(rows) ? rows[0] : null;
            if (!match || !match.phone || normalizePhoneNumber(match.phone) !== phone) {
              throw new Error('ไม่พบข้อมูลนักศึกษาที่อีเมล รหัสนักศึกษา และเบอร์โทรศัพท์ตรงกัน');
            }
            await this._supaReq(`students?id=eq.${encodeURIComponent(match.id)}`, {
              method: 'PATCH',
              body: { password_hash: newPasswordHash }
            });
            if (this.db && Array.isArray(this.db.students)) {
              const target = this.db.students.find((s) => s.id === match.id);
              if (target) target.passwordHash = newPasswordHash;
            }
            return { ok: true };
          }
        }

        if (this._clientRole === 'student' && this.isCloudOffline()) {
          throw new Error('ไม่สามารถเชื่อมต่อฐานข้อมูลกลาง (Supabase) ได้ กรุณาตรวจสอบอินเทอร์เน็ตแล้วกดลองเชื่อมต่อใหม่');
        }

        if (this.useServer) {
          await this._api('POST', '/api/student/reset-password', {
            email,
            studentId,
            phone,
            newPasswordHash
          });
          return { ok: true };
        }

        const db = this._readLocal();
        const target = (db.students || []).find(
          (s) =>
            String(s.email || '').trim().toLowerCase() === email &&
            String(s.studentId || '').trim() === studentId &&
            s.phone &&
            normalizePhoneNumber(s.phone) === phone
        );
        if (!target) {
          throw new Error('ไม่พบข้อมูลนักศึกษาที่อีเมล รหัสนักศึกษา และเบอร์โทรศัพท์ตรงกัน');
        }
        target.passwordHash = newPasswordHash;
        this._writeLocal(db);
        return { ok: true };
      });
    }

    _getLocalOtpMap() {
      if (!this._localOtpResetMap) {
        this._localOtpResetMap = new Map();
      }
      return this._localOtpResetMap;
    }

    async requestPasswordResetOtp(phoneInput) {
      if (this._initPromise) await this._initPromise;
      const phone = normalizePhoneNumber(phoneInput);
      if (!/^0\d{9}$/.test(phone)) {
        throw new Error('กรุณากรอกเบอร์โทรศัพท์ 10 หลักให้ถูกต้อง (เช่น 0812345678)');
      }

      const genericMsg = 'หากเบอร์โทรศัพท์นี้ลงทะเบียนในระบบไว้ ระบบได้ส่งรหัส OTP 6 หลักทาง SMS แล้ว (มีอายุ 5 นาที)';

      if (this.useSupabase) {
        const supaCfg = this.supabaseConfig && this.supabaseConfig.url ? this.supabaseConfig : getConfiguredSupabase();
        const baseSupaUrl = String((supaCfg && supaCfg.url) || '').replace(/\/rest\/v1\/?$/i, '').replace(/\/+$/, '');
        const anonKey = String((supaCfg && supaCfg.anonKey) || '');
        const fnName = (window.APP_CONFIG && window.APP_CONFIG.OTP_EDGE_FUNCTION_NAME) || 'send-reset-otp';
        const fnUrl = `${baseSupaUrl}/functions/v1/${encodeURIComponent(fnName)}`;
        let resp;
        try {
          resp = await fetch(fnUrl, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              apikey: anonKey,
              Authorization: `Bearer ${anonKey}`
            },
            body: JSON.stringify({ phone })
          });
        } catch (_netErr) {
          throw new Error('ไม่สามารถเชื่อมต่อระบบส่ง OTP (Supabase Edge Function) ได้ กรุณาตรวจสอบอินเทอร์เน็ต');
        }

        const data = await resp.json().catch(() => ({}));
        if (resp.status === 404) {
          throw new Error('ยังไม่ได้ติดตั้ง Edge Function (send-reset-otp) บน Supabase กรุณา Deploy Edge Function ก่อนใช้งาน');
        }
        if (!resp.ok || (data && data.ok === false)) {
          const err = new Error((data && data.error) || `ไม่สามารถส่งรหัส OTP ได้ (${resp.status})`);
          if (data && data.cooldown_seconds) err.cooldownSeconds = Number(data.cooldown_seconds);
          throw err;
        }
        return {
          ok: true,
          message: (data && data.message) || genericMsg,
          cooldownSeconds: Number((data && data.cooldown_seconds) || 60),
          expiresInSeconds: Number((data && data.expires_in_seconds) || 300),
          demoOtp: ''
        };
      }

      if (this._clientRole === 'student' && this.isCloudOffline()) {
        throw new Error('ไม่สามารถเชื่อมต่อฐานข้อมูลกลาง (Supabase) ได้ กรุณาตรวจสอบอินเทอร์เน็ตแล้วกดลองเชื่อมต่อใหม่');
      }

      const now = Date.now();
      const otpMap = this._getLocalOtpMap();
      const existing = otpMap.get(phone);

      const windowStart = now - 15 * 60 * 1000;
      const history = existing && Array.isArray(existing.requestTimes)
        ? existing.requestTimes.filter((ts) => ts > windowStart)
        : [];

      if (history.length > 0) {
        const lastTs = history[history.length - 1];
        const elapsedSec = Math.floor((now - lastTs) / 1000);
        if (elapsedSec < 60) {
          const waitSec = 60 - elapsedSec;
          const err = new Error(`กรุณารอ ${waitSec} วินาทีก่อนขอรหัส OTP ใหม่อีกครั้ง`);
          err.cooldownSeconds = waitSec;
          throw err;
        }
      }

      if (history.length >= 3) {
        throw new Error('คุณขอรหัส OTP เกินจำนวนครั้งที่กำหนด กรุณารอสักครู่แล้วลองใหม่อีกครั้ง');
      }

      let matchedStudentId = null;
      if (this.useSupabase) {
        const allStus = await this._supaFetchAll('students?select=id,phone');
        const hit = (allStus || []).find((s) => normalizePhoneNumber(s.phone) === phone);
        if (hit) matchedStudentId = hit.id;
      } else {
        const db = this._readLocal();
        const hit = (db.students || []).find((s) => normalizePhoneNumber(s.phone) === phone);
        if (hit) matchedStudentId = hit.id;
      }

      const otpCode = String(Math.floor(100000 + Math.random() * 900000));
      const otpHash = sha256(otpCode);
      history.push(now);

      otpMap.set(phone, {
        studentId: matchedStudentId,
        otpHash,
        resetTokenHash: null,
        attempts: 0,
        expiresAt: now + 5 * 60 * 1000,
        verifiedAt: null,
        usedAt: null,
        requestTimes: history
      });

      return {
        ok: true,
        message: genericMsg,
        cooldownSeconds: 60,
        expiresInSeconds: 300,
        demoOtp: matchedStudentId ? otpCode : ''
      };
    }

    async verifyPasswordResetOtp(phoneInput, otpInput) {
      if (this._initPromise) await this._initPromise;
      const phone = normalizePhoneNumber(phoneInput);
      const otp = String(otpInput || '').replace(/\D+/g, '');
      if (!/^0\d{9}$/.test(phone) || !/^\d{6}$/.test(otp)) {
        throw new Error('กรุณากรอกรหัส OTP 6 หลักให้ถูกต้อง');
      }

      if (this.useSupabase) {
        try {
          const rpcRes = await this._supaRpc('pkru_verify_password_otp', {
            p_phone: phone,
            p_otp: otp
          });
          if (rpcRes && rpcRes.ok === false) {
            throw new Error(rpcRes.error || 'รหัส OTP ไม่ถูกต้องหรือหมดอายุแล้ว');
          }
          if (rpcRes && rpcRes.ok === true && rpcRes.reset_token) {
            return { ok: true, resetToken: rpcRes.reset_token };
          }
        } catch (rpcErr) {
          if (rpcErr && !rpcErr.rpcMissing && rpcErr.code !== '42883' && rpcErr.code !== 'PGRST202' && rpcErr.status !== 404) {
            throw rpcErr;
          }
        }
      }

      const now = Date.now();
      const otpMap = this._getLocalOtpMap();
      const entry = otpMap.get(phone);

      if (!entry || entry.usedAt || entry.verifiedAt || entry.expiresAt <= now || entry.attempts >= 5) {
        throw new Error('รหัส OTP ไม่ถูกต้องหรือหมดอายุแล้ว');
      }

      if (sha256(otp) !== entry.otpHash || !entry.studentId) {
        entry.attempts += 1;
        if (entry.attempts >= 5) {
          entry.usedAt = now;
        }
        throw new Error('รหัส OTP ไม่ถูกต้องหรือหมดอายุแล้ว');
      }

      const resetToken = `${sha256(`${phone}:${now}:${Math.random()}`)}`.slice(0, 48);
      entry.verifiedAt = now;
      entry.resetTokenHash = sha256(resetToken);
      entry.expiresAt = Math.max(entry.expiresAt, now + 5 * 60 * 1000);

      return { ok: true, resetToken };
    }

    async completePasswordResetWithOtp(input) {
      if (this._initPromise) await this._initPromise;
      const info = input || {};
      const phone = normalizePhoneNumber(info.phone);
      const resetToken = String(info.resetToken || '').trim();
      const newPassword = String(info.newPassword || '');

      if (!/^0\d{9}$/.test(phone) || !resetToken) {
        throw new Error('สิทธิ์การรีเซ็ตรหัสผ่านไม่ถูกต้องหรือหมดอายุแล้ว');
      }
      if (newPassword.length < 6) {
        throw new Error('รหัสผ่านใหม่ต้องมีความยาวอย่างน้อย 6 ตัวอักษร');
      }
      const newPasswordHash = sha256(newPassword);

      return await this._runMutation(async () => {
        if (this.useSupabase) {
          try {
            const rpcRes = await this._supaRpc('pkru_complete_password_reset_otp', {
              p_phone: phone,
              p_reset_token: resetToken,
              p_new_password_hash: newPasswordHash
            });
            if (rpcRes && rpcRes.ok === false) {
              throw new Error(rpcRes.error || 'รหัส OTP ถูกใช้งานไปแล้วหรือหมดอายุ กรุณาขอรหัสใหม่อีกครั้ง');
            }
            if (rpcRes && rpcRes.ok === true) {
              return { ok: true };
            }
          } catch (rpcErr) {
            if (rpcErr && !rpcErr.rpcMissing && rpcErr.code !== '42883' && rpcErr.code !== 'PGRST202' && rpcErr.status !== 404) {
              throw rpcErr;
            }
          }
        }

        const now = Date.now();
        const otpMap = this._getLocalOtpMap();
        const entry = otpMap.get(phone);
        if (
          !entry ||
          !entry.studentId ||
          !entry.verifiedAt ||
          entry.usedAt ||
          entry.expiresAt <= now ||
          entry.resetTokenHash !== sha256(resetToken)
        ) {
          throw new Error('รหัส OTP ถูกใช้งานไปแล้วหรือหมดอายุ กรุณาขอรหัสใหม่อีกครั้ง');
        }

        entry.usedAt = now;

        if (this.useSupabase) {
          await this._supaReq(`students?id=eq.${encodeURIComponent(entry.studentId)}`, {
            method: 'PATCH',
            body: { password_hash: newPasswordHash }
          });
          if (this.db && Array.isArray(this.db.students)) {
            const target = this.db.students.find((s) => s.id === entry.studentId);
            if (target) target.passwordHash = newPasswordHash;
          }
          return { ok: true };
        }

        const db = this._readLocal();
        const target = (db.students || []).find((s) => s.id === entry.studentId);
        if (!target) {
          throw new Error('ไม่พบบัญชีนักศึกษาในระบบ');
        }
        target.passwordHash = newPasswordHash;
        this._writeLocal(db);
        return { ok: true };
      });
    }

    async updateStudentProfile(studentInternalId, updates) {
      if (this._initPromise) await this._initPromise;
      const fullName = String(updates.fullName || '').trim();
      const phone = normalizePhoneNumber(updates.phone);
      const faculty = String(updates.faculty || '').trim();
      const major = String(updates.major || '').trim();
      const year = String(updates.year || '').trim();
      const avatar = updates.avatar;

      if (!fullName || !faculty || !major) {
        throw new Error('กรุณากรอกข้อมูลส่วนตัวให้ครบถ้วน');
      }
      if (!isValidPhoneNumber(phone)) {
        throw new Error('กรุณากรอกเบอร์โทรศัพท์ให้ถูกต้อง (ตัวเลข 9-10 หลัก ขึ้นต้นด้วย 0 เช่น 0812345678)');
      }
      if (!isValidProfileImage(avatar)) {
        throw new Error('ต้องมีรูปโปรไฟล์เสมอ ไม่สามารถลบรูปโปรไฟล์ออกได้');
      }

      return await this._runMutation(async () => {
        if (this.useSupabase) {
          const finalAvatar = await this._uploadAvatarToSupabaseStorage(studentInternalId, avatar);
          const rows = await this._supaReq(`students?id=eq.${encodeURIComponent(studentInternalId)}`, {
            method: 'PATCH',
            prefer: 'return=representation',
            body: {
              full_name: fullName,
              phone,
              faculty,
              major,
              year: year || '1',
              avatar: finalAvatar
            }
          });
          if (!Array.isArray(rows) || !rows.length) {
            throw new Error('ไม่พบข้อมูลนักศึกษา');
          }
          const updated = mapRowToStudent(rows[0]);
          if (updated.avatar) {
            this._avatarCache.set(updated.id, updated.avatar);
          }
          await this._supaFetchDb();
          return updated;
        }

        if (this.useServer) {
          const res = await this._api('PUT', '/api/student/profile', {
            id: studentInternalId,
            fullName,
            phone,
            faculty,
            major,
            year,
            avatar
          });
          return res.student;
        }

        if (this._clientRole === 'student' && this.isCloudOffline()) {
          throw new Error('ไม่สามารถเชื่อมต่อฐานข้อมูลกลาง (Supabase) ได้ กรุณาตรวจสอบอินเทอร์เน็ตแล้วกดลองเชื่อมต่อใหม่');
        }

        const db = this._readLocal();
        const idx = db.students.findIndex((s) => s.id === studentInternalId);
        if (idx === -1) throw new Error('ไม่พบข้อมูลนักศึกษา');
        db.students[idx] = {
          ...db.students[idx],
          fullName,
          phone,
          faculty,
          major,
          year: year || db.students[idx].year,
          avatar: avatar || db.students[idx].avatar || ''
        };
        this._writeLocal(db);
        return db.students[idx];
      });
    }

    async submitProfileChangeRequest(studentInternalId, input) {
      if (this._initPromise) await this._initPromise;
      const info = input || {};
      const reason = String(info.reason || '').trim();
      const rawEmail = String(info.requestedEmail || '').trim().toLowerCase();
      const rawStuId = String(info.requestedStudentId || '').trim();

      if (!reason) {
        throw new Error('กรุณาระบุเหตุผลในการขอแก้ไขข้อมูล (บังคับกรอก)');
      }

      const curStu = (this.db && Array.isArray(this.db.students) ? this.db.students : []).find((s) => s.id === studentInternalId);
      if (!curStu) {
        throw new Error('ไม่พบข้อมูลนักศึกษา');
      }

      const requestedEmail = rawEmail || curStu.email.toLowerCase();
      const requestedStudentId = rawStuId || curStu.studentId;

      if (!isUniversityEmail(requestedEmail, this.getAllowedDomains())) {
        const domainText = this.getAllowedDomains().map((d) => '@' + d).join(', ');
        throw new Error(`บังคับใช้อีเมลมหาวิทยาลัยเท่านั้น (${domainText})`);
      }
      if (!requestedStudentId || requestedStudentId.length < 5) {
        throw new Error('กรุณากรอกรหัสนักศึกษาให้ถูกต้อง (อย่างน้อย 5 ตัวอักษร)');
      }
      if (requestedEmail === curStu.email.toLowerCase() && requestedStudentId === curStu.studentId) {
        throw new Error('กรุณาระบุอีเมลมหาวิทยาลัยหรือรหัสนักศึกษาใหม่ที่แตกต่างจากเดิมอย่างน้อย 1 รายการ');
      }

      return await this._runMutation(async () => {
        if (this.useSupabase) {
          const reqId = generateId('preq');
          try {
            const rpcRes = await this._supaRpc('pkru_submit_profile_request', {
              p_req_id: reqId,
              p_student_id: studentInternalId,
              p_requested_email: requestedEmail,
              p_requested_student_id: requestedStudentId,
              p_reason: reason
            });
            if (rpcRes && rpcRes.ok === false) {
              throw new Error(rpcRes.error || 'ไม่สามารถส่งคำขอแก้ไขข้อมูลได้');
            }
            if (rpcRes && rpcRes.ok === true) {
              await this._supaFetchDb();
              return (this.db.profileRequests || []).find((pq) => pq.id === reqId) || { id: reqId, status: 'pending' };
            }
          } catch (rpcErr) {
            if (rpcErr && rpcErr.code !== '42883' && rpcErr.code !== 'PGRST202') {
              throw rpcErr;
            }
            const cleanQEmail = requestedEmail.replace(/[(),]/g, '');
            const cleanQId = requestedStudentId.replace(/[(),]/g, '');
            const dupRows = await this._supaReq(
              `students?or=(email.eq.${encodeURIComponent(cleanQEmail)},student_id.eq.${encodeURIComponent(cleanQId)})&select=id,email,student_id&limit=10`
            );
            const dups = (Array.isArray(dupRows) ? dupRows : []).filter((r) => r.id !== studentInternalId);
            if (dups.some((r) => String(r.email || '').toLowerCase() === requestedEmail)) {
              throw new Error('อีเมลมหาวิทยาลัยใหม่นี้มีผู้ใช้งานอื่นในระบบแล้ว');
            }
            if (dups.some((r) => String(r.student_id || '') === requestedStudentId)) {
              throw new Error('รหัสนักศึกษาใหม่นี้มีผู้ใช้งานอื่นในระบบแล้ว');
            }
            const pendingExisting = await this._supaReq(
              `profile_requests?student_id=eq.${encodeURIComponent(studentInternalId)}&status=eq.pending&select=id&limit=1`
            ).catch((e) => {
              if (e && (e.code === 'PGRST205' || /profile_requests/i.test(String(e.message || '')))) {
                throw new Error('กรุณารันไฟล์ supabase-setup.sql ล่าสุดใน Supabase SQL Editor เพื่อเปิดใช้งานระบบคำขอแก้ไขข้อมูล');
              }
              throw e;
            });
            if (Array.isArray(pendingExisting) && pendingExisting.length) {
              throw new Error('คุณมีคำขอแก้ไขข้อมูลที่รอแอดมินพิจารณาอยู่แล้ว');
            }
            const reqObj = {
              id: reqId,
              studentId: studentInternalId,
              currentEmail: curStu.email,
              currentStudentId: curStu.studentId,
              requestedEmail,
              requestedStudentId,
              reason,
              status: 'pending',
              adminNote: '',
              reviewedAt: '',
              createdAt: new Date().toISOString()
            };
            await this._supaReq('profile_requests', {
              method: 'POST',
              prefer: 'return=representation',
              body: mapProfileRequestToRow(reqObj)
            });
            await this._supaFetchDb();
            return reqObj;
          }
        }

        if (this._clientRole === 'student' && this.isCloudOffline()) {
          throw new Error('ไม่สามารถเชื่อมต่อฐานข้อมูลกลาง (Supabase) ได้ กรุณาตรวจสอบอินเทอร์เน็ตแล้วกดลองเชื่อมต่อใหม่');
        }

        if (this.useServer) {
          const res = await this._api('POST', '/api/student/profile-request', {
            studentId: studentInternalId,
            requestedEmail,
            requestedStudentId,
            reason
          });
          return res.request;
        }

        const db = this._readLocal();
        if (!Array.isArray(db.profileRequests)) db.profileRequests = [];
        if (db.profileRequests.some((pq) => pq.studentId === studentInternalId && pq.status === 'pending')) {
          throw new Error('คุณมีคำขอแก้ไขข้อมูลที่รอแอดมินพิจารณาอยู่แล้ว');
        }
        const otherStudents = (db.students || []).filter((s) => s.id !== studentInternalId);
        if (requestedEmail !== curStu.email.toLowerCase() && otherStudents.some((s) => s.email.toLowerCase() === requestedEmail)) {
          throw new Error('อีเมลมหาวิทยาลัยใหม่นี้มีผู้ใช้งานอื่นในระบบแล้ว');
        }
        if (requestedStudentId !== curStu.studentId && otherStudents.some((s) => s.studentId === requestedStudentId)) {
          throw new Error('รหัสนักศึกษาใหม่นี้มีผู้ใช้งานอื่นในระบบแล้ว');
        }
        const reqObj = {
          id: generateId('preq'),
          studentId: studentInternalId,
          currentEmail: curStu.email,
          currentStudentId: curStu.studentId,
          requestedEmail,
          requestedStudentId,
          reason,
          status: 'pending',
          adminNote: '',
          reviewedAt: '',
          createdAt: new Date().toISOString()
        };
        db.profileRequests.unshift(reqObj);
        this._writeLocal(db);
        return reqObj;
      });
    }

    async cancelProfileChangeRequest(studentInternalId, requestId) {
      if (this._initPromise) await this._initPromise;
      return await this._runMutation(async () => {
        if (this.useSupabase) {
          await this._supaReq(
            `profile_requests?id=eq.${encodeURIComponent(requestId)}&student_id=eq.${encodeURIComponent(studentInternalId)}&status=eq.pending`,
            { method: 'DELETE' }
          );
          await this._supaFetchDb();
          return;
        }
        if (this._clientRole === 'student' && this.isCloudOffline()) {
          throw new Error('ไม่สามารถเชื่อมต่อฐานข้อมูลกลาง (Supabase) ได้ กรุณาตรวจสอบอินเทอร์เน็ตแล้วกดลองเชื่อมต่อใหม่');
        }
        if (this.useServer) {
          await this._api('POST', '/api/student/profile-request/cancel', {
            studentId: studentInternalId,
            requestId
          });
          return;
        }
        const db = this._readLocal();
        db.profileRequests = (db.profileRequests || []).filter(
          (pq) => !(pq.id === requestId && pq.studentId === studentInternalId && pq.status === 'pending')
        );
        this._writeLocal(db);
      });
    }

    async reviewProfileChangeRequest(requestId, decision, adminNote) {
      if (this._initPromise) await this._initPromise;
      const dec = decision === 'approved' ? 'approved' : (decision === 'rejected' ? 'rejected' : '');
      if (!dec) throw new Error('ผลการพิจารณาไม่ถูกต้อง');
      const note = String(adminNote || '').trim();

      return await this._runMutation(async () => {
        if (this.useSupabase) {
          try {
            const rpcRes = await this._supaRpc('pkru_review_profile_request', {
              p_req_id: requestId,
              p_decision: dec,
              p_admin_note: note
            });
            if (rpcRes && rpcRes.ok === false) {
              throw new Error(rpcRes.error || 'ไม่สามารถพิจารณาคำขอได้');
            }
            if (rpcRes && rpcRes.ok === true) {
              await this._supaFetchDb();
              return;
            }
          } catch (rpcErr) {
            if (rpcErr && rpcErr.code !== '42883' && rpcErr.code !== 'PGRST202') {
              throw rpcErr;
            }
            const reqRows = await this._supaReq(`profile_requests?id=eq.${encodeURIComponent(requestId)}&select=*&limit=1`);
            if (!Array.isArray(reqRows) || !reqRows.length) throw new Error('ไม่พบคำขอแก้ไขข้อมูลนี้');
            const pq = mapRowToProfileRequest(reqRows[0]);
            if (pq.status !== 'pending') throw new Error('คำขอนี้ถูกพิจารณาไปแล้ว');
            if (dec === 'approved') {
              const newEmail = (pq.requestedEmail || pq.currentEmail).toLowerCase();
              const newStuId = pq.requestedStudentId || pq.currentStudentId;
              const dupRows = await this._supaReq(
                `students?or=(email.eq.${encodeURIComponent(newEmail.replace(/[(),]/g, ''))},student_id.eq.${encodeURIComponent(newStuId.replace(/[(),]/g, ''))})&select=id,email,student_id&limit=10`
              );
              const dups = (Array.isArray(dupRows) ? dupRows : []).filter((r) => r.id !== pq.studentId);
              if (dups.some((r) => String(r.email || '').toLowerCase() === newEmail)) {
                throw new Error('อีเมลมหาวิทยาลัยใหม่นี้มีผู้ใช้งานอื่นในระบบแล้ว');
              }
              if (dups.some((r) => String(r.student_id || '') === newStuId)) {
                throw new Error('รหัสนักศึกษาใหม่นี้มีผู้ใช้งานอื่นในระบบแล้ว');
              }
              await this._supaReq(`students?id=eq.${encodeURIComponent(pq.studentId)}`, {
                method: 'PATCH',
                body: { email: newEmail, student_id: newStuId }
              });
              await this._supaReq(`records?student_id=eq.${encodeURIComponent(pq.studentId)}`, {
                method: 'PATCH',
                body: { applicant_email: newEmail, applicant_student_id: newStuId }
              }).catch(() => null);
            }
            await this._supaReq(`profile_requests?id=eq.${encodeURIComponent(requestId)}`, {
              method: 'PATCH',
              body: { status: dec, admin_note: note, reviewed_at: new Date().toISOString() }
            });
            await this._supaFetchDb();
            return;
          }
        }

        if (this.useServer) {
          await this._api('POST', '/api/admin/profile-requests/review', {
            requestId,
            decision: dec,
            adminNote: note
          });
          return;
        }

        const db = this._readLocal();
        if (!Array.isArray(db.profileRequests)) db.profileRequests = [];
        const pq = db.profileRequests.find((x) => x.id === requestId);
        if (!pq) throw new Error('ไม่พบคำขอแก้ไขข้อมูลนี้');
        if (pq.status !== 'pending') throw new Error('คำขอนี้ถูกพิจารณาไปแล้ว');

        if (dec === 'approved') {
          const stu = (db.students || []).find((s) => s.id === pq.studentId);
          if (!stu) throw new Error('ไม่พบข้อมูลนักศึกษาเจ้าของคำขอ');
          const newEmail = (pq.requestedEmail || stu.email).toLowerCase();
          const newStuId = pq.requestedStudentId || stu.studentId;
          const others = (db.students || []).filter((s) => s.id !== stu.id);
          if (others.some((s) => s.email.toLowerCase() === newEmail)) {
            throw new Error('อีเมลมหาวิทยาลัยใหม่นี้มีผู้ใช้งานอื่นในระบบแล้ว');
          }
          if (others.some((s) => s.studentId === newStuId)) {
            throw new Error('รหัสนักศึกษาใหม่นี้มีผู้ใช้งานอื่นในระบบแล้ว');
          }
          stu.email = newEmail;
          stu.studentId = newStuId;
          (db.records || []).forEach((r) => {
            if (r.studentId === stu.id) {
              r.applicantEmail = newEmail;
              r.applicantStudentId = newStuId;
            }
          });
        }
        pq.status = dec;
        pq.adminNote = note;
        pq.reviewedAt = new Date().toISOString();
        this._writeLocal(db);
      });
    }

    async joinActivity(studentInternalId, activityId, applicantInfo) {
      if (this._initPromise) await this._initPromise;
      const info = applicantInfo || {};
      const appPhone = normalizePhoneNumber(info.applicantPhone !== undefined ? info.applicantPhone : info.phone);
      const appStuId = String(info.applicantStudentId || '').trim();
      const appName = String(info.applicantName || '').trim();
      const appEmail = String(info.applicantEmail || '').trim().toLowerCase();
      const appFaculty = String(info.applicantFaculty || '').trim();
      const appMajor = String(info.applicantMajor || '').trim();
      const appYear = String(info.applicantYear || '').trim();
      const appNote = String(info.applicantNote || '').trim();

      if (!appStuId || !appName || !appFaculty || !appMajor) {
        throw new Error('กรุณากรอกข้อมูลนักศึกษา (รหัสนักศึกษา ชื่อ-นามสกุล คณะ และสาขาวิชา) ให้ครบถ้วนก่อนสมัครกิจกรรม');
      }
      if (!isValidPhoneNumber(appPhone)) {
        throw new Error('กรุณากรอกเบอร์โทรศัพท์ที่ถูกต้องก่อนสมัครกิจกรรม (ตัวเลข 9-10 หลัก ขึ้นต้นด้วย 0 เช่น 0812345678)');
      }

      return await this._runMutation(async () => {
        if (this.useSupabase) {
          const cachedStu = (this.db && Array.isArray(this.db.students) ? this.db.students : []).find((s) => s.id === studentInternalId);
          const cachedAct = (this.db && Array.isArray(this.db.activities) ? this.db.activities : []).find((a) => a.id === activityId);
          const curSettings = (this.db && this.db.settings) || {};
          const semTerm = (cachedAct && cachedAct.semesterTerm) || curSettings.semesterTerm || inferSemesterFromDate(cachedAct && cachedAct.date).semesterTerm;
          const acadYear = (cachedAct && cachedAct.academicYear) || curSettings.academicYear || inferSemesterFromDate(cachedAct && cachedAct.date).academicYear;
          const termLabel = cachedAct ? getActivityTermLabel(cachedAct, curSettings) : formatSemesterLabel(semTerm, acadYear, '');
          const recordId = generateId('rec');

          try {
            const rpcRes = await this._supaRpc('pkru_join_activity', {
              p_record_id: recordId,
              p_student_id: studentInternalId,
              p_activity_id: activityId,
              p_app_stu_id: appStuId,
              p_app_name: appName,
              p_app_phone: appPhone,
              p_app_email: appEmail || (cachedStu ? cachedStu.email : ''),
              p_app_faculty: appFaculty,
              p_app_major: appMajor,
              p_app_year: appYear || (cachedStu ? cachedStu.year : ''),
              p_app_note: appNote,
              p_sem_term: semTerm,
              p_acad_year: acadYear,
              p_term_label: termLabel
            });
            if (rpcRes && rpcRes.ok === false) {
              if (rpcRes.banned) {
                const mappedStu = rpcRes.student ? mapRowToStudent(rpcRes.student) : cachedStu;
                const err = new Error(getStudentBanMessage(mappedStu || { isBanned: true }));
                err.banned = true;
                throw err;
              }
              throw new Error(rpcRes.error || 'ไม่สามารถสมัครเข้าร่วมกิจกรรมได้');
            }
            if (rpcRes && rpcRes.ok) {
              const createdRec = mapRowToRecord(rpcRes.record || {});
              await this._supaFetchDb();
              return createdRec;
            }
          } catch (rpcErr) {
            if (!rpcErr || !rpcErr.rpcMissing) {
              throw rpcErr;
            }
          }

          // Fallback REST เมื่อฐานข้อมูลยังไม่ได้รัน RPC ใน supabase-setup.sql
          const db = await this._supaFetchDb();
          const stu = db.students.find((s) => s.id === studentInternalId);
          if (!stu) throw new Error('ไม่พบข้อมูลนักศึกษา');
          if (stu.isBanned) {
            const err = new Error(getStudentBanMessage(stu));
            err.banned = true;
            throw err;
          }
          const activity = db.activities.find((a) => a.id === activityId);
          if (!activity) throw new Error('ไม่พบกิจกรรมที่เลือก');
          if (activity.status !== 'open') {
            throw new Error(activity.autoClosedFull ? 'กิจกรรมนี้มีผู้สมัครครบจำนวนและปิดรับสมัครแล้ว' : 'กิจกรรมนี้ปิดรับสมัครแล้ว');
          }
          const existing = db.records.find(
            (r) => r.studentId === studentInternalId && r.activityId === activityId && r.status !== 'rejected'
          );
          if (existing) throw new Error('คุณได้ลงทะเบียนเข้าร่วมกิจกรรมนี้แล้ว');
          const currentCount = db.records.filter(
            (r) => r.activityId === activityId && r.status !== 'rejected'
          ).length;
          if (activity.maxParticipants > 0 && currentCount >= activity.maxParticipants) {
            throw new Error('กิจกรรมนี้มีผู้สมัครเต็มจำนวนแล้ว');
          }

          const record = {
            id: recordId,
            studentId: studentInternalId,
            activityId: activity.id,
            title: activity.title,
            category: activity.category,
            date: activity.date,
            hours: roundHours(activity.hours),
            status: 'pending',
            note: 'สมัครเข้าร่วมกิจกรรมแล้ว รอแอดมินอนุมัติ',
            applicantStudentId: appStuId,
            applicantName: appName,
            applicantPhone: appPhone,
            applicantEmail: appEmail || stu.email,
            applicantFaculty: appFaculty,
            applicantMajor: appMajor,
            applicantYear: appYear || stu.year,
            applicantNote: appNote,
            semesterTerm: activity.semesterTerm || (db.settings && db.settings.semesterTerm) || inferSemesterFromDate(activity.date).semesterTerm,
            academicYear: activity.academicYear || (db.settings && db.settings.academicYear) || inferSemesterFromDate(activity.date).academicYear,
            termLabel: getActivityTermLabel(activity, db.settings),
            termArchived: false,
            archivedAt: '',
            archivedTermLabel: '',
            updatedBy: 'student',
            createdAt: new Date().toISOString()
          };

          try {
            await this._supaReq('records', {
              method: 'POST',
              prefer: 'return=representation',
              body: mapRecordToRow(record)
            });
          } catch (postErr) {
            if (postErr && postErr.code === '23505') {
              throw new Error('คุณได้ลงทะเบียนเข้าร่วมกิจกรรมนี้แล้ว');
            }
            throw postErr;
          }

          if (activity.maxParticipants > 0) {
            const seatRows = await this._supaReq(
              `records?activity_id=eq.${encodeURIComponent(activity.id)}&status=neq.rejected&select=id,created_at&order=created_at.asc,id.asc`
            );
            if (Array.isArray(seatRows)) {
              const myIdx = seatRows.findIndex((r) => r && r.id === record.id);
              if (myIdx !== -1 && myIdx >= activity.maxParticipants) {
                await this._supaReq(`records?id=eq.${encodeURIComponent(record.id)}`, {
                  method: 'DELETE'
                }).catch(() => null);
                await this._supaFetchDb();
                throw new Error('กิจกรรมนี้มีผู้สมัครเต็มจำนวนแล้ว');
              }
            }
          }

          await this._supaReq(`students?id=eq.${encodeURIComponent(studentInternalId)}`, {
            method: 'PATCH',
            body: { phone: appPhone }
          });
          db.records.unshift(record);
          await this._supaSyncDerived(db, [activity.id], []);
          await this._supaFetchDb();
          return record;
        }

        if (this.useServer) {
          const res = await this._api('POST', '/api/student/join', {
            studentId: studentInternalId,
            activityId,
            applicantStudentId: appStuId,
            applicantName: appName,
            applicantPhone: appPhone,
            applicantEmail: appEmail,
            applicantFaculty: appFaculty,
            applicantMajor: appMajor,
            applicantYear: appYear,
            applicantNote: appNote
          });
          return res.record;
        }

        if (this._clientRole === 'student' && this.isCloudOffline()) {
          throw new Error('ไม่สามารถเชื่อมต่อฐานข้อมูลกลาง (Supabase) ได้ กรุณาตรวจสอบอินเทอร์เน็ตแล้วกดลองเชื่อมต่อใหม่');
        }

        const db = this._readLocal();
        const stu = db.students.find((s) => s.id === studentInternalId);
        if (!stu) throw new Error('ไม่พบข้อมูลนักศึกษา');
        if (stu.isBanned) {
          const err = new Error(getStudentBanMessage(stu));
          err.banned = true;
          throw err;
        }
        const activity = db.activities.find((a) => a.id === activityId);
        if (!activity) throw new Error('ไม่พบกิจกรรมที่เลือก');
        if (activity.status !== 'open') {
          throw new Error(activity.autoClosedFull ? 'กิจกรรมนี้มีผู้สมัครครบจำนวนและปิดรับสมัครแล้ว' : 'กิจกรรมนี้ปิดรับสมัครแล้ว');
        }

        const existing = db.records.find(
          (r) => r.studentId === studentInternalId && r.activityId === activityId && r.status !== 'rejected'
        );
        if (existing) throw new Error('คุณได้ลงทะเบียนเข้าร่วมกิจกรรมนี้แล้ว');

        const currentCount = db.records.filter(
          (r) => r.activityId === activityId && r.status !== 'rejected'
        ).length;
        if (activity.maxParticipants > 0 && currentCount >= activity.maxParticipants) {
          throw new Error('กิจกรรมนี้มีผู้สมัครเต็มจำนวนแล้ว');
        }

        stu.phone = appPhone;

        const record = {
          id: generateId('rec'),
          studentId: studentInternalId,
          activityId: activity.id,
          title: activity.title,
          category: activity.category,
          date: activity.date,
          hours: roundHours(activity.hours),
          status: 'pending',
          note: 'สมัครเข้าร่วมกิจกรรมแล้ว รอแอดมินอนุมัติ',
          applicantStudentId: appStuId,
          applicantName: appName,
          applicantPhone: appPhone,
          applicantEmail: appEmail || stu.email,
          applicantFaculty: appFaculty,
          applicantMajor: appMajor,
          applicantYear: appYear || stu.year,
          applicantNote: appNote,
          semesterTerm: activity.semesterTerm || (db.settings && db.settings.semesterTerm) || inferSemesterFromDate(activity.date).semesterTerm,
          academicYear: activity.academicYear || (db.settings && db.settings.academicYear) || inferSemesterFromDate(activity.date).academicYear,
          termLabel: getActivityTermLabel(activity, db.settings),
          updatedBy: 'student',
          createdAt: new Date().toISOString()
        };
        db.records.push(record);
        syncActivityCapacityStatuses(db);
        this._writeLocal(db);
        return record;
      });
    }

    async cancelActivityRegistration(studentInternalId, recordId) {
      if (this._initPromise) await this._initPromise;
      return await this._runMutation(async () => {
        if (this.useSupabase) {
          try {
            const rpcRes = await this._supaRpc('pkru_cancel_registration', {
              p_student_id: studentInternalId,
              p_record_id: recordId
            });
            if (rpcRes && rpcRes.ok === false) {
              throw new Error(rpcRes.error || 'ไม่สามารถยกเลิกรายการได้');
            }
            if (rpcRes && rpcRes.ok) {
              await this._supaFetchDb();
              return true;
            }
          } catch (rpcErr) {
            if (!rpcErr || !rpcErr.rpcMissing) {
              throw rpcErr;
            }
          }

          const db = await this._supaFetchDb();
          const target = db.records.find(
            (r) => r.id === recordId && r.studentId === studentInternalId
          );
          if (!target) throw new Error('ไม่พบรายการลงทะเบียน');
          const cancelCheck = canStudentCancelRecord(target, db.activities);
          if (!cancelCheck.allowed) {
            throw new Error(cancelCheck.reason);
          }
          await this._supaReq(`records?id=eq.${encodeURIComponent(recordId)}&student_id=eq.${encodeURIComponent(studentInternalId)}`, {
            method: 'DELETE'
          });
          db.records = db.records.filter((r) => r.id !== recordId);
          await this._supaSyncDerived(db, target.activityId ? [target.activityId] : [], [studentInternalId]);
          await this._supaFetchDb();
          return true;
        }

        if (this.useServer) {
          await this._api('POST', '/api/student/cancel', {
            studentId: studentInternalId,
            recordId
          });
          return true;
        }

        if (this._clientRole === 'student' && this.isCloudOffline()) {
          throw new Error('ไม่สามารถเชื่อมต่อฐานข้อมูลกลาง (Supabase) ได้ กรุณาตรวจสอบอินเทอร์เน็ตแล้วกดลองเชื่อมต่อใหม่');
        }

        const db = this._readLocal();
        const idx = db.records.findIndex(
          (r) => r.id === recordId && r.studentId === studentInternalId
        );
        if (idx === -1) throw new Error('ไม่พบรายการลงทะเบียน');
        const cancelCheck = canStudentCancelRecord(db.records[idx], db.activities);
        if (!cancelCheck.allowed) {
          throw new Error(cancelCheck.reason);
        }
        db.records.splice(idx, 1);
        syncActivityCapacityStatuses(db);
        syncStudentCollectedHours(db);
        this._writeLocal(db);
        return true;
      });
    }

    // =========================================================
    // ระบบแอดมินแยกส่วน: เข้าสู่ระบบ / กิจกรรม / ชั่วโมงที่ได้รับ / แก้ไขชั่วโมงรายบุคคล
    // =========================================================

    async loginAdmin(password) {
      if (this._initPromise) {
        await this._initPromise;
      }
      const passwordHash = sha256(String(password || ''));
      if (!password) {
        throw new Error('กรุณากรอกรหัสผ่านผู้ดูแลระบบ');
      }

      if (this.useSupabase) {
        let settings;
        if (this.db) {
          const settingsRows = await this._supaReq('app_settings?id=eq.main&select=*', { timeoutMs: 12000 });
          const seed = createSeedDatabase();
          settings = Array.isArray(settingsRows) && settingsRows.length
            ? mapRowToSettings(settingsRows[0], seed)
            : (this.db.settings || seed.settings);
          this.db.settings = settings;
        } else {
          const db = await this._supaFetchDb({ timeoutMs: 15000 });
          settings = db.settings;
        }
        if (passwordHash !== settings.adminPasswordHash) {
          throw new Error('รหัสผ่านผู้ดูแลระบบไม่ถูกต้อง');
        }
        return {
          username: settings.adminUsername,
          displayName: settings.adminDisplayName
        };
      }

      if (this.useServer) {
        const res = await this._api('POST', '/api/admin/login', {
          passwordHash
        });
        return res.admin;
      }

      const db = this._readLocal();
      this.db = db;
      if (passwordHash !== db.settings.adminPasswordHash) {
        throw new Error('รหัสผ่านผู้ดูแลระบบไม่ถูกต้อง');
      }
      return {
        username: db.settings.adminUsername,
        displayName: db.settings.adminDisplayName
      };
    }

    async saveActivity(activityInput) {
      const title = String(activityInput.title || '').trim();
      const location = String(activityInput.location || '').trim();
      const hours = roundHours(activityInput.hours);
      const maxParticipants = parseInt(activityInput.maxParticipants || 0, 10) || 0;
      if (!title) throw new Error('กรุณาระบุชื่อกิจกรรม');
      if (!location) throw new Error('กรุณาระบุสถานที่จัดกิจกรรม');
      if (hours <= 0) throw new Error('จำนวนชั่วโมงที่ได้รับต้องมากกว่า 0');

      const curSettings = (this.db && this.db.settings) || {};
      const actSemTerm = String(activityInput.semesterTerm || curSettings.semesterTerm || inferSemesterFromDate(activityInput.date).semesterTerm).trim();
      const actAcadYear = String(activityInput.academicYear || curSettings.academicYear || inferSemesterFromDate(activityInput.date).academicYear).trim();
      if (actSemTerm !== '1' && actSemTerm !== '2') {
        throw new Error('กรุณาเลือกภาคเรียน (เทอม 1 หรือ เทอม 2)');
      }
      if (!/^\d{4}$/.test(actAcadYear)) {
        throw new Error('กรุณาระบุปีการศึกษาเป็นตัวเลข พ.ศ. 4 หลัก (เช่น 2569)');
      }

      const payload = {
        id: activityInput.id || null,
        title,
        category: activityInput.category || CFG.ACTIVITY_CATEGORIES[0],
        date: activityInput.date || todayIso(),
        time: String(activityInput.time || '').trim() || '09:00 - 12:00 น.',
        location,
        hours,
        maxParticipants: Math.max(0, maxParticipants),
        status: activityInput.status || 'open',
        semesterTerm: actSemTerm,
        academicYear: actAcadYear,
        termLabel: formatSemesterLabel(actSemTerm, actAcadYear, ''),
        description: String(activityInput.description || '').trim()
      };

      return await this._runMutation(async () => {
        if (this.useSupabase) {
          const db = (this.db && Array.isArray(this.db.activities)) ? this.db : await this._supaFetchDb();
          if (payload.id) {
            let idx = db.activities.findIndex((a) => a.id === payload.id);
            if (idx === -1) {
              const freshDb = await this._supaFetchDb();
              idx = freshDb.activities.findIndex((a) => a.id === payload.id);
              if (idx === -1) throw new Error('ไม่พบกิจกรรมที่ต้องการแก้ไข');
              const existingAct = freshDb.activities[idx];
              const merged = { ...existingAct, ...payload, autoClosedFull: false };
              freshDb.activities[idx] = merged;
              syncActivityCapacityStatuses(freshDb);
              await this._supaReq(`activities?id=eq.${encodeURIComponent(payload.id)}`, {
                method: 'PATCH',
                body: mapActivityToRow(freshDb.activities[idx])
              });
              await this._supaFetchDb();
              return freshDb.activities[idx];
            }
            const existingAct = db.activities[idx];
            const merged = { ...existingAct, ...payload, autoClosedFull: false };
            db.activities[idx] = merged;
            syncActivityCapacityStatuses(db);
            await this._supaReq(`activities?id=eq.${encodeURIComponent(payload.id)}`, {
              method: 'PATCH',
              body: mapActivityToRow(db.activities[idx])
            });
            await this._supaFetchDb();
            return db.activities[idx];
          }
          const created = {
            ...payload,
            autoClosedFull: false,
            id: generateId('act'),
            createdAt: new Date().toISOString()
          };
          await this._supaReq('activities', {
            method: 'POST',
            prefer: 'return=representation',
            body: mapActivityToRow(created)
          });
          await this._supaFetchDb();
          return created;
        }

        if (this.useServer) {
          if (payload.id) {
            const res = await this._api('PUT', `/api/admin/activities/${encodeURIComponent(payload.id)}`, payload);
            return res.activity;
          }
          const res = await this._api('POST', '/api/admin/activities', payload);
          return res.activity;
        }

        const db = this._readLocal();
        if (payload.id) {
          const idx = db.activities.findIndex((a) => a.id === payload.id);
          if (idx === -1) throw new Error('ไม่พบกิจกรรมที่ต้องการแก้ไข');
          db.activities[idx] = { ...db.activities[idx], ...payload, autoClosedFull: false };
          syncActivityCapacityStatuses(db);
          this._writeLocal(db);
          return db.activities[idx];
        }

        const created = {
          ...payload,
          autoClosedFull: false,
          id: generateId('act'),
          createdAt: new Date().toISOString()
        };
        db.activities.unshift(created);
        syncActivityCapacityStatuses(db);
        this._writeLocal(db);
        return created;
      });
    }

    async deleteActivity(activityId) {
      return await this._runMutation(async () => {
        if (this.useSupabase) {
          await this._supaReq(`records?activity_id=eq.${encodeURIComponent(activityId)}`, {
            method: 'PATCH',
            body: { activity_id: null }
          });
          await this._supaReq(`activities?id=eq.${encodeURIComponent(activityId)}`, {
            method: 'DELETE'
          });
          await this._supaFetchDb();
          return true;
        }
        if (this.useServer) {
          await this._api('DELETE', `/api/admin/activities/${encodeURIComponent(activityId)}`);
          return true;
        }
        const db = this._readLocal();
        db.activities = db.activities.filter((a) => a.id !== activityId);
        // คงประวัติชั่วโมงที่อนุมัติแล้วไว้โดยปลดลิงก์ activityId หรือให้ยังคงบันทึกชั่วโมงเดิมของนักศึกษาไว้
        db.records = db.records.map((r) =>
          r.activityId === activityId ? { ...r, activityId: null } : r
        );
        this._writeLocal(db);
        return true;
      });
    }

    async saveRecord(recordInput) {
      const hours = roundHours(recordInput.hours);
      if (!recordInput.studentId) throw new Error('กรุณาเลือกนักศึกษา');
      if (!String(recordInput.title || '').trim()) throw new Error('กรุณาระบุชื่อกิจกรรมหรือรายการ');
      if (!Number.isFinite(hours) || hours === 0) {
        throw new Error('กรุณาระบุจำนวนชั่วโมง (ที่ไม่เท่ากับ 0)');
      }

      const curSettings = (this.db && this.db.settings) || {};
      const recSemTerm = String(recordInput.semesterTerm || curSettings.semesterTerm || inferSemesterFromDate(recordInput.date).semesterTerm).trim();
      const recAcadYear = String(recordInput.academicYear || curSettings.academicYear || inferSemesterFromDate(recordInput.date).academicYear).trim();
      if (recSemTerm !== '1' && recSemTerm !== '2') {
        throw new Error('กรุณาเลือกภาคเรียน (เทอม 1 หรือ เทอม 2)');
      }
      if (!/^\d{4}$/.test(recAcadYear)) {
        throw new Error('กรุณาระบุปีการศึกษาเป็นตัวเลข พ.ศ. 4 หลัก (เช่น 2569)');
      }
      const recTermLabel = formatSemesterLabel(recSemTerm, recAcadYear, '');

      const payload = {
        id: recordInput.id || null,
        studentId: recordInput.studentId,
        activityId: recordInput.activityId || null,
        title: String(recordInput.title).trim(),
        category: String(recordInput.category || 'กิจกรรมมหาวิทยาลัย').trim(),
        date: recordInput.date || todayIso(),
        hours,
        status: recordInput.status || 'approved',
        note: String(recordInput.note || '').trim(),
        semesterTerm: recSemTerm,
        academicYear: recAcadYear,
        termLabel: recTermLabel,
        updatedBy: 'admin'
      };

      return await this._runMutation(async () => {
        if (this.useSupabase) {
          let db = (this.db && Array.isArray(this.db.records)) ? this.db : await this._supaFetchDb();
          const actSet = new Set();
          const stuSet = new Set([payload.studentId]);
          if (payload.id) {
            let idx = db.records.findIndex((r) => r.id === payload.id);
            if (idx === -1) {
              db = await this._supaFetchDb();
              idx = db.records.findIndex((r) => r.id === payload.id);
              if (idx === -1) throw new Error('ไม่พบรายการชั่วโมงที่ต้องการแก้ไข');
            }
            const oldRec = db.records[idx];
            if (oldRec.activityId) actSet.add(oldRec.activityId);
            if (oldRec.studentId) stuSet.add(oldRec.studentId);
            if (payload.activityId) actSet.add(payload.activityId);
            const nextRec = { ...oldRec, ...payload };
            if (nextRec.termArchived) {
              nextRec.archivedTermLabel = recTermLabel;
            }
            db.records[idx] = nextRec;
            await this._supaReq(`records?id=eq.${encodeURIComponent(payload.id)}`, {
              method: 'PATCH',
              body: mapRecordToRow(nextRec)
            });
            await this._supaSyncDerived(db, [...actSet], [...stuSet]);
            await this._supaFetchDb();
            return nextRec;
          }
          const created = {
            ...payload,
            id: generateId('rec'),
            termArchived: false,
            archivedAt: '',
            archivedTermLabel: '',
            createdAt: new Date().toISOString()
          };
          if (created.activityId) actSet.add(created.activityId);
          try {
            await this._supaReq('records', {
              method: 'POST',
              prefer: 'return=representation',
              body: mapRecordToRow(created)
            });
          } catch (postErr) {
            if (postErr && postErr.code === '23505') {
              throw new Error('นักศึกษารายนี้มีรายการในกิจกรรมดังกล่าวแล้ว');
            }
            throw postErr;
          }
          db.records.unshift(created);
          await this._supaSyncDerived(db, [...actSet], [...stuSet]);
          await this._supaFetchDb();
          return created;
        }

        if (this.useServer) {
          if (payload.id) {
            const res = await this._api('PUT', `/api/admin/records/${encodeURIComponent(payload.id)}`, payload);
            return res.record;
          }
          const res = await this._api('POST', '/api/admin/records', payload);
          return res.record;
        }

        const db = this._readLocal();
        if (payload.id) {
          const idx = db.records.findIndex((r) => r.id === payload.id);
          if (idx === -1) throw new Error('ไม่พบรายการชั่วโมงที่ต้องการแก้ไข');
          const nextRec = { ...db.records[idx], ...payload };
          if (nextRec.termArchived) {
            nextRec.archivedTermLabel = recTermLabel;
          }
          db.records[idx] = nextRec;
          syncActivityCapacityStatuses(db);
          syncStudentCollectedHours(db);
          this._writeLocal(db);
          return db.records[idx];
        }

        const created = {
          ...payload,
          id: generateId('rec'),
          createdAt: new Date().toISOString()
        };
        db.records.unshift(created);
        syncActivityCapacityStatuses(db);
        syncStudentCollectedHours(db);
        this._writeLocal(db);
        return created;
      });
    }

    async deleteRecord(recordId) {
      return await this._runMutation(async () => {
        if (this.useSupabase) {
          const db = (this.db && Array.isArray(this.db.records)) ? this.db : await this._supaFetchDb();
          const oldRec = db.records.find((r) => r.id === recordId);
          await this._supaReq(`records?id=eq.${encodeURIComponent(recordId)}`, {
            method: 'DELETE'
          });
          db.records = db.records.filter((r) => r.id !== recordId);
          if (oldRec) {
            await this._supaSyncDerived(
              db,
              oldRec.activityId ? [oldRec.activityId] : [],
              oldRec.studentId ? [oldRec.studentId] : []
            );
          }
          await this._supaFetchDb();
          return true;
        }
        if (this.useServer) {
          await this._api('DELETE', `/api/admin/records/${encodeURIComponent(recordId)}`);
          return true;
        }
        const db = this._readLocal();
        db.records = db.records.filter((r) => r.id !== recordId);
        syncActivityCapacityStatuses(db);
        syncStudentCollectedHours(db);
        this._writeLocal(db);
        return true;
      });
    }

    /**
     * แก้ไขชั่วโมงของนักศึกษาแต่ละคนโดยตรง
     */
    async setStudentHours(studentInternalId, hours) {
      const val = roundHours(hours);
      if (!Number.isFinite(val) || val < 0) {
        throw new Error('จำนวนชั่วโมงต้องเป็นตัวเลขที่ไม่ติดลบ');
      }

      return await this._runMutation(async () => {
        if (this.useSupabase) {
          try {
            const rpcRes = await this._supaRpc('pkru_set_student_hours', {
              p_student_id: studentInternalId,
              p_hours: val
            });
            if (rpcRes && rpcRes.ok === false) {
              throw new Error(rpcRes.error || 'ไม่พบนักศึกษา');
            }
            if (rpcRes && rpcRes.ok) {
              await this._supaFetchDb();
              return this.db.students.find((s) => s.id === studentInternalId) || mapRowToStudent(rpcRes.student || {});
            }
          } catch (rpcErr) {
            if (!rpcErr || !rpcErr.rpcMissing) {
              throw rpcErr;
            }
          }

          const db = await this._supaFetchDb();
          const student = db.students.find((s) => s.id === studentInternalId);
          if (!student) throw new Error('ไม่พบนักศึกษา');
          const approvedSum = roundHours(
            db.records
              .filter((r) => r.studentId === studentInternalId && r.status === 'approved' && !r.termArchived)
              .reduce((acc, r) => acc + (Number(r.hours) || 0), 0)
          );
          const offset = roundHours(val - approvedSum);
          await this._supaReq(`students?id=eq.${encodeURIComponent(studentInternalId)}`, {
            method: 'PATCH',
            body: {
              hours: val,
              manual_hours_offset: offset
            }
          });
          await this._supaFetchDb();
          return this.db.students.find((s) => s.id === studentInternalId) || student;
        }

        if (this.useServer) {
          const res = await this._api('PUT', `/api/admin/students/${encodeURIComponent(studentInternalId)}/hours`, {
            hours: val
          });
          return res.student;
        }

        const db = this._readLocal();
        const student = db.students.find((s) => s.id === studentInternalId);
        if (!student) throw new Error('ไม่พบนักศึกษา');

        const approvedSum = roundHours(
          db.records
            .filter((r) => r.studentId === studentInternalId && r.status === 'approved' && !r.termArchived)
            .reduce((acc, r) => acc + (Number(r.hours) || 0), 0)
        );
        student.manualHoursOffset = roundHours(val - approvedSum);
        student.hours = val;
        this._writeLocal(db);
        return student;
      });
    }

    async approveAllForActivity(activityId) {
      return await this._runMutation(async () => {
        if (this.useSupabase) {
          try {
            const rpcRes = await this._supaRpc('pkru_approve_or_complete_activity', {
              p_activity_id: activityId,
              p_mode: 'approve_all'
            });
            if (rpcRes && rpcRes.ok === false) {
              throw new Error(rpcRes.error || 'ไม่พบกิจกรรม');
            }
            if (rpcRes && rpcRes.ok) {
              await this._supaFetchDb();
              return Number(rpcRes.count || 0);
            }
          } catch (rpcErr) {
            if (!rpcErr || !rpcErr.rpcMissing) {
              throw rpcErr;
            }
          }

          const db = await this._supaFetchDb();
          const act = db.activities.find((a) => a.id === activityId);
          const bannedSet = new Set(db.students.filter((s) => s.isBanned).map((s) => s.id));
          const toUpdate = db.records.filter(
            (r) => r.activityId === activityId && r.status === 'pending' && !bannedSet.has(r.studentId)
          );
          await Promise.all(
            toUpdate.map((r) =>
              this._supaReq(`records?id=eq.${encodeURIComponent(r.id)}`, {
                method: 'PATCH',
                body: {
                  status: 'registered',
                  hours: act ? roundHours(act.hours) : r.hours,
                  note: 'แอดมินอนุมัติสมัครแล้ว (รอเช็คชื่อหลังจบงาน)',
                  updated_by: 'admin'
                }
              })
            )
          );
          await this._supaFetchDb();
          return toUpdate.length;
        }

        if (this.useServer) {
          const res = await this._api('POST', `/api/admin/activities/${encodeURIComponent(activityId)}/approve-all`, {});
          return res.count;
        }

        const db = this._readLocal();
        const act = db.activities.find((a) => a.id === activityId);
        const bannedSet = new Set(db.students.filter((s) => s.isBanned).map((s) => s.id));
        let count = 0;
        db.records = db.records.map((r) => {
          if (r.activityId === activityId && r.status === 'pending' && !bannedSet.has(r.studentId)) {
            count += 1;
            return {
              ...r,
              status: 'registered',
              hours: act ? roundHours(act.hours) : r.hours,
              note: 'แอดมินอนุมัติสมัครแล้ว (รอเช็คชื่อหลังจบงาน)',
              updatedBy: 'admin'
            };
          }
          return r;
        });
        this._writeLocal(db);
        return count;
      });
    }

    async completeAllForActivity(activityId) {
      return await this._runMutation(async () => {
        if (this.useSupabase) {
          try {
            const rpcRes = await this._supaRpc('pkru_approve_or_complete_activity', {
              p_activity_id: activityId,
              p_mode: 'complete_all'
            });
            if (rpcRes && rpcRes.ok === false) {
              throw new Error(rpcRes.error || 'ไม่พบกิจกรรม');
            }
            if (rpcRes && rpcRes.ok) {
              await this._supaFetchDb();
              return Number(rpcRes.count || 0);
            }
          } catch (rpcErr) {
            if (!rpcErr || !rpcErr.rpcMissing) {
              throw rpcErr;
            }
          }

          const db = await this._supaFetchDb();
          const act = db.activities.find((a) => a.id === activityId);
          const toUpdate = db.records.filter(
            (r) => r.activityId === activityId && r.status === 'registered'
          );
          const stuIds = [...new Set(toUpdate.map((r) => r.studentId).filter(Boolean))];
          const updatedHours = act ? roundHours(act.hours) : null;
          await Promise.all(
            toUpdate.map((r) =>
              this._supaReq(`records?id=eq.${encodeURIComponent(r.id)}`, {
                method: 'PATCH',
                body: {
                  status: 'approved',
                  hours: updatedHours !== null ? updatedHours : r.hours,
                  note: 'เช็คชื่อหลังจบงานเรียบร้อยแล้ว',
                  updated_by: 'admin'
                }
              })
            )
          );
          db.records = db.records.map((r) =>
            r.activityId === activityId && r.status === 'registered'
              ? { ...r, status: 'approved', hours: updatedHours !== null ? updatedHours : r.hours }
              : r
          );
          await this._supaSyncDerived(db, [], stuIds);
          await this._supaFetchDb();
          return toUpdate.length;
        }

        if (this.useServer) {
          const res = await this._api('POST', `/api/admin/activities/${encodeURIComponent(activityId)}/complete-all`, {});
          return res.count;
        }

        const db = this._readLocal();
        const act = db.activities.find((a) => a.id === activityId);
        let count = 0;
        db.records = db.records.map((r) => {
          if (r.activityId === activityId && r.status === 'registered') {
            count += 1;
            return {
              ...r,
              status: 'approved',
              hours: act ? roundHours(act.hours) : r.hours,
              note: 'เช็คชื่อหลังจบงานเรียบร้อยแล้ว',
              updatedBy: 'admin'
            };
          }
          return r;
        });
        syncStudentCollectedHours(db);
        this._writeLocal(db);
        return count;
      });
    }

    async batchUpdateRecordStatus(recordIds, targetStatus, customNote) {
      const ids = Array.isArray(recordIds) ? recordIds.filter(Boolean) : [];
      if (!ids.length) {
        throw new Error('กรุณาเลือกรายการนักศึกษาอย่างน้อย 1 คน');
      }

      return await this._runMutation(async () => {
        if (this.useSupabase) {
          try {
            const rpcRes = await this._supaRpc('pkru_batch_update_records', {
              p_record_ids: ids,
              p_status: targetStatus,
              p_note: customNote || ''
            });
            if (rpcRes && rpcRes.ok === false) {
              throw new Error(rpcRes.error || 'ไม่สามารถอัปเดตสถานะได้');
            }
            if (rpcRes && rpcRes.ok) {
              await this._supaFetchDb();
              return Number(rpcRes.count || 0);
            }
          } catch (rpcErr) {
            if (!rpcErr || !rpcErr.rpcMissing) {
              throw rpcErr;
            }
          }

          const db = await this._supaFetchDb();
          const idSet = new Set(ids);
          const bannedSet = new Set(db.students.filter((s) => s.isBanned).map((s) => s.id));
          let count = 0;
          let skippedBanned = 0;
          const patchPromises = [];
          const actIds = new Set();
          const stuIds = new Set();

          db.records = db.records.map((r) => {
            if (idSet.has(r.id)) {
              if (targetStatus === 'registered' && bannedSet.has(r.studentId)) {
                skippedBanned += 1;
                return r;
              }
              count += 1;
              if (r.activityId) actIds.add(r.activityId);
              if (r.studentId) stuIds.add(r.studentId);
              let defaultNote = r.note;
              if (targetStatus === 'registered') defaultNote = 'แอดมินอนุมัติสมัครแล้ว (รอเช็คชื่อหลังจบงาน)';
              else if (targetStatus === 'approved') defaultNote = 'เช็คชื่อหลังจบงานเรียบร้อยแล้ว';
              else if (targetStatus === 'rejected') defaultNote = 'ไม่อนุมัติ / ไม่ผ่านการเข้าร่วมกิจกรรม';
              const nextNote = customNote || defaultNote;
              patchPromises.push(
                this._supaReq(`records?id=eq.${encodeURIComponent(r.id)}`, {
                  method: 'PATCH',
                  body: { status: targetStatus, note: nextNote, updated_by: 'admin' }
                })
              );
              return { ...r, status: targetStatus, note: nextNote, updatedBy: 'admin' };
            }
            return r;
          });

          if (count === 0 && skippedBanned > 0) {
            throw new Error('ไม่สามารถอนุมัติสมัครให้นักศึกษาที่ถูกแบนอยู่ได้ กรุณาปลดแบนก่อน');
          }
          await Promise.all(patchPromises);
          await this._supaSyncDerived(db, [...actIds], [...stuIds]);
          await this._supaFetchDb();
          return count;
        }

        if (this.useServer) {
          const res = await this._api('POST', '/api/admin/records/batch-status', {
            ids,
            status: targetStatus,
            note: customNote || ''
          });
          return res.count;
        }

        const db = this._readLocal();
        const idSet = new Set(ids);
        const bannedSet = new Set(db.students.filter((s) => s.isBanned).map((s) => s.id));
        let count = 0;
        let skippedBanned = 0;
        db.records = db.records.map((r) => {
          if (idSet.has(r.id)) {
            if (targetStatus === 'registered' && bannedSet.has(r.studentId)) {
              skippedBanned += 1;
              return r;
            }
            count += 1;
            let defaultNote = r.note;
            if (targetStatus === 'registered') {
              defaultNote = 'แอดมินอนุมัติสมัครแล้ว (รอเช็คชื่อหลังจบงาน)';
            } else if (targetStatus === 'approved') {
              defaultNote = 'เช็คชื่อหลังจบงานเรียบร้อยแล้ว';
            } else if (targetStatus === 'rejected') {
              defaultNote = 'ไม่อนุมัติ / ไม่ผ่านการเข้าร่วมกิจกรรม';
            }
            return {
              ...r,
              status: targetStatus,
              note: customNote || defaultNote,
              updatedBy: 'admin'
            };
          }
          return r;
        });
        if (count === 0 && skippedBanned > 0) {
          throw new Error('ไม่สามารถอนุมัติสมัครให้นักศึกษาที่ถูกแบนอยู่ได้ กรุณาปลดแบนก่อน');
        }
        syncActivityCapacityStatuses(db);
        syncStudentCollectedHours(db);
        this._writeLocal(db);
        return count;
      });
    }

    async setStudentBanStatus(studentInternalId, isBanned, reason, timingOrDays) {
      const cleanBanned = Boolean(isBanned);
      const cleanReason = cleanBanned ? String(reason || '').trim() : '';

      let payloadDays = 0;
      let payloadHours = 0;
      let payloadMinutes = 0;
      let payloadBanUntil = '';

      if (cleanBanned) {
        if (timingOrDays && typeof timingOrDays === 'object') {
          if (timingOrDays.banUntil) {
            const untilMs = Date.parse(timingOrDays.banUntil);
            if (Number.isNaN(untilMs)) throw new Error('รูปแบบวันและเวลาสิ้นสุด Blacklist ไม่ถูกต้อง');
            if (untilMs <= Date.now()) throw new Error('วันและเวลาสิ้นสุด Blacklist ต้องอยู่ในอนาคต');
            payloadBanUntil = new Date(untilMs).toISOString();
          } else {
            payloadDays = Number(timingOrDays.days || 0);
            payloadHours = Number(timingOrDays.hours || 0);
            payloadMinutes = Number(timingOrDays.minutes || 0);
            if (!Number.isInteger(payloadDays) || payloadDays < 0 || !Number.isInteger(payloadHours) || payloadHours < 0 || !Number.isInteger(payloadMinutes) || payloadMinutes < 0) {
              throw new Error('จำนวนวัน/ชั่วโมง/นาทีต้องเป็นตัวเลขจำนวนเต็มตั้งแต่ 0 ขึ้นไป');
            }
          }
        } else if (timingOrDays !== undefined && timingOrDays !== null && String(timingOrDays).trim() !== '') {
          const parsed = Number(timingOrDays);
          if (!Number.isInteger(parsed) || parsed < 0) {
            throw new Error('จำนวนวันที่แบนต้องเป็นตัวเลขจำนวนเต็มตั้งแต่ 0 ขึ้นไป');
          }
          payloadDays = parsed;
        }
      }

      return await this._runMutation(async () => {
        if (this.useSupabase) {
          const nowMs = Date.now();
          let totalMinutes = 0;
          let finalDays = 0;
          let finalUntil = '';

          if (cleanBanned) {
            if (payloadBanUntil) {
              const untilMs = Date.parse(payloadBanUntil);
              totalMinutes = Math.max(1, Math.round((untilMs - nowMs) / 60000));
              finalDays = Math.floor(totalMinutes / 1440);
              finalUntil = new Date(untilMs).toISOString();
            } else {
              totalMinutes = payloadDays * 1440 + payloadHours * 60 + payloadMinutes;
              if (totalMinutes > 0) {
                finalDays = Math.floor(totalMinutes / 1440);
                finalUntil = new Date(nowMs + totalMinutes * 60000).toISOString();
              }
            }
          }

          const rows = await this._supaReq(`students?id=eq.${encodeURIComponent(studentInternalId)}`, {
            method: 'PATCH',
            prefer: 'return=representation',
            body: {
              is_banned: cleanBanned,
              ban_reason: cleanReason,
              banned_at: cleanBanned ? new Date(nowMs).toISOString() : '',
              ban_days: cleanBanned ? finalDays : 0,
              ban_minutes: cleanBanned ? totalMinutes : 0,
              ban_until: cleanBanned ? finalUntil : ''
            }
          });
          if (!Array.isArray(rows) || !rows.length) {
            throw new Error('ไม่พบนักศึกษา');
          }
          await this._supaFetchDb();
          return mapRowToStudent(rows[0]);
        }

        if (this.useServer) {
          const res = await this._api('PUT', `/api/admin/students/${encodeURIComponent(studentInternalId)}/ban`, {
            isBanned: cleanBanned,
            reason: cleanReason,
            days: payloadDays,
            hours: payloadHours,
            minutes: payloadMinutes,
            banUntil: payloadBanUntil
          });
          return res.student;
        }

        const db = this._readLocal();
        const student = db.students.find((s) => s.id === studentInternalId);
        if (!student) throw new Error('ไม่พบนักศึกษา');

        const nowMs = Date.now();
        let totalMinutes = 0;
        let finalDays = 0;
        let finalUntil = '';

        if (cleanBanned) {
          if (payloadBanUntil) {
            const untilMs = Date.parse(payloadBanUntil);
            totalMinutes = Math.max(1, Math.round((untilMs - nowMs) / 60000));
            finalDays = Math.floor(totalMinutes / 1440);
            finalUntil = new Date(untilMs).toISOString();
          } else {
            totalMinutes = payloadDays * 1440 + payloadHours * 60 + payloadMinutes;
            if (totalMinutes > 0) {
              finalDays = Math.floor(totalMinutes / 1440);
              finalUntil = new Date(nowMs + totalMinutes * 60000).toISOString();
            }
          }
        }

        student.isBanned = cleanBanned;
        student.banReason = cleanReason;
        student.bannedAt = cleanBanned ? new Date(nowMs).toISOString() : '';
        student.banDays = cleanBanned ? finalDays : 0;
        student.banMinutes = cleanBanned ? totalMinutes : 0;
        student.banUntil = cleanBanned ? finalUntil : '';
        this._writeLocal(db);
        return student;
      });
    }

    async updateSettings(newSettings) {
      const domains = Array.isArray(newSettings.allowedDomains)
        ? newSettings.allowedDomains.map((d) => String(d).trim().toLowerCase()).filter(Boolean)
        : String(newSettings.allowedDomains || '')
            .split(',')
            .map((d) => d.trim().toLowerCase().replace(/^@/, ''))
            .filter(Boolean);

      if (!domains.length) throw new Error('กรุณาระบุโดเมนอีเมลมหาวิทยาลัยอย่างน้อย 1 โดเมน');

      const hasSemesterUpdate =
        Object.prototype.hasOwnProperty.call(newSettings, 'semesterTerm') ||
        Object.prototype.hasOwnProperty.call(newSettings, 'academicYear');
      const semesterTerm = hasSemesterUpdate ? String(newSettings.semesterTerm || '').trim() : undefined;
      const academicYear = hasSemesterUpdate ? String(newSettings.academicYear || '').trim() : undefined;
      if (hasSemesterUpdate && semesterTerm !== '1' && semesterTerm !== '2') {
        throw new Error('กรุณาเลือกภาคเรียนปัจจุบัน (เทอม 1 หรือ เทอม 2)');
      }
      if (hasSemesterUpdate && !/^\d{4}$/.test(academicYear)) {
        throw new Error('กรุณาระบุปีการศึกษาเป็นตัวเลข พ.ศ. 4 หลัก (เช่น 2569)');
      }

      const payload = {
        allowedDomains: domains,
        newAdminPasswordHash: newSettings.newAdminPassword
          ? sha256(String(newSettings.newAdminPassword))
          : null
      };
      if (hasSemesterUpdate) {
        payload.semesterTerm = semesterTerm;
        payload.academicYear = academicYear;
      }

      return await this._runMutation(async () => {
        if (this.useSupabase) {
          const curDb = await this._supaFetchDb();
          const nextSettings = {
            ...curDb.settings,
            allowedDomains: payload.allowedDomains
          };
          if (payload.newAdminPasswordHash) {
            nextSettings.adminPasswordHash = payload.newAdminPasswordHash;
          }
          if (hasSemesterUpdate) {
            nextSettings.semesterTerm = semesterTerm;
            nextSettings.academicYear = academicYear;
            nextSettings.currentSemester = formatSemesterLabel(semesterTerm, academicYear, '');
          }
          await this._supaReq('app_settings?on_conflict=id', {
            method: 'POST',
            prefer: 'resolution=merge-duplicates,return=representation',
            body: mapSettingsToRow(nextSettings)
          });
          await this._supaFetchDb();
          return true;
        }

        if (this.useServer) {
          await this._api('PUT', '/api/admin/settings', payload);
          return true;
        }

        const db = this._readLocal();
        db.settings.allowedDomains = payload.allowedDomains;
        if (payload.newAdminPasswordHash) {
          db.settings.adminPasswordHash = payload.newAdminPasswordHash;
        }
        if (hasSemesterUpdate) {
          db.settings.semesterTerm = semesterTerm;
          db.settings.academicYear = academicYear;
          db.settings.currentSemester = formatSemesterLabel(semesterTerm, academicYear, '');
        }
        this._writeLocal(db);
        return true;
      });
    }

    async resetSemesterHours(password, termOptionsOrLabel) {
      const rawPw = String(password || '');
      if (!rawPw) {
        throw new Error('กรุณากรอกรหัสผ่านผู้ดูแลระบบเพื่อยืนยันการรีเซ็ตชั่วโมง');
      }
      const passwordHash = sha256(rawPw);

      let semesterTerm = '';
      let academicYear = '';
      let fallbackLabel = '';
      if (termOptionsOrLabel && typeof termOptionsOrLabel === 'object') {
        semesterTerm = String(termOptionsOrLabel.semesterTerm || '').trim();
        academicYear = String(termOptionsOrLabel.academicYear || '').trim();
        fallbackLabel = String(termOptionsOrLabel.termLabel || '').trim();
      } else {
        fallbackLabel = String(termOptionsOrLabel || '').trim();
      }

      if (semesterTerm !== '1' && semesterTerm !== '2') {
        throw new Error('กรุณาเลือกภาคเรียนใหม่ (เทอม 1 หรือ เทอม 2)');
      }
      if (!/^\d{4}$/.test(academicYear)) {
        throw new Error('กรุณาระบุปีการศึกษาใหม่เป็นตัวเลข พ.ศ. 4 หลัก (เช่น 2569)');
      }

      const cleanTermLabel = formatSemesterLabel(semesterTerm, academicYear, fallbackLabel);

      return await this._runMutation(async () => {
        if (this.useSupabase) {
          try {
            const rpcRes = await this._supaRpc('pkru_reset_semester', {
              p_password_hash: passwordHash,
              p_semester_term: semesterTerm,
              p_academic_year: academicYear,
              p_term_label: cleanTermLabel
            });
            if (rpcRes && rpcRes.ok === false) {
              throw new Error(rpcRes.error || 'ไม่สามารถรีเซ็ตชั่วโมงได้');
            }
            if (rpcRes && rpcRes.ok) {
              await this._supaFetchDb();
              return {
                ok: true,
                resetStudentsCount: Number(rpcRes.resetStudentsCount || 0),
                archivedRecordsCount: Number(rpcRes.archivedRecordsCount || 0),
                db: this.db
              };
            }
          } catch (rpcErr) {
            if (!rpcErr || !rpcErr.rpcMissing) {
              throw rpcErr;
            }
          }

          const db = await this._supaFetchDb();
          if (passwordHash !== db.settings.adminPasswordHash) {
            throw new Error('รหัสผ่านผู้ดูแลระบบไม่ถูกต้อง ไม่สามารถรีเซ็ตชั่วโมงได้');
          }

          const nowIso = new Date().toISOString();
          const prevTerm = String((db.settings && db.settings.currentSemester) || '').trim();
          const toArchive = (db.records || []).filter((r) => r.status === 'approved' && !r.termArchived);

          await Promise.all(
            toArchive.map((r) =>
              this._supaReq(`records?id=eq.${encodeURIComponent(r.id)}`, {
                method: 'PATCH',
                body: {
                  term_archived: true,
                  archived_at: nowIso,
                  archived_term_label: r.archivedTermLabel || r.termLabel || prevTerm || inferSemesterFromDate(r.date || r.createdAt).label
                }
              })
            )
          );

          const resetCount = (db.students || []).length;
          if (resetCount > 0) {
            await this._supaReq('students?id=not.is.null', {
              method: 'PATCH',
              body: { hours: 0, manual_hours_offset: 0 }
            });
          }

          const nextSettings = {
            ...db.settings,
            lastHoursResetAt: nowIso,
            termResetCount: (parseInt(db.settings && db.settings.termResetCount, 10) || 0) + 1,
            semesterTerm,
            academicYear,
            currentSemester: cleanTermLabel
          };
          await this._supaReq('app_settings?on_conflict=id', {
            method: 'POST',
            prefer: 'resolution=merge-duplicates,return=representation',
            body: mapSettingsToRow(nextSettings)
          });
          await this._supaFetchDb();
          return {
            ok: true,
            resetStudentsCount: resetCount,
            archivedRecordsCount: toArchive.length,
            db: this.db
          };
        }

        if (this.useServer) {
          return await this._api('POST', '/api/admin/reset-semester', {
            passwordHash,
            semesterTerm,
            academicYear,
            termLabel: cleanTermLabel
          });
        }

        const db = this._readLocal();
        if (passwordHash !== db.settings.adminPasswordHash) {
          throw new Error('รหัสผ่านผู้ดูแลระบบไม่ถูกต้อง ไม่สามารถรีเซ็ตชั่วโมงได้');
        }

        const nowIso = new Date().toISOString();
        const prevTerm = String((db.settings && db.settings.currentSemester) || '').trim();
        let archivedCount = 0;

        db.records = (db.records || []).map((r) => {
          if (r.status === 'approved' && !r.termArchived) {
            archivedCount += 1;
            const next = {
              ...r,
              termArchived: true,
              archivedAt: nowIso
            };
            if (!next.archivedTermLabel) {
              next.archivedTermLabel = next.termLabel || prevTerm || inferSemesterFromDate(next.date || next.createdAt).label;
            }
            return next;
          }
          return r;
        });

        let resetCount = 0;
        db.students = (db.students || []).map((s) => {
          resetCount += 1;
          return {
            ...s,
            hours: 0,
            manualHoursOffset: 0
          };
        });

        db.settings = {
          ...(db.settings || {}),
          lastHoursResetAt: nowIso,
          termResetCount: (parseInt(db.settings && db.settings.termResetCount, 10) || 0) + 1,
          semesterTerm,
          academicYear,
          currentSemester: cleanTermLabel
        };

        this._writeLocal(db);
        return {
          ok: true,
          resetStudentsCount: resetCount,
          archivedRecordsCount: archivedCount,
          db: this.db
        };
      });
    }

    async importDatabase(jsonData) {
      if (!jsonData || !Array.isArray(jsonData.students) || !Array.isArray(jsonData.activities) || !Array.isArray(jsonData.records)) {
        throw new Error('รูปแบบไฟล์ข้อมูลไม่ถูกต้อง');
      }
      return await this._runMutation(async () => {
        if (this.useSupabase) {
          const cloned = JSON.parse(JSON.stringify(jsonData));
          const curDb = await this._supaFetchDb();
          cloned.settings = {
            ...(createSeedDatabase().settings),
            ...(cloned.settings || {}),
            adminPasswordHash: (cloned.settings && cloned.settings.adminPasswordHash) || curDb.settings.adminPasswordHash
          };
          syncSemesterMetadata(cloned);
          syncActivityCapacityStatuses(cloned);
          syncStudentCollectedHours(cloned);

          await this._supaReq('records?id=not.is.null', { method: 'DELETE' });
          await this._supaReq('activities?id=not.is.null', { method: 'DELETE' });
          await this._supaReq('students?id=not.is.null', { method: 'DELETE' });

          await this._supaReq('app_settings?on_conflict=id', {
            method: 'POST',
            prefer: 'resolution=merge-duplicates,return=representation',
            body: mapSettingsToRow(cloned.settings)
          });

          const stuIds = new Set(cloned.students.map((s) => s.id));
          const actIds = new Set(cloned.activities.map((a) => a.id));

          if (cloned.students.length) {
            await this._supaReq('students', {
              method: 'POST',
              prefer: 'resolution=merge-duplicates',
              body: cloned.students.map(mapStudentToRow)
            });
          }
          if (cloned.activities.length) {
            await this._supaReq('activities', {
              method: 'POST',
              prefer: 'resolution=merge-duplicates',
              body: cloned.activities.map(mapActivityToRow)
            });
          }
          const validRecords = cloned.records
            .filter((r) => stuIds.has(r.studentId))
            .map((r) => ({
              ...r,
              activityId: r.activityId && actIds.has(r.activityId) ? r.activityId : null
            }));
          if (validRecords.length) {
            await this._supaReq('records', {
              method: 'POST',
              prefer: 'resolution=merge-duplicates',
              body: validRecords.map(mapRecordToRow)
            });
          }
          await this._supaFetchDb();
          return true;
        }
        if (this.useServer) {
          await this._api('POST', '/api/admin/import', jsonData);
          return true;
        }
        this._writeLocal(jsonData);
        return true;
      });
    }
  }

  function printHtmlToPdf(iframeEl, html, docFilename) {
    if (!iframeEl || typeof document === 'undefined') {
      showToast('ไม่สามารถเปิดหน้าต่างพิมพ์ PDF ได้', 'error');
      return false;
    }
    const prevTitle = document.title;
    const printName = String(docFilename || 'report').replace(/[\\/:*?"<>|]+/g, '-');
    document.title = printName;

    const win = iframeEl.contentWindow;
    const doc = iframeEl.contentDocument || (win && win.document);
    if (!win || !doc) {
      document.title = prevTitle;
      showToast('ไม่สามารถเปิดหน้าต่างพิมพ์ PDF ได้', 'error');
      return false;
    }

    doc.open();
    doc.write(html);
    doc.close();

    setTimeout(() => {
      try {
        win.focus();
        win.print();
      } catch (_err) {
        showToast('กรุณากด Ctrl+P หรือเลือกพิมพ์เพื่อบันทึกเป็น PDF', 'info');
      } finally {
        setTimeout(() => {
          document.title = prevTitle;
        }, 800);
      }
    }, 150);

    showToast('เปิดหน้าต่างบันทึก PDF แล้ว — เลือกปลายทาง "Save as PDF / บันทึกเป็น PDF"', 'info');
    return true;
  }

  global.ActivityUtils = {
    escapeHtml,
    sha256,
    isUniversityEmail,
    normalizePhoneNumber,
    isValidPhoneNumber,
    isValidProfileImage,
    processProfileImage,
    roundHours,
    formatHours,
    formatSemesterLabel,
    inferSemesterFromDate,
    getActivityTermLabel,
    getRecordTermLabel,
    compareActivitiesUpcoming,
    sortActivitiesUpcoming,
    todayIso,
    canStudentCancelRecord,
    formatDateThai,
    formatDateTimeThai,
    formatDurationMinutesThai,
    formatBanDurationText,
    getRecordStatusMeta,
    getStudentBanMessage,
    showToast,
    printHtmlToPdf
  };

  global.activityStore = new ActivityStore();
})(window);
