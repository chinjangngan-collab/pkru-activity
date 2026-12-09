/**
 * สคริปต์ควบคุมหน้านักศึกษา (ระบบลงทะเบียนและติดตามชั่วโมงกิจกรรม)
 * แยกออกจากระบบแอดมินโดยสมบูรณ์
 */
(function () {
  'use strict';

  const CFG = window.APP_CONFIG;
  const U = window.ActivityUtils;
  const store = window.activityStore;

  let currentStudentId = null;
  let regAvatarDataUrl = '';
  let editAvatarDataUrl = '';
  let activeStudentTab = 'activities';
  let studentCalendar = null;
  let pendingJoinActivityId = null;

  const els = {
    authView: document.getElementById('student-auth-view'),
    authCard: document.getElementById('student-auth-card'),
    dashView: document.getElementById('student-dashboard-view'),
    tabLoginBtn: document.getElementById('tab-login-btn'),
    tabRegisterBtn: document.getElementById('tab-register-btn'),
    loginForm: document.getElementById('student-login-form'),
    registerForm: document.getElementById('student-register-form'),
    authErrorBox: document.getElementById('auth-error-box'),
    authCloudStatus: document.getElementById('auth-cloud-status'),
    authReconnectBtn: document.getElementById('auth-reconnect-btn'),

    regAvatarCard: document.getElementById('reg-avatar-card'),
    regAvatarPreview: document.getElementById('reg-avatar-preview'),
    regAvatarInput: document.getElementById('reg-avatar-input'),
    regAvatarBtn: document.getElementById('reg-avatar-btn'),
    regAvatarStatus: document.getElementById('reg-avatar-status'),
    regEmail: document.getElementById('reg-email'),
    regEmailHint: document.getElementById('reg-email-hint'),
    regStudentId: document.getElementById('reg-student-id'),
    regFullname: document.getElementById('reg-fullname'),
    regFaculty: document.getElementById('reg-faculty'),
    regMajor: document.getElementById('reg-major'),
    regYear: document.getElementById('reg-year'),
    regPhone: document.getElementById('reg-phone'),
    regPassword: document.getElementById('reg-password'),
    regConfirmPassword: document.getElementById('reg-confirm-password'),

    loginIdentifier: document.getElementById('login-identifier'),
    loginPassword: document.getElementById('login-password'),

    navAvatar: document.getElementById('nav-student-avatar'),
    navName: document.getElementById('nav-student-name'),
    navId: document.getElementById('nav-student-id'),
    heroAvatar: document.getElementById('hero-student-avatar'),
    heroName: document.getElementById('hero-student-name'),
    heroEmail: document.getElementById('hero-student-email'),
    heroId: document.getElementById('hero-student-id'),
    heroFaculty: document.getElementById('hero-student-faculty'),
    heroYear: document.getElementById('hero-student-year'),
    heroPhone: document.getElementById('hero-student-phone'),

    semesterTag: document.getElementById('stu-semester-tag'),
    realtimeBadge: document.getElementById('stu-realtime-badge'),
    syncBtn: document.getElementById('stu-sync-btn'),
    cloudWarning: document.getElementById('stu-cloud-warning'),
    collectedHours: document.getElementById('stu-collected-hours'),
    approvedCount: document.getElementById('stu-approved-count'),
    pendingCount: document.getElementById('stu-pending-count'),
    banBanner: document.getElementById('stu-ban-banner'),

    stuTabButtons: document.querySelectorAll('[data-stu-tab]'),
    tabActivitiesSec: document.getElementById('stu-tab-activities'),
    tabCalendarSec: document.getElementById('stu-tab-calendar'),
    tabHistorySec: document.getElementById('stu-tab-history'),
    calendarRoot: document.getElementById('stu-calendar-root'),

    actSearch: document.getElementById('stu-act-search'),
    actCategory: document.getElementById('stu-act-category'),
    activitiesGrid: document.getElementById('stu-activities-grid'),

    historyStatus: document.getElementById('stu-history-status'),
    historyTbody: document.getElementById('stu-history-tbody'),

    logoutBtn: document.getElementById('student-logout-btn'),
    openProfileBtn: document.getElementById('open-profile-modal-btn'),
    profileModal: document.getElementById('profile-modal'),
    closeProfileBtn: document.getElementById('close-profile-modal'),
    cancelProfileBtn: document.getElementById('cancel-profile-modal'),
    editProfileForm: document.getElementById('edit-profile-form'),
    editAvatarPreview: document.getElementById('edit-avatar-preview'),
    editAvatarInput: document.getElementById('edit-avatar-input'),
    editAvatarBtn: document.getElementById('edit-avatar-btn'),
    editEmail: document.getElementById('edit-email'),
    editStudentId: document.getElementById('edit-student-id'),
    editFullname: document.getElementById('edit-fullname'),
    editFaculty: document.getElementById('edit-faculty'),
    editMajor: document.getElementById('edit-major'),
    editYear: document.getElementById('edit-year'),
    editPhone: document.getElementById('edit-phone'),

    joinModal: document.getElementById('join-activity-modal'),
    closeJoinBtn: document.getElementById('close-join-modal'),
    cancelJoinBtn: document.getElementById('cancel-join-modal'),
    joinForm: document.getElementById('join-activity-form'),
    joinActId: document.getElementById('join-act-id'),
    joinActSummary: document.getElementById('join-act-summary'),
    joinModalError: document.getElementById('join-modal-error'),
    joinStudentId: document.getElementById('join-student-id'),
    joinFullname: document.getElementById('join-fullname'),
    joinPhone: document.getElementById('join-phone'),
    joinEmail: document.getElementById('join-email'),
    joinFaculty: document.getElementById('join-faculty'),
    joinMajor: document.getElementById('join-major'),
    joinYear: document.getElementById('join-year'),
    joinNote: document.getElementById('join-note'),
    actDetailModal: document.getElementById('act-detail-modal'),
    closeActDetailBtn: document.getElementById('close-act-detail-modal'),
    cancelActDetailBtn: document.getElementById('cancel-act-detail-modal'),
    actDetailBody: document.getElementById('act-detail-body'),
    proceedToJoinBtn: document.getElementById('proceed-to-join-btn'),
    joinBackDetailBtn: document.getElementById('join-back-detail-btn')
  };

  function populateSelectOptions() {
    const facultyHtml = CFG.FACULTIES.map(
      (f) => `<option value="${U.escapeHtml(f)}">${U.escapeHtml(f)}</option>`
    ).join('');
    els.regFaculty.innerHTML = facultyHtml;
    els.editFaculty.innerHTML = facultyHtml;
    els.joinFaculty.innerHTML = facultyHtml;

    const yearHtml = ['1', '2', '3', '4']
      .map((y) => `<option value="${y}">ชั้นปีที่ ${y}</option>`)
      .join('');
    els.regYear.innerHTML = yearHtml;
    els.editYear.innerHTML = yearHtml;
    els.joinYear.innerHTML = yearHtml;

    const categoryHtml =
      '<option value="all">ทุกหมวดหมู่</option>' +
      CFG.ACTIVITY_CATEGORIES.map(
        (c) => `<option value="${U.escapeHtml(c)}">${U.escapeHtml(c)}</option>`
      ).join('');
    els.actCategory.innerHTML = categoryHtml;
  }

  function showAuthError(msg) {
    if (!msg) {
      els.authErrorBox.classList.add('hidden');
      els.authErrorBox.textContent = '';
      return;
    }
    els.authErrorBox.textContent = msg;
    els.authErrorBox.classList.remove('hidden');
    els.authErrorBox.scrollIntoView({ behavior: 'smooth', block: 'center' });
    U.showToast(msg, 'error');
  }

  function switchAuthMode(mode) {
    showAuthError('');
    if (mode === 'register') {
      els.authCard.classList.add('is-register');
      els.tabRegisterBtn.classList.add('active');
      els.tabLoginBtn.classList.remove('active');
      els.registerForm.classList.remove('hidden');
      els.loginForm.classList.add('hidden');
    } else {
      els.authCard.classList.remove('is-register');
      els.tabLoginBtn.classList.add('active');
      els.tabRegisterBtn.classList.remove('active');
      els.loginForm.classList.remove('hidden');
      els.registerForm.classList.add('hidden');
    }
  }

  function validateRegEmailLive() {
    const val = els.regEmail.value.trim();
    const domainsText = store.getAllowedDomains().map((d) => '@' + d).join(', ');
    if (!val) {
      els.regEmail.classList.remove('is-valid', 'is-invalid');
      els.regEmailHint.className = 'form-hint';
      els.regEmailHint.textContent = '';
      return false;
    }
    if (U.isUniversityEmail(val, store.getAllowedDomains())) {
      els.regEmail.classList.add('is-valid');
      els.regEmail.classList.remove('is-invalid');
      els.regEmailHint.className = 'form-hint valid';
      els.regEmailHint.textContent = '✓ อีเมลมหาวิทยาลัยถูกต้อง';
      return true;
    }
    els.regEmail.classList.add('is-invalid');
    els.regEmail.classList.remove('is-valid');
    els.regEmailHint.className = 'form-hint error';
    els.regEmailHint.textContent = `✕ ต้องใช้อีเมลมหาวิทยาลัย (${domainsText}) เท่านั้น ไม่รองรับอีเมลส่วนตัว`;
    return false;
  }

  function getCurrentStudent() {
    if (!currentStudentId || !store.db) return null;
    return store.db.students.find((s) => s.id === currentStudentId) || null;
  }

  function renderRealtimeBadge() {
    const cloudOffline = store.isCloudOffline();
    if (els.realtimeBadge) {
      if (store.useSupabase) {
        if (store.realtimeStatus === 'subscribed') {
          els.realtimeBadge.textContent = '● Real-time สด';
        } else {
          els.realtimeBadge.textContent = '● อัปเดตอัตโนมัติ (Cloud)';
        }
        els.realtimeBadge.style.background = 'rgba(16, 185, 129, 0.28)';
        els.realtimeBadge.style.borderColor = 'rgba(167, 243, 208, 0.45)';
      } else if (store.useServer) {
        els.realtimeBadge.textContent = '● อัปเดตอัตโนมัติ';
        els.realtimeBadge.style.background = 'rgba(16, 185, 129, 0.28)';
        els.realtimeBadge.style.borderColor = 'rgba(167, 243, 208, 0.45)';
      } else if (cloudOffline) {
        els.realtimeBadge.textContent = '⚠ ไม่ได้เชื่อมฐานข้อมูลกลาง';
        els.realtimeBadge.style.background = 'rgba(220, 38, 38, 0.55)';
        els.realtimeBadge.style.borderColor = 'rgba(254, 202, 202, 0.7)';
      } else {
        els.realtimeBadge.textContent = '● Real-time ข้ามแท็บ';
      }
    }

    if (els.authCloudStatus) {
      if (store.useSupabase) {
        els.authCloudStatus.textContent = 'เชื่อมต่อฐานข้อมูลกลาง (Supabase Cloud) พร้อมใช้งาน';
        els.authCloudStatus.style.color = 'var(--success-text)';
        if (els.authReconnectBtn) els.authReconnectBtn.classList.add('hidden');
      } else if (cloudOffline) {
        const supa = store.getSupabaseStatus();
        els.authCloudStatus.textContent = `ไม่สามารถเชื่อมต่อฐานข้อมูลกลาง (${supa.error || 'ขาดการเชื่อมต่อ'}) — ข้อมูลอาจไม่ตรงกับเครื่องอื่น`;
        els.authCloudStatus.style.color = 'var(--danger-text)';
        if (els.authReconnectBtn) els.authReconnectBtn.classList.remove('hidden');
      } else if (store.useServer) {
        els.authCloudStatus.textContent = 'โหมดฐานข้อมูลเซิร์ฟเวอร์ในเครื่องพร้อมใช้งาน';
        els.authCloudStatus.style.color = 'var(--text-muted)';
        if (els.authReconnectBtn) els.authReconnectBtn.classList.add('hidden');
      } else {
        els.authCloudStatus.textContent = '';
        if (els.authReconnectBtn) els.authReconnectBtn.classList.add('hidden');
      }
    }

    if (els.cloudWarning) {
      if (cloudOffline) {
        els.cloudWarning.innerHTML = '<strong>⚠ ไม่สามารถเชื่อมต่อฐานข้อมูลกลาง (Supabase) ได้ในขณะนี้</strong> — ระบบกำลังพยายามเชื่อมต่อใหม่อัตโนมัติ ข้อมูลที่เห็นอาจไม่อัปเดตตรงกับเครื่องอื่น';
        els.cloudWarning.classList.remove('hidden');
      } else {
        els.cloudWarning.classList.add('hidden');
        els.cloudWarning.innerHTML = '';
      }
    }
  }

  function renderStudentView() {
    renderRealtimeBadge();
    const student = getCurrentStudent();
    if (!student) {
      currentStudentId = null;
      if (!store.isCloudOffline()) {
        try {
          sessionStorage.removeItem(CFG.STUDENT_SESSION_KEY);
        } catch (_e) {}
      }
      els.dashView.classList.add('hidden');
      els.authView.classList.remove('hidden');
      return;
    }

    els.authView.classList.add('hidden');
    els.dashView.classList.remove('hidden');

    if (student.isBanned) {
      const durationText = U.formatBanDurationText(student);
      const reasonText = student.banReason ? String(student.banReason).trim() : '';
      els.banBanner.innerHTML = `
        <div style="display: flex; flex-direction: column; gap: 4px;">
          <strong style="font-size: 1rem;">บัญชีของท่านถูกแบน — ไม่สามารถสมัครเข้าร่วมกิจกรรมได้</strong>
          <div>ระยะเวลาที่โดนแบน: <strong>${U.escapeHtml(durationText)}</strong></div>
          ${reasonText ? `<div>เหตุผลที่โดนแบน: <strong>${U.escapeHtml(reasonText)}</strong></div>` : ''}
          <div style="font-size: 0.85rem; opacity: 0.9;">ท่านยังสามารถเข้าสู่ระบบเพื่อดูข้อมูลและประวัติกิจกรรมได้ตามปกติ หากต้องการสอบถามกรุณาติดต่องานบริการและสวัสดิการนักศึกษา</div>
        </div>
      `;
      els.banBanner.classList.remove('hidden');
    } else {
      els.banBanner.classList.add('hidden');
      els.banBanner.innerHTML = '';
    }

    const myRecords = (store.db.records || []).filter((r) => r.studentId === student.id);
    const approvedCnt = myRecords.filter((r) => r.status === 'approved' && !r.termArchived).length;
    const pendingCnt = myRecords.filter((r) => r.status === 'pending' || r.status === 'registered').length;
    const settings = store.db.settings || {};
    const termLabel = String(settings.currentSemester || '').trim();
    if (termLabel) {
      els.semesterTag.textContent = termLabel;
      els.semesterTag.classList.remove('hidden');
    } else if (settings.lastHoursResetAt) {
      els.semesterTag.textContent = 'ภาคเรียนปัจจุบัน (เริ่มนับใหม่)';
      els.semesterTag.classList.remove('hidden');
    } else {
      els.semesterTag.classList.add('hidden');
      els.semesterTag.textContent = '';
    }

    els.navAvatar.src = student.avatar;
    els.navName.textContent = student.fullName;
    els.navId.textContent = `รหัส ${student.studentId}`;

    els.heroAvatar.src = student.avatar;
    els.heroName.textContent = student.fullName;
    els.heroEmail.textContent = student.email;
    els.heroId.textContent = `รหัสนักศึกษา ${student.studentId}`;
    els.heroFaculty.textContent = `${student.faculty} • ${student.major}`;
    els.heroYear.textContent = `ชั้นปีที่ ${student.year}`;
    if (student.phone) {
      els.heroPhone.textContent = `โทร ${student.phone}`;
      els.heroPhone.classList.remove('hidden');
    } else {
      els.heroPhone.classList.add('hidden');
    }

    els.collectedHours.textContent = U.formatHours(student.hours || 0);
    els.approvedCount.textContent = String(approvedCnt);
    els.pendingCount.textContent = String(pendingCnt);

    renderActivitiesGrid(student);
    renderHistoryTable(student);
    if (studentCalendar) {
      studentCalendar.render();
    }
  }

  function renderActivitiesGrid(student) {
    const keyword = els.actSearch.value.trim().toLowerCase();
    const category = els.actCategory.value;

    const activities = U.sortActivitiesUpcoming(
      (store.db.activities || []).filter((act) => {
        if (category !== 'all' && act.category !== category) return false;
        if (keyword) {
          const hay = `${act.title} ${act.location} ${act.description} ${act.category}`.toLowerCase();
          if (!hay.includes(keyword)) return false;
        }
        return true;
      })
    );

    if (!activities.length) {
      els.activitiesGrid.innerHTML = `
        <div class="empty-state" style="grid-column: 1 / -1;">
          <h3>ไม่พบกิจกรรมที่ตรงกับเงื่อนไข</h3>
          <p>ลองเปลี่ยนคำค้นหาหรือเลือกดูทุกหมวดหมู่</p>
        </div>
      `;
      return;
    }

    const records = store.db.records || [];

    els.activitiesGrid.innerHTML = activities
      .map((act) => {
        const myRec = records.find(
          (r) => r.studentId === student.id && r.activityId === act.id && r.status !== 'rejected'
        );
        const participantsCount = records.filter(
          (r) => r.activityId === act.id && r.status !== 'rejected'
        ).length;
        const isFull = act.maxParticipants > 0 && participantsCount >= act.maxParticipants;

        let statusBadge = '<span class="badge badge-blue">เปิดรับสมัคร</span>';
        if (act.status === 'closed') {
          statusBadge = act.autoClosedFull
            ? '<span class="badge badge-warning">ปิดรับสมัคร (เต็มแล้ว)</span>'
            : '<span class="badge badge-warning">ปิดรับสมัคร</span>';
        }
        if (act.status === 'completed') statusBadge = '<span class="badge badge-slate">เสร็จสิ้นแล้ว</span>';

        let actionHtml = '';
        if (myRec) {
          if (myRec.status === 'approved') {
            actionHtml = '<span class="badge badge-success">✓ เข้าร่วมจบงานแล้ว</span>';
          } else if (myRec.status === 'registered') {
            actionHtml = '<span class="badge badge-blue">✓ อนุมัติสมัครแล้ว (รอเช็คชื่อจบงาน)</span>';
          } else {
            actionHtml = `<button type="button" class="btn btn-danger-soft btn-sm" data-cancel-rec="${U.escapeHtml(myRec.id)}">รออนุมัติสมัคร (ยกเลิก)</button>`;
          }
        } else if (act.status !== 'open') {
          const closedLabel = act.status === 'completed'
            ? 'เสร็จสิ้นแล้ว'
            : (act.autoClosedFull || isFull ? 'ปิดรับสมัคร (เต็มแล้ว)' : 'ปิดรับสมัคร');
          actionHtml = `<button type="button" class="btn btn-secondary btn-sm" disabled>${closedLabel}</button>`;
        } else if (isFull) {
          actionHtml = `<button type="button" class="btn btn-secondary btn-sm" disabled>เต็มแล้ว</button>`;
        } else if (student.isBanned) {
          actionHtml = `<button type="button" class="btn btn-danger-soft btn-sm" data-banned-join-notice="1">ถูกแบน — ไม่สามารถสมัครได้</button>`;
        } else {
          actionHtml = `<button type="button" class="btn btn-primary btn-sm" data-join-act="${U.escapeHtml(act.id)}">ลงทะเบียนเข้าร่วม</button>`;
        }

        const capText = act.maxParticipants > 0
          ? `${participantsCount} / ${act.maxParticipants} คน`
          : `${participantsCount} คน (ไม่จำกัด)`;

        const actTermLabel = U.getActivityTermLabel(act, store.db && store.db.settings);
        const catCol = (CFG.CATEGORY_COLORS && CFG.CATEGORY_COLORS[act.category]) || { bg: '#eff6ff', text: '#1d4ed8', border: '#bfdbfe' };
        return `
          <article class="activity-card">
            <div>
              <div class="activity-card-head">
                <span class="badge" style="background: ${catCol.bg}; color: ${catCol.text}; border: 1px solid ${catCol.border};">${U.escapeHtml(act.category)}</span>
                ${statusBadge}
              </div>
              <h3 class="activity-title">${U.escapeHtml(act.title)}</h3>
              <p class="activity-desc">${U.escapeHtml(act.description || 'ไม่มีรายละเอียดเพิ่มเติม')}</p>
              <div class="activity-meta-list">
                <div><strong>ชั่วโมงที่ได้รับ:</strong> <span class="hours-badge" style="font-size: 0.82rem; padding: 2px 8px;">+${U.formatHours(act.hours)} ชม.</span></div>
                <div><strong>ภาคเรียน:</strong> ${U.escapeHtml(actTermLabel)}</div>
                <div><strong>วันที่:</strong> ${U.formatDateThai(act.date)} (${U.escapeHtml(act.time || '-')})</div>
                <div><strong>สถานที่:</strong> ${U.escapeHtml(act.location || '-')}</div>
                <div><strong>ผู้ลงทะเบียน:</strong> ${U.escapeHtml(capText)}</div>
              </div>
            </div>
            <div class="activity-card-foot" style="justify-content: flex-end;">
              ${actionHtml}
            </div>
          </article>
        `;
      })
      .join('');
  }

  function renderHistoryTable(student) {
    const statusFilter = els.historyStatus.value;
    const rows = (store.db.records || [])
      .filter((r) => r.studentId === student.id)
      .filter((r) => statusFilter === 'all' || r.status === statusFilter)
      .sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));

    if (!rows.length) {
      els.historyTbody.innerHTML = `
        <tr>
          <td colspan="7" style="text-align: center; padding: 36px; color: var(--text-muted);">
            ยังไม่มีประวัติการเข้าร่วมกิจกรรมในหมวดนี้
          </td>
        </tr>
      `;
      return;
    }

    els.historyTbody.innerHTML = rows
      .map((r) => {
        const meta = U.getRecordStatusMeta(r.status);
        const statusBadge = `<span class="badge ${meta.badgeClass}">${U.escapeHtml(meta.label)}</span>`;
        const hrs = U.roundHours(r.hours || 0);
        const hrsText = hrs >= 0 ? `+${U.formatHours(hrs)} ชม.` : `${U.formatHours(hrs)} ชม.`;
        const hrsStyle = r.status === 'approved'
          ? (hrs >= 0 ? 'color: var(--success-text); font-weight: 700;' : 'color: #dc2626; font-weight: 700;')
          : 'color: var(--text-muted);';

        const manageHtml = r.status === 'pending'
          ? `<button type="button" class="btn btn-danger-soft btn-sm" data-cancel-rec="${U.escapeHtml(r.id)}">ยกเลิก</button>`
          : '<span class="cell-sub">-</span>';

        return `
          <tr>
            <td style="white-space: nowrap;">${U.formatDateThai(r.date)}</td>
            <td>
              <div class="cell-title">${U.escapeHtml(r.title)}</div>
              ${r.updatedBy === 'admin' ? '<div class="cell-sub">บันทึกโดยเจ้าหน้าที่</div>' : ''}
              ${
                (() => {
                  const tLabel = U.getRecordTermLabel(r, store.db && store.db.settings);
                  return r.termArchived
                    ? `<div class="cell-sub"><span class="badge badge-slate">${U.escapeHtml(tLabel)} (ภาคเรียนก่อน)</span></div>`
                    : `<div class="cell-sub"><span class="badge badge-blue">${U.escapeHtml(tLabel)}</span></div>`;
                })()
              }
            </td>
            <td><span class="badge badge-slate">${U.escapeHtml(r.category || '-')}</span></td>
            <td style="white-space: nowrap; ${hrsStyle}">${hrsText}</td>
            <td>${statusBadge}</td>
            <td>${U.escapeHtml(r.note || '-')}</td>
            <td>${manageHtml}</td>
          </tr>
        `;
      })
      .join('');
  }

  function switchStudentTab(tabName) {
    activeStudentTab = tabName;
    els.stuTabButtons.forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.stuTab === tabName);
    });
    els.tabActivitiesSec.classList.toggle('hidden', tabName !== 'activities');
    els.tabCalendarSec.classList.toggle('hidden', tabName !== 'calendar');
    els.tabHistorySec.classList.toggle('hidden', tabName !== 'history');
    if (tabName === 'calendar' && studentCalendar) {
      studentCalendar.render();
    }
  }

  function openProfileModal() {
    const student = getCurrentStudent();
    if (!student) return;
    editAvatarDataUrl = student.avatar;
    els.editAvatarPreview.innerHTML = `<img src="${student.avatar}" alt="รูปโปรไฟล์">`;
    els.editEmail.value = student.email;
    els.editStudentId.value = student.studentId;
    els.editFullname.value = student.fullName;
    els.editFaculty.value = student.faculty;
    els.editMajor.value = student.major;
    els.editYear.value = student.year || '1';
    if (![...els.editYear.options].some((o) => o.value === els.editYear.value)) {
      els.editYear.value = student.year === '5' ? '4' : '1';
    }
    els.editPhone.value = student.phone || '';
    els.profileModal.classList.remove('hidden');
  }

  function closeProfileModal() {
    els.profileModal.classList.add('hidden');
  }

  function showJoinError(msg) {
    if (!msg) {
      els.joinModalError.classList.add('hidden');
      els.joinModalError.textContent = '';
      return;
    }
    els.joinModalError.textContent = msg;
    els.joinModalError.classList.remove('hidden');
    els.joinModalError.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  function openJoinActivityModal(activityId) {
    const student = getCurrentStudent();
    if (!student) return;
    if (student.isBanned) {
      U.showToast(U.getStudentBanMessage(student), 'error');
      return;
    }
    const act = (store.db.activities || []).find((a) => a.id === activityId);
    if (!act) {
      U.showToast('ไม่พบกิจกรรมที่เลือก', 'error');
      return;
    }
    showJoinError('');
    els.joinActId.value = act.id;
    els.joinActSummary.innerHTML = `
      <div>
        <strong style="color: var(--blue-950); font-size: 1rem;">${U.escapeHtml(act.title)}</strong>
        <div style="font-size: 0.85rem; margin-top: 4px; color: var(--text-secondary);">
          วันที่จัด: ${U.formatDateThai(act.date)} (${U.escapeHtml(act.time || '-')}) • สถานที่: ${U.escapeHtml(act.location || '-')}
        </div>
      </div>
    `;
    els.joinStudentId.value = student.studentId || '';
    els.joinFullname.value = student.fullName || '';
    els.joinPhone.value = student.phone || '';
    els.joinEmail.value = student.email || '';
    const targetFaculty = student.faculty || CFG.FACULTIES[0];
    els.joinFaculty.value = [...els.joinFaculty.options].some((o) => o.value === targetFaculty)
      ? targetFaculty
      : CFG.FACULTIES[0];
    els.joinMajor.value = student.major || '';
    const targetYear = String(student.year || '1');
    els.joinYear.value = [...els.joinYear.options].some((o) => o.value === targetYear)
      ? targetYear
      : '1';
    els.joinNote.value = '';
    els.joinModal.classList.remove('hidden');
    if (!els.joinPhone.value) {
      els.joinPhone.focus();
    }
  }

  function closeJoinActivityModal() {
    els.joinModal.classList.add('hidden');
  }

  function openActivityDetailModal(activityId) {
    const student = getCurrentStudent();
    const act = (store.db.activities || []).find((a) => a.id === activityId);
    if (!student || !act) return;

    if (student.isBanned) {
      const durationText = U.formatBanDurationText(student);
      U.showToast(`บัญชีของท่านถูกแบน (${durationText}) — ไม่สามารถสมัครเข้าร่วมกิจกรรมได้`, 'error');
      return;
    }

    const records = store.db.records || [];
    const myRec = records.find(
      (r) => r.studentId === student.id && r.activityId === act.id && r.status !== 'rejected'
    );
    const participantsCount = records.filter(
      (r) => r.activityId === act.id && r.status !== 'rejected'
    ).length;
    const isFull = act.maxParticipants > 0 && participantsCount >= act.maxParticipants;

    let statusBadge = '<span class="badge badge-blue">เปิดรับสมัคร</span>';
    if (act.status === 'closed') {
      statusBadge = act.autoClosedFull
        ? '<span class="badge badge-warning">ปิดรับสมัคร (เต็มแล้ว)</span>'
        : '<span class="badge badge-warning">ปิดรับสมัคร</span>';
    }
    if (act.status === 'completed') statusBadge = '<span class="badge badge-slate">เสร็จสิ้นแล้ว</span>';

    const capText = act.maxParticipants > 0
      ? `${participantsCount} / ${act.maxParticipants} คน`
      : `${participantsCount} คน (ไม่จำกัด)`;
    const catCol = (CFG.CATEGORY_COLORS && CFG.CATEGORY_COLORS[act.category]) || { bg: '#eff6ff', text: '#1d4ed8', border: '#bfdbfe' };
    const descText = (act.description || '').trim() || 'ไม่ได้ระบุรายละเอียดเพิ่มเติม';
    const hoursBadge = `+${U.formatHours(act.hours)} ชม.`;
    const actTermLabel = U.getActivityTermLabel(act, store.db && store.db.settings);

    els.actDetailBody.innerHTML = `
      <div style="display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 8px; margin-bottom: 10px;">
        <div style="display: flex; align-items: center; gap: 6px; flex-wrap: wrap;">
          <span class="badge" style="background: ${catCol.bg}; color: ${catCol.text}; border: 1px solid ${catCol.border};">${U.escapeHtml(act.category)}</span>
          ${statusBadge}
        </div>
        <span class="hours-badge">${hoursBadge}</span>
      </div>

      <h4 style="margin: 0 0 12px; font-size: 1.18rem; color: #0f172a; line-height: 1.4;">${U.escapeHtml(act.title)}</h4>

      <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 12px 14px; margin-bottom: 12px;">
        <div style="font-size: 0.84rem; font-weight: 700; color: #1e3a8a; margin-bottom: 6px;">รายละเอียดงาน / กิจกรรม</div>
        <div style="white-space: pre-wrap; word-break: break-word; color: #334155; font-size: 0.94rem; line-height: 1.65;">${U.escapeHtml(descText)}</div>
      </div>

      <div class="activity-meta-list">
        <div><strong>ชั่วโมงที่ได้รับ:</strong> <span class="hours-badge" style="font-size: 0.82rem; padding: 2px 8px;">${hoursBadge}</span></div>
        <div><strong>ภาคเรียน / ปีการศึกษา:</strong> ${U.escapeHtml(actTermLabel)}</div>
        <div><strong>วันจัดกิจกรรม:</strong> ${U.formatDateThai(act.date)}</div>
        <div><strong>เวลา:</strong> ${U.escapeHtml(act.time || '-')}</div>
        <div><strong>สถานที่จัดกิจกรรม:</strong> ${U.escapeHtml(act.location || '-')}</div>
        <div><strong>จำนวนที่เปิดรับ:</strong> ${U.escapeHtml(capText)}</div>
      </div>

      <div style="background: #eff6ff; border: 1px solid #bfdbfe; border-radius: 10px; padding: 12px 14px; margin-top: 12px; color: #1e3a8a; font-size: 0.87rem; line-height: 1.6;">
        <div style="font-weight: 700; margin-bottom: 4px;">ข้อควรทราบก่อนลงสมัคร</div>
        <ul style="margin: 0; padding-left: 18px;">
          <li>กรุณาตรวจสอบวัน เวลา สถานที่ และรายละเอียดงานให้เรียบร้อยก่อนกดสมัครเข้าร่วม</li>
          <li>ชั่วโมงกิจกรรม (${hoursBadge}) จะถูกบันทึกให้เมื่อแอดมินอนุมัติสมัครและเช็คชื่อหลังจบงานแล้ว</li>
        </ul>
      </div>
    `;

    pendingJoinActivityId = act.id;
    const canJoin = !myRec && act.status === 'open' && !isFull;
    els.proceedToJoinBtn.disabled = !canJoin;
    if (myRec) {
      els.proceedToJoinBtn.textContent = 'คุณได้ลงทะเบียนกิจกรรมนี้แล้ว';
    } else if (act.status !== 'open' || isFull) {
      els.proceedToJoinBtn.textContent = isFull || act.autoClosedFull ? 'กิจกรรมเต็มแล้ว' : 'ปิดรับสมัครแล้ว';
    } else {
      els.proceedToJoinBtn.textContent = 'รับทราบรายละเอียด — ไปหน้ากรอกสมัคร';
    }

    els.actDetailModal.classList.remove('hidden');
  }

  function closeActivityDetailModal(clearPending = true) {
    els.actDetailModal.classList.add('hidden');
    if (clearPending) {
      pendingJoinActivityId = null;
    }
  }

  async function handleStudentActionError(err) {
    U.showToast(err.message, 'error');
    if (err && err.banned) {
      try {
        await store.refresh();
      } catch (_e) {
        // ignore refresh failure
      }
      renderStudentView();
    }
  }

  function bindEvents() {
    // สลับแสดง/ซ่อนรหัสผ่าน
    document.querySelectorAll('[data-toggle-pw]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = document.getElementById(btn.dataset.togglePw);
        if (!target) return;
        const isPw = target.type === 'password';
        target.type = isPw ? 'text' : 'password';
        btn.textContent = isPw ? 'ซ่อน' : 'แสดง';
      });
    });

    els.tabLoginBtn.addEventListener('click', () => switchAuthMode('login'));
    els.tabRegisterBtn.addEventListener('click', () => switchAuthMode('register'));

    els.regEmail.addEventListener('input', validateRegEmailLive);

    // อัปโหลดรูปโปรไฟล์ (บังคับตอนลงทะเบียน)
    els.regAvatarBtn.addEventListener('click', () => els.regAvatarInput.click());
    els.regAvatarPreview.addEventListener('click', () => els.regAvatarInput.click());
    els.regAvatarPreview.style.cursor = 'pointer';

    els.regAvatarInput.addEventListener('change', async (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      try {
        const dataUrl = await U.processProfileImage(file);
        const approxKb = Math.max(0.5, ((String(dataUrl).split(',')[1] || '').length * 0.75) / 1024);
        regAvatarDataUrl = dataUrl;
        els.regAvatarPreview.innerHTML = `<img src="${dataUrl}" alt="ตัวอย่างรูปโปรไฟล์">`;
        els.regAvatarCard.classList.add('has-image');
        els.regAvatarCard.classList.remove('is-invalid');
        els.regAvatarStatus.className = 'form-hint valid';
        els.regAvatarStatus.textContent = `✓ ตั้งรูปโปรไฟล์เรียบร้อย (${approxKb.toFixed(1)} KB)`;
        showAuthError('');
      } catch (err) {
        U.showToast(err.message, 'error');
      }
    });

    // ส่งฟอร์มลงทะเบียน
    els.registerForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      showAuthError('');

      if (!U.isValidProfileImage(regAvatarDataUrl)) {
        els.regAvatarCard.classList.add('is-invalid');
        showAuthError('กรุณาอัปโหลดรูปโปรไฟล์ก่อนลงทะเบียน (ระบบบังคับตั้งรูปโปรไฟล์)');
        els.regAvatarCard.scrollIntoView({ behavior: 'smooth', block: 'center' });
        return;
      }

      if (!validateRegEmailLive()) {
        const domainsText = store.getAllowedDomains().map((d) => '@' + d).join(', ');
        showAuthError(`กรุณาใช้อีเมลมหาวิทยาลัย (${domainsText}) เท่านั้น`);
        els.regEmail.focus();
        return;
      }

      const password = els.regPassword.value;
      const confirmPw = els.regConfirmPassword.value;
      if (password !== confirmPw) {
        showAuthError('รหัสผ่านและยืนยันรหัสผ่านไม่ตรงกัน');
        els.regConfirmPassword.focus();
        return;
      }

      const regSubmitBtn = document.getElementById('reg-submit-btn');
      if (regSubmitBtn) regSubmitBtn.disabled = true;
      try {
        const student = await store.registerStudent({
          avatar: regAvatarDataUrl,
          email: els.regEmail.value,
          studentId: els.regStudentId.value,
          fullName: els.regFullname.value,
          faculty: els.regFaculty.value,
          major: els.regMajor.value,
          year: els.regYear.value,
          phone: els.regPhone.value,
          password
        });

        currentStudentId = student.id;
        store.setClientContext({ role: 'student', studentId: student.id });
        try {
          sessionStorage.setItem(CFG.STUDENT_SESSION_KEY, student.id);
        } catch (_err) {
          // ignore storage restrictions
        }
        els.registerForm.reset();
        regAvatarDataUrl = '';
        els.regAvatarPreview.innerHTML = '<span>ยังไม่มี<br>รูปโปรไฟล์</span>';
        els.regAvatarCard.classList.remove('has-image', 'is-invalid');
        els.regAvatarStatus.className = 'form-hint';
        els.regAvatarStatus.textContent = 'ยังไม่ได้เลือกรูป';
        els.regEmail.classList.remove('is-valid', 'is-invalid');

        U.showToast('ลงทะเบียนนักศึกษาสำเร็จ ยินดีต้อนรับเข้าสู่ระบบ!', 'success');
        renderStudentView();
      } catch (err) {
        showAuthError(err.message);
      } finally {
        if (regSubmitBtn) regSubmitBtn.disabled = false;
      }
    });

    // ส่งฟอร์มเข้าสู่ระบบนักศึกษา
    els.loginForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      showAuthError('');
      const loginSubmitBtn = els.loginForm.querySelector('button[type="submit"]');
      if (loginSubmitBtn && loginSubmitBtn.disabled) return;
      if (loginSubmitBtn) loginSubmitBtn.disabled = true;
      try {
        const student = await store.loginStudent(els.loginIdentifier.value, els.loginPassword.value);
        currentStudentId = student.id;
        store.setClientContext({ role: 'student', studentId: student.id });
        try {
          sessionStorage.setItem(CFG.STUDENT_SESSION_KEY, student.id);
        } catch (_err) {
          // ignore storage restrictions
        }
        els.loginForm.reset();
        if (student.isBanned) {
          U.showToast(U.getStudentBanMessage(student), 'error');
        } else {
          U.showToast(`ยินดีต้อนรับ ${student.fullName}`, 'success');
        }
        renderStudentView();
      } catch (err) {
        showAuthError(err.message);
      } finally {
        if (loginSubmitBtn) loginSubmitBtn.disabled = false;
      }
    });

    els.logoutBtn.addEventListener('click', () => {
      currentStudentId = null;
      store.setClientContext({ role: 'student', studentId: null });
      try {
        sessionStorage.removeItem(CFG.STUDENT_SESSION_KEY);
      } catch (_err) {
        // ignore storage restrictions
      }
      renderStudentView();
      U.showToast('ออกจากระบบเรียบร้อยแล้ว', 'info');
    });

    els.stuTabButtons.forEach((btn) => {
      btn.addEventListener('click', () => switchStudentTab(btn.dataset.stuTab));
    });

    els.actSearch.addEventListener('input', () => {
      const s = getCurrentStudent();
      if (s) renderActivitiesGrid(s);
    });
    els.actCategory.addEventListener('change', () => {
      const s = getCurrentStudent();
      if (s) renderActivitiesGrid(s);
    });
    els.historyStatus.addEventListener('change', () => {
      const s = getCurrentStudent();
      if (s) renderHistoryTable(s);
    });

    // คลิกเข้าร่วมหรือยกเลิกกิจกรรม (Delegation)
    document.addEventListener('click', async (e) => {
      const bannedBtn = e.target.closest('[data-banned-join-notice]');
      if (bannedBtn) {
        const student = getCurrentStudent();
        if (student) {
          U.showToast(U.getStudentBanMessage(student), 'error');
        }
        return;
      }

      const joinBtn = e.target.closest('[data-join-act]');
      if (joinBtn) {
        openActivityDetailModal(joinBtn.dataset.joinAct);
        return;
      }

      const cancelBtn = e.target.closest('[data-cancel-rec]');
      if (cancelBtn) {
        if (cancelBtn.disabled) return;
        const student = getCurrentStudent();
        if (!student) return;
        if (!confirm('ต้องการยกเลิกการลงทะเบียนกิจกรรมนี้ใช่หรือไม่?')) return;
        cancelBtn.disabled = true;
        try {
          await store.cancelActivityRegistration(student.id, cancelBtn.dataset.cancelRec);
          U.showToast('ยกเลิกการลงทะเบียนแล้ว', 'info');
          renderStudentView();
        } catch (err) {
          await handleStudentActionError(err);
        } finally {
          cancelBtn.disabled = false;
        }
      }
    });

    els.closeActDetailBtn.addEventListener('click', () => closeActivityDetailModal(true));
    els.cancelActDetailBtn.addEventListener('click', () => closeActivityDetailModal(true));
    els.proceedToJoinBtn.addEventListener('click', () => {
      const actId = pendingJoinActivityId;
      closeActivityDetailModal(false);
      if (actId) {
        openJoinActivityModal(actId);
      }
    });
    els.joinBackDetailBtn.addEventListener('click', () => {
      const actId = pendingJoinActivityId;
      closeJoinActivityModal();
      if (actId) {
        openActivityDetailModal(actId);
      }
    });
    els.closeJoinBtn.addEventListener('click', closeJoinActivityModal);
    els.cancelJoinBtn.addEventListener('click', closeJoinActivityModal);

    els.joinForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      showJoinError('');
      const student = getCurrentStudent();
      if (!student) return;
      const submitBtn = els.joinForm.querySelector('button[type="submit"]');
      if (submitBtn && submitBtn.disabled) return;
      const prevText = submitBtn ? submitBtn.textContent : '';
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = 'กำลังส่งใบสมัคร...';
      }
      try {
        const joinedActId = els.joinActId.value;
        await store.joinActivity(student.id, joinedActId, {
          applicantStudentId: els.joinStudentId.value,
          applicantName: els.joinFullname.value,
          applicantPhone: els.joinPhone.value,
          applicantEmail: els.joinEmail.value,
          applicantFaculty: els.joinFaculty.value,
          applicantMajor: els.joinMajor.value,
          applicantYear: els.joinYear.value,
          applicantNote: els.joinNote.value
        });
        closeJoinActivityModal();
        const updatedAct = (store.db.activities || []).find((a) => a.id === joinedActId);
        if (updatedAct && updatedAct.status === 'closed' && updatedAct.autoClosedFull) {
          U.showToast('ส่งใบสมัครเข้าร่วมกิจกรรมเรียบร้อยแล้ว (กิจกรรมครบจำนวนและปิดรับสมัครอัตโนมัติแล้ว)', 'success');
        } else {
          U.showToast('ส่งใบสมัครเข้าร่วมกิจกรรมเรียบร้อยแล้ว รอแอดมินอนุมัติ', 'success');
        }
        renderStudentView();
      } catch (err) {
        showJoinError(err.message);
        await handleStudentActionError(err);
      } finally {
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = prevText || 'ยืนยันสมัครเข้าร่วมกิจกรรม';
        }
      }
    });

    // แก้ไขโปรไฟล์นักศึกษา
    els.openProfileBtn.addEventListener('click', openProfileModal);
    els.closeProfileBtn.addEventListener('click', closeProfileModal);
    els.cancelProfileBtn.addEventListener('click', closeProfileModal);

    els.editAvatarBtn.addEventListener('click', () => els.editAvatarInput.click());
    els.editAvatarInput.addEventListener('change', async (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      try {
        const dataUrl = await U.processProfileImage(file);
        editAvatarDataUrl = dataUrl;
        els.editAvatarPreview.innerHTML = `<img src="${dataUrl}" alt="รูปโปรไฟล์ใหม่">`;
      } catch (err) {
        U.showToast(err.message, 'error');
      }
    });

    els.editProfileForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const student = getCurrentStudent();
      if (!student) return;
      const submitBtn = els.editProfileForm.querySelector('button[type="submit"]');
      if (submitBtn && submitBtn.disabled) return;
      if (submitBtn) submitBtn.disabled = true;
      try {
        await store.updateStudentProfile(student.id, {
          avatar: editAvatarDataUrl,
          fullName: els.editFullname.value,
          faculty: els.editFaculty.value,
          major: els.editMajor.value,
          year: els.editYear.value,
          phone: els.editPhone.value
        });
        closeProfileModal();
        U.showToast('อัปเดตโปรไฟล์เรียบร้อยแล้ว', 'success');
        renderStudentView();
      } catch (err) {
        await handleStudentActionError(err);
      } finally {
        if (submitBtn) submitBtn.disabled = false;
      }
    });

    const handleManualSync = async (btn) => {
      if (btn && btn.disabled) return;
      if (btn) btn.disabled = true;
      try {
        if (store.isCloudOffline()) {
          await store.init();
          if (store.isCloudOffline()) {
            throw new Error(store.getSupabaseStatus().error || 'ยังไม่สามารถเชื่อมต่อฐานข้อมูลกลางได้');
          }
        } else {
          await store.refresh();
        }
        renderStudentView();
        U.showToast('อัปเดตข้อมูลล่าสุดจากฐานข้อมูลกลางแล้ว', 'success');
      } catch (err) {
        renderRealtimeBadge();
        U.showToast((err && err.message) || 'ซิงก์ข้อมูลไม่สำเร็จ', 'error');
      } finally {
        if (btn) btn.disabled = false;
      }
    };

    if (els.authReconnectBtn) {
      els.authReconnectBtn.addEventListener('click', () => handleManualSync(els.authReconnectBtn));
    }
    if (els.syncBtn) {
      els.syncBtn.addEventListener('click', () => handleManualSync(els.syncBtn));
    }
  }

  async function init() {
    populateSelectOptions();
    studentCalendar = new window.ActivityCalendar(els.calendarRoot, {
      mode: 'student',
      getActivities: () => (store.db && store.db.activities) || [],
      getRecords: () => (store.db && store.db.records) || [],
      getCurrentStudent,
      onJoinActivity: async (activityId) => {
        openActivityDetailModal(activityId);
      },
      onCancelRecord: async (recordId) => {
        const student = getCurrentStudent();
        if (!student) return;
        if (!confirm('ต้องการยกเลิกการลงทะเบียนกิจกรรมนี้ใช่หรือไม่?')) return;
        try {
          await store.cancelActivityRegistration(student.id, recordId);
          U.showToast('ยกเลิกการลงทะเบียนแล้ว', 'info');
          renderStudentView();
        } catch (err) {
          await handleStudentActionError(err);
        }
      }
    });
    let savedId = null;
    try {
      savedId = sessionStorage.getItem(CFG.STUDENT_SESSION_KEY);
    } catch (_err) {
      savedId = null;
    }
    store.setClientContext({ role: 'student', studentId: savedId || null });
    bindEvents();
    await store.init();

    if (!currentStudentId && savedId && store.db.students.some((s) => s.id === savedId)) {
      currentStudentId = savedId;
    } else if (!currentStudentId && savedId && !store.isCloudOffline()) {
      store.setClientContext({ role: 'student', studentId: null });
    }
    renderStudentView();

    let lastRealtimeHours = null;
    let lastRealtimeBanned = null;
    const syncSnapshots = () => {
      const st = getCurrentStudent();
      lastRealtimeHours = st ? U.roundHours(st.hours || 0) : null;
      lastRealtimeBanned = st ? Boolean(st.isBanned) : null;
    };
    syncSnapshots();

    store.subscribe((evt) => {
      renderRealtimeBadge();
      if (evt && evt.statusOnly) return;

      if (!currentStudentId && store.db && Array.isArray(store.db.students)) {
        try {
          const pendingSavedId = sessionStorage.getItem(CFG.STUDENT_SESSION_KEY);
          if (pendingSavedId && store.db.students.some((s) => s.id === pendingSavedId)) {
            currentStudentId = pendingSavedId;
            store.setClientContext({ role: 'student', studentId: pendingSavedId });
          }
        } catch (_err) {}
      }

      const curStu = getCurrentStudent();
      if (curStu) {
        const nextHrs = U.roundHours(curStu.hours || 0);
        const nextBanned = Boolean(curStu.isBanned);
        if (lastRealtimeHours !== null && nextHrs !== lastRealtimeHours) {
          U.showToast(`อัปเดตชั่วโมงสะสมล่าสุด: ${U.formatHours(nextHrs)} ชั่วโมง`, 'info');
        }
        if (lastRealtimeBanned !== null && nextBanned !== lastRealtimeBanned) {
          U.showToast(nextBanned ? 'บัญชีของคุณถูกจำกัดสิทธิ์การสมัครชั่วคราว' : 'บัญชีของคุณได้รับการปลดแบนแล้ว', nextBanned ? 'error' : 'success');
        }
      }
      syncSnapshots();
      renderStudentView();
      if (pendingJoinActivityId && !els.actDetailModal.classList.contains('hidden')) {
        openActivityDetailModal(pendingJoinActivityId);
      }
    });
  }

  init();
})();
