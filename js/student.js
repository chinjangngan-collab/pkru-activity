/**
 * สคริปต์ควบคุมหน้านักศึกษา (ระบบลงทะเบียนและติดตามชั่วโมงกิจกรรม)
 * แยกออกจากระบบแอดมินโดยสมบูรณ์
 */
(function () {
  'use strict';

  const CFG = window.APP_CONFIG;
  const U = window.ActivityUtils;
  const store = window.activityStore;
  const DEFAULT_AVATAR_SVG = "data:image/svg+xml;charset=utf-8,%3Csvg%20xmlns='http://www.w3.org/2000/svg'%20viewBox='0%200%2040%2040'%3E%3Crect%20width='40'%20height='40'%20fill='%23dbeafe'/%3E%3Ccircle%20cx='20'%20cy='15'%20r='7'%20fill='%2360a5fa'/%3E%3Cpath%20d='M8%2036c0-6.6%205.4-11%2012-11s12%204.4%2012%2011'%20fill='%2360a5fa'/%3E%3C/svg%3E";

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
    openForgotBtn: document.getElementById('open-forgot-password-btn'),
    forgotModal: document.getElementById('forgot-password-modal'),
    closeForgotBtn: document.getElementById('close-forgot-modal'),
    cancelForgotBtn: document.getElementById('cancel-forgot-modal'),
    forgotForm: document.getElementById('forgot-password-form'),
    forgotStepper: document.getElementById('forgot-otp-stepper'),
    forgotErrorBox: document.getElementById('forgot-error-box'),
    forgotInfoBox: document.getElementById('forgot-info-box'),
    forgotDemoSmsBox: document.getElementById('forgot-demo-sms-box'),
    forgotStep1: document.getElementById('forgot-step-1'),
    forgotStep2: document.getElementById('forgot-step-2'),
    forgotStep3: document.getElementById('forgot-step-3'),
    forgotStep4: document.getElementById('forgot-step-4'),
    forgotPhone: document.getElementById('forgot-phone'),
    forgotPhoneDisplay: document.getElementById('forgot-phone-display'),
    forgotChangePhoneBtn: document.getElementById('forgot-change-phone-btn'),
    forgotOtpTimer: document.getElementById('forgot-otp-timer'),
    forgotOtpInput: document.getElementById('forgot-otp-input'),
    forgotResendOtpBtn: document.getElementById('forgot-resend-otp-btn'),
    forgotSendOtpBtn: document.getElementById('forgot-send-otp-btn'),
    forgotVerifyOtpBtn: document.getElementById('forgot-verify-otp-btn'),
    forgotSubmitBtn: document.getElementById('forgot-submit-btn'),
    forgotDoneLoginBtn: document.getElementById('forgot-done-login-btn'),
    forgotNewPassword: document.getElementById('forgot-new-password'),
    forgotConfirmPassword: document.getElementById('forgot-confirm-password'),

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
    btnExportHistoryPdf: document.getElementById('btn-stu-export-history-pdf'),
    stuPdfIframe: document.getElementById('stu-pdf-print-iframe'),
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
    profileRequestBox: document.getElementById('profile-request-box'),
    profileRequestStatus: document.getElementById('profile-request-status'),
    btnOpenProfileRequest: document.getElementById('btn-open-profile-request'),
    profileRequestPanel: document.getElementById('profile-request-panel'),
    profileRequestError: document.getElementById('profile-request-error'),
    reqNewEmail: document.getElementById('req-new-email'),
    reqNewStudentId: document.getElementById('req-new-student-id'),
    reqChangeReason: document.getElementById('req-change-reason'),
    btnCloseProfileRequest: document.getElementById('btn-close-profile-request'),
    btnSubmitProfileRequest: document.getElementById('btn-submit-profile-request'),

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

    els.navAvatar.src = student.avatar || DEFAULT_AVATAR_SVG;
    els.navName.textContent = student.fullName;
    els.navId.textContent = `รหัส ${student.studentId}`;

    els.heroAvatar.src = student.avatar || DEFAULT_AVATAR_SVG;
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
    if (els.profileModal && !els.profileModal.classList.contains('hidden')) {
      els.editEmail.value = student.email;
      els.editStudentId.value = student.studentId;
      renderProfileRequestSection(student);
    }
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
          } else {
            const badgeHtml = myRec.status === 'registered'
              ? '<span class="badge badge-blue">✓ อนุมัติสมัครแล้ว (รอเช็คชื่อจบงาน)</span>'
              : '<span class="badge badge-warning">รออนุมัติสมัคร</span>';
            const cancelCheck = U.canStudentCancelRecord(myRec, act);
            const cancelBtnHtml = cancelCheck.allowed
              ? `<button type="button" class="btn btn-danger-soft btn-sm" data-cancel-rec="${U.escapeHtml(myRec.id)}">ยกเลิกกิจกรรม</button>`
              : `<button type="button" class="btn btn-secondary btn-sm" disabled title="${U.escapeHtml(cancelCheck.reason)}">ยกเลิกกิจกรรม (ถึงวันงานแล้ว)</button>`;
            actionHtml = `${badgeHtml} ${cancelBtnHtml}`;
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
            <div class="activity-card-foot" style="justify-content: flex-end; gap: 8px; flex-wrap: wrap;">
              ${actionHtml}
            </div>
          </article>
        `;
      })
      .join('');
  }

  function buildStudentProofPdfHtml({ student, recordsList, singleRecord, filterLabel, settings }) {
    const actMap = new Map((store.db && store.db.activities ? store.db.activities : []).map((a) => [a.id, a]));
    const approvedList = recordsList.filter((r) => r.status === 'approved');
    const approvedHours = U.roundHours(
      approvedList.reduce((sum, r) => sum + (Number(r.hours) || 0), 0)
    );
    const currentTerm = (settings && settings.currentSemester) || 'ภาคเรียนปัจจุบัน';
    const printedAt = U.formatDateTimeThai(new Date().toISOString());
    const docSubtitle = singleRecord
      ? `หลักฐานยืนยันการเข้าร่วมกิจกรรมเฉพาะรายการ (${U.escapeHtml(singleRecord.title || '-')})`
      : `สรุปประวัติการเข้าร่วมกิจกรรม (${U.escapeHtml(filterLabel || 'ทุกสถานะ')})`;

    const avatarHtml = student.avatar
      ? `<img src="${U.escapeHtml(student.avatar)}" alt="รูปนักศึกษา" class="stu-photo" />`
      : '';

    const rowsHtml = recordsList
      .map((r, idx) => {
        const act = r.activityId ? actMap.get(r.activityId) : null;
        const venueText = (act && act.location) ? act.location : '';
        const timeText = (act && act.time) ? ` เวลา ${act.time} น.` : '';
        const termText = U.getRecordTermLabel(r, settings);
        const statusMeta = U.getRecordStatusMeta(r.status);
        const statusColor = r.status === 'approved'
          ? '#166534'
          : (r.status === 'rejected' ? '#991b1b' : (r.status === 'registered' ? '#1d4ed8' : '#92400e'));
        const detailLines = [
          venueText ? `สถานที่: ${U.escapeHtml(venueText)}` : '',
          termText ? `ภาคเรียน: ${U.escapeHtml(termText)}` : ''
        ].filter(Boolean).join('<br>');

        return `
          <tr>
            <td class="col-center">${idx + 1}</td>
            <td>${U.escapeHtml(U.formatDateThai(r.date))}${timeText ? `<div class="sub">${U.escapeHtml(timeText)}</div>` : ''}</td>
            <td>
              <strong>${U.escapeHtml(r.title || '-')}</strong>
              ${detailLines ? `<div class="sub">${detailLines}</div>` : ''}
            </td>
            <td>${U.escapeHtml(r.category || '-')}</td>
            <td class="col-center"><strong>${U.escapeHtml(U.formatHours(r.hours || 0))}</strong></td>
            <td class="col-center"><span class="status-pill" style="color:${statusColor};border-color:${statusColor};">${U.escapeHtml(statusMeta.label)}</span></td>
            <td>${U.escapeHtml(r.note || '-')}</td>
          </tr>
        `;
      })
      .join('');

    return `<!DOCTYPE html>
<html lang="th">
<head>
<meta charset="UTF-8">
<title>หลักฐานการเข้าร่วมกิจกรรม_${U.escapeHtml(student.studentId || '')}</title>
<style>
  @page { size: A4 portrait; margin: 0; }
  * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  body { font-family: 'Sarabun', 'TH Sarabun New', 'Tahoma', 'Noto Sans Thai', sans-serif; color: #0f172a; margin: 0; font-size: 13px; line-height: 1.45; }
  .pdf-page-shell { width: 100%; border-collapse: collapse; }
  .pdf-page-spacer td { height: 14mm; border: 0; padding: 0; background: transparent; }
  .pdf-sheet-cell { padding: 0 12mm; border: 0; vertical-align: top; }
  .header { border-bottom: 2px solid #0f172a; padding-bottom: 10px; margin-bottom: 14px; display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; }
  .header h1 { margin: 0 0 3px; font-size: 18px; color: #0f172a; }
  .header p { margin: 0; font-size: 12px; color: #475569; }
  .doc-meta { text-align: right; font-size: 11.5px; color: #475569; white-space: nowrap; }
  .stu-card { border: 1px solid #cbd5e1; border-radius: 8px; padding: 12px 14px; background: #f8fafc; margin-bottom: 12px; display: flex; justify-content: space-between; align-items: center; gap: 14px; }
  .stu-main { display: flex; align-items: center; gap: 12px; flex: 1; min-width: 0; }
  .stu-photo { width: 58px; height: 58px; border-radius: 50%; object-fit: cover; border: 2px solid #cbd5e1; flex-shrink: 0; }
  .stu-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 3px 16px; width: 100%; font-size: 12.5px; }
  .stu-grid .label { color: #64748b; }
  .hours-box { text-align: center; border: 1px solid #bfdbfe; background: #eff6ff; border-radius: 8px; padding: 8px 14px; min-width: 130px; }
  .hours-box .num { font-size: 20px; font-weight: 700; color: #1d4ed8; }
  .hours-box .cap { font-size: 11px; color: #475569; }
  .summary-row { display: flex; gap: 10px; flex-wrap: wrap; margin-bottom: 12px; }
  .sum-pill { border: 1px solid #e2e8f0; border-radius: 6px; padding: 5px 10px; font-size: 12px; background: #ffffff; }
  .data-grid { width: 100%; border-collapse: collapse; margin-bottom: 18px; }
  .data-grid th, .data-grid td { border: 1px solid #cbd5e1; padding: 6px 7px; vertical-align: top; text-align: left; font-size: 12px; word-break: normal; overflow-wrap: break-word; }
  .data-grid thead th { background: #e2e8f0; color: #0f172a; font-weight: 700; text-align: center; }
  .col-center { text-align: center; white-space: nowrap; }
  .sub { font-size: 11px; color: #64748b; margin-top: 2px; }
  .status-pill { display: inline-block; border: 1px solid; border-radius: 999px; padding: 1px 7px; font-size: 11px; font-weight: 600; }
  .cert-note { font-size: 12px; color: #334155; margin-bottom: 18px; padding: 8px 10px; border-left: 3px solid #2563eb; background: #f8fafc; }
  .sign-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 28px; margin-top: 16px; page-break-inside: avoid; }
  .sign-box { text-align: center; font-size: 12px; color: #334155; }
  .sign-line { border-bottom: 1px dotted #475569; height: 34px; margin: 0 auto 6px; width: 78%; }
</style>
</head>
<body>
  <table class="pdf-page-shell">
    <thead class="pdf-page-spacer"><tr><td>&nbsp;</td></tr></thead>
    <tbody>
      <tr>
        <td class="pdf-sheet-cell">
  <div class="header">
    <div>
      <h1>หลักฐานการเข้าร่วมกิจกรรมนักศึกษา</h1>
      <p>ระบบกิจกรรม กยศ. และทุนการศึกษา • งานบริการและสวัสดิการนักศึกษา มหาวิทยาลัยราชภัฏภูเก็ต</p>
      <p>${docSubtitle}</p>
    </div>
    <div class="doc-meta">
      <div>ภาคเรียนปัจจุบัน: ${U.escapeHtml(currentTerm)}</div>
      <div>วันที่พิมพ์เอกสาร: ${U.escapeHtml(printedAt)}</div>
    </div>
  </div>

  <div class="stu-card">
    <div class="stu-main">
      ${avatarHtml}
      <div class="stu-grid">
        <div><span class="label">ชื่อ-นามสกุล:</span> <strong>${U.escapeHtml(student.fullName || '-')}</strong></div>
        <div><span class="label">รหัสนักศึกษา:</span> <strong>${U.escapeHtml(student.studentId || '-')}</strong></div>
        <div><span class="label">อีเมล:</span> ${U.escapeHtml(student.email || '-')}</div>
        <div><span class="label">ชั้นปี:</span> ชั้นปีที่ ${U.escapeHtml(String(student.year || '-'))}</div>
        <div><span class="label">คณะ:</span> ${U.escapeHtml(student.faculty || '-')}</div>
        <div><span class="label">สาขาวิชา:</span> ${U.escapeHtml(student.major || '-')}</div>
        ${student.phone ? `<div><span class="label">โทรศัพท์:</span> ${U.escapeHtml(student.phone)}</div>` : ''}
      </div>
    </div>
    <div class="hours-box">
      <div class="cap">ชั่วโมงสะสมในระบบ</div>
      <div class="num">${U.escapeHtml(U.formatHours(student.hours || 0))} ชม.</div>
    </div>
  </div>

  <div class="summary-row">
    <div class="sum-pill">จำนวนรายการในเอกสาร: <strong>${recordsList.length}</strong> รายการ</div>
    <div class="sum-pill">เช็คชื่อจบงานแล้ว (ผ่าน): <strong>${approvedList.length}</strong> รายการ</div>
    <div class="sum-pill">รวมชั่วโมงที่รับรองในเอกสารนี้: <strong>${U.escapeHtml(U.formatHours(approvedHours))}</strong> ชั่วโมง</div>
  </div>

  <table class="data-grid">
    <thead>
      <tr>
        <th style="width:36px;">ลำดับ</th>
        <th style="width:94px;">วันที่จัด</th>
        <th>ชื่อกิจกรรม / รายละเอียด</th>
        <th style="width:110px;">หมวดหมู่</th>
        <th style="width:52px;">ชั่วโมง</th>
        <th style="width:105px;">สถานะ</th>
        <th style="width:110px;">หมายเหตุ</th>
      </tr>
    </thead>
    <tbody>
      ${rowsHtml}
    </tbody>
  </table>

  <div class="cert-note">
    เอกสารฉบับนี้พิมพ์จาก ระบบกิจกรรม กยศ. และทุนการศึกษา มหาวิทยาลัยราชภัฏภูเก็ต เพื่อใช้เป็นหลักฐานประกอบการยืนยันชั่วโมงกิจกรรมนักศึกษา
  </div>

  <div class="sign-grid">
    <div class="sign-box">
      <div class="sign-line"></div>
      <div>(${U.escapeHtml(student.fullName || '........................................')})</div>
      <div>นักศึกษาผู้เข้าร่วมกิจกรรม</div>
    </div>
    <div class="sign-box">
      <div class="sign-line"></div>
      <div>(....................................................)</div>
      <div>เจ้าหน้าที่งานบริการและสวัสดิการนักศึกษา</div>
    </div>
  </div>
        </td>
      </tr>
    </tbody>
    <tfoot class="pdf-page-spacer"><tr><td>&nbsp;</td></tr></tfoot>
  </table>
</body>
</html>`;
  }

  function exportStudentProofPdf(student, targetRecord) {
    if (!student || !els.stuPdfIframe) return;
    const statusFilter = els.historyStatus ? els.historyStatus.value : 'all';
    const filterLabel = els.historyStatus && els.historyStatus.options && els.historyStatus.selectedIndex >= 0
      ? els.historyStatus.options[els.historyStatus.selectedIndex].textContent.trim()
      : 'ทุกสถานะ';

    const recordsList = targetRecord
      ? [targetRecord]
      : (store.db.records || [])
          .filter((r) => r.studentId === student.id)
          .filter((r) => statusFilter === 'all' || r.status === statusFilter)
          .sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));

    if (!recordsList.length) {
      U.showToast('ยังไม่มีประวัติกิจกรรมในหมวดหมู่ที่เลือกสำหรับบันทึกเป็น PDF', 'error');
      return;
    }

    const html = buildStudentProofPdfHtml({
      student,
      recordsList,
      singleRecord: targetRecord || null,
      filterLabel,
      settings: (store.db && store.db.settings) || {}
    });

    const sidPart = student.studentId || 'student';
    const docFilename = targetRecord
      ? `หลักฐานกิจกรรม_${sidPart}_${targetRecord.date || U.todayIso()}`
      : `หลักฐานการเข้าร่วมกิจกรรม_${sidPart}_${U.todayIso()}`;

    U.printHtmlToPdf(els.stuPdfIframe, html, docFilename);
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

        let manageHtml = '<span class="cell-sub">-</span>';
        if (r.status === 'approved') {
          manageHtml = `<button type="button" class="btn btn-soft btn-sm" data-print-proof="${U.escapeHtml(r.id)}">หลักฐาน PDF</button>`;
        } else if (r.status === 'pending' || r.status === 'registered') {
          const cancelCheck = U.canStudentCancelRecord(r, store.db && store.db.activities);
          manageHtml = cancelCheck.allowed
            ? `<button type="button" class="btn btn-danger-soft btn-sm" data-cancel-rec="${U.escapeHtml(r.id)}">ยกเลิกกิจกรรม</button>`
            : `<button type="button" class="btn btn-secondary btn-sm" disabled title="${U.escapeHtml(cancelCheck.reason)}">ถึงวันกิจกรรมแล้ว</button>`;
        }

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

  function showProfileRequestError(msg) {
    if (!els.profileRequestError) return;
    if (!msg) {
      els.profileRequestError.classList.add('hidden');
      els.profileRequestError.textContent = '';
      return;
    }
    els.profileRequestError.textContent = msg;
    els.profileRequestError.classList.remove('hidden');
  }

  function getLatestProfileRequestForStudent(studentId) {
    const all = (store.db && Array.isArray(store.db.profileRequests) ? store.db.profileRequests : [])
      .filter((pq) => pq.studentId === studentId)
      .slice()
      .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
    return all.find((pq) => pq.status === 'pending') || all[0] || null;
  }

  function renderProfileRequestSection(student) {
    if (!els.profileRequestStatus || !els.btnOpenProfileRequest) return;
    const latest = getLatestProfileRequestForStudent(student.id);
    if (!latest) {
      els.profileRequestStatus.classList.add('hidden');
      els.profileRequestStatus.innerHTML = '';
      els.btnOpenProfileRequest.classList.remove('hidden');
      return;
    }

    const changeLines = [];
    if (latest.requestedEmail && latest.requestedEmail.toLowerCase() !== String(latest.currentEmail || '').toLowerCase()) {
      changeLines.push(`อีเมล: ${U.escapeHtml(latest.currentEmail)} &rarr; <strong>${U.escapeHtml(latest.requestedEmail)}</strong>`);
    }
    if (latest.requestedStudentId && latest.requestedStudentId !== latest.currentStudentId) {
      changeLines.push(`รหัส: ${U.escapeHtml(latest.currentStudentId)} &rarr; <strong>${U.escapeHtml(latest.requestedStudentId)}</strong>`);
    }
    const changesText = changeLines.join(' • ') || `${U.escapeHtml(latest.requestedEmail)} • ${U.escapeHtml(latest.requestedStudentId)}`;

    if (latest.status === 'pending') {
      els.profileRequestStatus.innerHTML = `
        <div class="alert-box" style="background: #fffbeb; border: 1px solid #fcd34d; color: #92400e; display: flex; justify-content: space-between; align-items: flex-start; gap: 10px; flex-wrap: wrap;">
          <div style="font-size: 0.85rem; line-height: 1.55;">
            <div><strong>คำขอแก้ไขข้อมูล: รอแอดมินอนุมัติ</strong></div>
            <div>${changesText}</div>
            <div>เหตุผล: ${U.escapeHtml(latest.reason)}</div>
          </div>
          <button type="button" id="btn-cancel-profile-req-inline" data-cancel-profile-req="${U.escapeHtml(latest.id)}" class="btn btn-danger-soft btn-sm">ยกเลิกคำขอ</button>
        </div>
      `;
      els.profileRequestStatus.classList.remove('hidden');
      els.btnOpenProfileRequest.classList.add('hidden');
      if (els.profileRequestPanel) els.profileRequestPanel.classList.add('hidden');
    } else if (latest.status === 'approved') {
      els.profileRequestStatus.innerHTML = `
        <div class="alert-box" style="background: #ecfdf5; border: 1px solid #6ee7b7; color: #065f46; font-size: 0.85rem; line-height: 1.5;">
          <div><strong>✓ คำขอแก้ไขข้อมูลล่าสุดได้รับการอนุมัติแล้ว</strong> (${changesText})</div>
          ${latest.adminNote ? `<div>หมายเหตุจากแอดมิน: ${U.escapeHtml(latest.adminNote)}</div>` : ''}
        </div>
      `;
      els.profileRequestStatus.classList.remove('hidden');
      els.btnOpenProfileRequest.classList.remove('hidden');
    } else {
      els.profileRequestStatus.innerHTML = `
        <div class="alert-box alert-error" style="font-size: 0.85rem; line-height: 1.5;">
          <div><strong>คำขอแก้ไขข้อมูลล่าสุด: ไม่อนุมัติ</strong> (${changesText})</div>
          <div>เหตุผลที่คุณระบุ: ${U.escapeHtml(latest.reason)}</div>
          ${latest.adminNote ? `<div>เหตุผลจากแอดมิน: ${U.escapeHtml(latest.adminNote)}</div>` : ''}
        </div>
      `;
      els.profileRequestStatus.classList.remove('hidden');
      els.btnOpenProfileRequest.classList.remove('hidden');
    }
  }

  function openProfileModal() {
    const student = getCurrentStudent();
    if (!student) return;
    editAvatarDataUrl = student.avatar || '';
    els.editAvatarPreview.innerHTML = `<img src="${student.avatar || DEFAULT_AVATAR_SVG}" alt="รูปโปรไฟล์">`;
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
    if (els.reqNewEmail) els.reqNewEmail.value = student.email;
    if (els.reqNewStudentId) els.reqNewStudentId.value = student.studentId;
    if (els.reqChangeReason) {
      els.reqChangeReason.value = '';
      els.reqChangeReason.classList.remove('is-invalid');
    }
    showProfileRequestError('');
    if (els.profileRequestPanel) els.profileRequestPanel.classList.add('hidden');
    renderProfileRequestSection(student);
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

    // ลืมรหัสผ่าน / รีเซ็ตผ่านรหัส OTP 5 ขั้นตอน
    const forgotState = {
      step: 1,
      phone: '',
      resetToken: '',
      otpExpiresAt: 0,
      resendAvailableAt: 0,
      timerId: null
    };

    const showForgotError = (msg) => {
      if (!els.forgotErrorBox) return;
      if (!msg) {
        els.forgotErrorBox.classList.add('hidden');
        els.forgotErrorBox.textContent = '';
        return;
      }
      els.forgotErrorBox.textContent = msg;
      els.forgotErrorBox.classList.remove('hidden');
    };

    const showForgotInfo = (msg) => {
      if (!els.forgotInfoBox) return;
      if (!msg) {
        els.forgotInfoBox.classList.add('hidden');
        els.forgotInfoBox.textContent = '';
        return;
      }
      els.forgotInfoBox.textContent = msg;
      els.forgotInfoBox.classList.remove('hidden');
    };

    const showForgotDemoSms = (demoOtp) => {
      if (!els.forgotDemoSmsBox) return;
      if (!demoOtp) {
        els.forgotDemoSmsBox.classList.add('hidden');
        els.forgotDemoSmsBox.innerHTML = '';
        return;
      }
      els.forgotDemoSmsBox.innerHTML =
        `<strong>โหมดจำลอง SMS (สำหรับทดสอบ):</strong> รหัส OTP ของคุณคือ ` +
        `<strong style="font-size: 1.05rem; letter-spacing: 2px;">${U.escapeHtml(demoOtp)}</strong> ` +
        `<span>(มีอายุ 5 นาที — เมื่อใช้งานจริงให้เชื่อมต่อผู้ให้บริการ SMS)</span>`;
      els.forgotDemoSmsBox.classList.remove('hidden');
    };

    const stopForgotTimers = () => {
      if (forgotState.timerId) {
        clearInterval(forgotState.timerId);
        forgotState.timerId = null;
      }
    };

    const updateForgotCountdown = () => {
      const now = Date.now();
      if (els.forgotOtpTimer && forgotState.otpExpiresAt > 0) {
        const remSec = Math.max(0, Math.ceil((forgotState.otpExpiresAt - now) / 1000));
        const mm = String(Math.floor(remSec / 60)).padStart(2, '0');
        const ss = String(remSec % 60).padStart(2, '0');
        if (remSec > 0) {
          els.forgotOtpTimer.textContent = `หมดอายุใน ${mm}:${ss}`;
          els.forgotOtpTimer.className = 'badge badge-blue';
        } else {
          els.forgotOtpTimer.textContent = 'รหัส OTP หมดอายุแล้ว';
          els.forgotOtpTimer.className = 'badge badge-danger';
        }
      }
      if (els.forgotResendOtpBtn) {
        const waitSec = Math.max(0, Math.ceil((forgotState.resendAvailableAt - now) / 1000));
        if (waitSec > 0) {
          els.forgotResendOtpBtn.disabled = true;
          els.forgotResendOtpBtn.textContent = `ส่ง OTP อีกครั้ง (${waitSec} วิ)`;
        } else {
          els.forgotResendOtpBtn.disabled = false;
          els.forgotResendOtpBtn.textContent = 'ส่ง OTP อีกครั้ง';
        }
      }
    };

    const startForgotCountdown = (expiresInSec, cooldownSec) => {
      stopForgotTimers();
      const now = Date.now();
      forgotState.otpExpiresAt = now + (expiresInSec || 300) * 1000;
      forgotState.resendAvailableAt = now + (cooldownSec || 60) * 1000;
      updateForgotCountdown();
      forgotState.timerId = setInterval(updateForgotCountdown, 500);
    };

    const setForgotStep = (step) => {
      forgotState.step = step;
      if (els.forgotStep1) els.forgotStep1.classList.toggle('hidden', step !== 1);
      if (els.forgotStep2) els.forgotStep2.classList.toggle('hidden', step !== 2);
      if (els.forgotStep3) els.forgotStep3.classList.toggle('hidden', step !== 3);
      if (els.forgotStep4) els.forgotStep4.classList.toggle('hidden', step !== 4);

      if (els.forgotSendOtpBtn) els.forgotSendOtpBtn.classList.toggle('hidden', step !== 1);
      if (els.forgotVerifyOtpBtn) els.forgotVerifyOtpBtn.classList.toggle('hidden', step !== 2);
      if (els.forgotSubmitBtn) els.forgotSubmitBtn.classList.toggle('hidden', step !== 3);
      if (els.forgotDoneLoginBtn) els.forgotDoneLoginBtn.classList.toggle('hidden', step !== 4);
      if (els.cancelForgotBtn) els.cancelForgotBtn.classList.toggle('hidden', step === 4);

      if (els.forgotStepper) {
        els.forgotStepper.querySelectorAll('.otp-step').forEach((el) => {
          const s = Number(el.dataset.otpStep || 0);
          el.classList.toggle('active', s === step);
          el.classList.toggle('done', s < step || (step === 4 && s === 4));
        });
      }
    };

    const closeForgotModal = () => {
      stopForgotTimers();
      if (els.forgotModal) els.forgotModal.classList.add('hidden');
    };

    const handleSendForgotOtp = async (triggerBtn) => {
      showForgotError('');
      const phone = String((els.forgotPhone && els.forgotPhone.value) || '').trim();
      if (triggerBtn) triggerBtn.disabled = true;
      try {
        const res = await store.requestPasswordResetOtp(phone);
        forgotState.phone = phone;
        forgotState.resetToken = '';
        if (els.forgotPhoneDisplay) els.forgotPhoneDisplay.textContent = phone;
        if (els.forgotOtpInput) els.forgotOtpInput.value = '';
        showForgotInfo(res.message);
        showForgotDemoSms(res.demoOtp || '');
        startForgotCountdown(res.expiresInSeconds || 300, res.cooldownSeconds || 60);
        setForgotStep(2);
        if (els.forgotOtpInput) els.forgotOtpInput.focus();
      } catch (err) {
        if (err && err.cooldownSeconds) {
          forgotState.resendAvailableAt = Date.now() + err.cooldownSeconds * 1000;
          updateForgotCountdown();
        }
        showForgotError((err && err.message) || 'ไม่สามารถส่งรหัส OTP ได้');
      } finally {
        if (triggerBtn) triggerBtn.disabled = false;
      }
    };

    const handleVerifyForgotOtp = async () => {
      showForgotError('');
      const otp = String((els.forgotOtpInput && els.forgotOtpInput.value) || '').trim();
      if (els.forgotVerifyOtpBtn) els.forgotVerifyOtpBtn.disabled = true;
      try {
        const res = await store.verifyPasswordResetOtp(forgotState.phone, otp);
        forgotState.resetToken = res.resetToken;
        stopForgotTimers();
        showForgotInfo('');
        showForgotDemoSms('');
        setForgotStep(3);
        if (els.forgotNewPassword) els.forgotNewPassword.focus();
      } catch (err) {
        showForgotError((err && err.message) || 'รหัส OTP ไม่ถูกต้องหรือหมดอายุแล้ว');
      } finally {
        if (els.forgotVerifyOtpBtn) els.forgotVerifyOtpBtn.disabled = false;
      }
    };

    if (els.openForgotBtn) {
      els.openForgotBtn.addEventListener('click', () => {
        stopForgotTimers();
        forgotState.phone = '';
        forgotState.resetToken = '';
        showForgotError('');
        showForgotInfo('');
        showForgotDemoSms('');
        if (els.forgotForm) els.forgotForm.reset();
        setForgotStep(1);
        if (els.forgotModal) els.forgotModal.classList.remove('hidden');
        if (els.forgotPhone) els.forgotPhone.focus();
      });
    }
    if (els.closeForgotBtn) els.closeForgotBtn.addEventListener('click', closeForgotModal);
    if (els.cancelForgotBtn) els.cancelForgotBtn.addEventListener('click', closeForgotModal);

    if (els.forgotChangePhoneBtn) {
      els.forgotChangePhoneBtn.addEventListener('click', () => {
        stopForgotTimers();
        showForgotError('');
        showForgotInfo('');
        showForgotDemoSms('');
        setForgotStep(1);
        if (els.forgotPhone) els.forgotPhone.focus();
      });
    }

    if (els.forgotSendOtpBtn) {
      els.forgotSendOtpBtn.addEventListener('click', () => handleSendForgotOtp(els.forgotSendOtpBtn));
    }
    if (els.forgotResendOtpBtn) {
      els.forgotResendOtpBtn.addEventListener('click', () => handleSendForgotOtp(els.forgotResendOtpBtn));
    }
    if (els.forgotVerifyOtpBtn) {
      els.forgotVerifyOtpBtn.addEventListener('click', handleVerifyForgotOtp);
    }
    if (els.forgotDoneLoginBtn) {
      els.forgotDoneLoginBtn.addEventListener('click', () => {
        closeForgotModal();
        if (els.loginPassword) {
          els.loginPassword.value = '';
        }
        if (els.loginIdentifier) {
          els.loginIdentifier.focus();
        }
      });
    }

    if (els.forgotForm) {
      els.forgotForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (forgotState.step === 1) {
          await handleSendForgotOtp(els.forgotSendOtpBtn);
          return;
        }
        if (forgotState.step === 2) {
          await handleVerifyForgotOtp();
          return;
        }
        if (forgotState.step !== 3) return;

        showForgotError('');
        const newPw = els.forgotNewPassword.value;
        const confirmPw = els.forgotConfirmPassword.value;
        if (newPw.length < 6) {
          showForgotError('รหัสผ่านใหม่ต้องมีความยาวอย่างน้อย 6 ตัวอักษร');
          els.forgotNewPassword.focus();
          return;
        }
        if (newPw !== confirmPw) {
          showForgotError('รหัสผ่านใหม่และยืนยันรหัสผ่านไม่ตรงกัน');
          els.forgotConfirmPassword.focus();
          return;
        }
        if (els.forgotSubmitBtn) els.forgotSubmitBtn.disabled = true;
        try {
          await store.completePasswordResetWithOtp({
            phone: forgotState.phone,
            resetToken: forgotState.resetToken,
            newPassword: newPw
          });
          forgotState.resetToken = '';
          showForgotInfo('');
          showForgotDemoSms('');
          setForgotStep(4);
          U.showToast('ตั้งรหัสผ่านใหม่เรียบร้อยแล้ว สามารถเข้าสู่ระบบได้ทันที', 'success');
        } catch (err) {
          showForgotError((err && err.message) || 'ไม่สามารถตั้งรหัสผ่านใหม่ได้');
        } finally {
          if (els.forgotSubmitBtn) els.forgotSubmitBtn.disabled = false;
        }
      });
    }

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

    if (els.btnExportHistoryPdf) {
      els.btnExportHistoryPdf.addEventListener('click', () => {
        const s = getCurrentStudent();
        if (s) exportStudentProofPdf(s, null);
      });
    }

    // คลิกเข้าร่วมหรือยกเลิกกิจกรรม (Delegation)
    document.addEventListener('click', async (e) => {
      const printProofBtn = e.target.closest('[data-print-proof]');
      if (printProofBtn) {
        const student = getCurrentStudent();
        if (!student) return;
        const recId = printProofBtn.getAttribute('data-print-proof');
        const rec = (store.db.records || []).find((r) => r.id === recId && r.studentId === student.id);
        if (rec) exportStudentProofPdf(student, rec);
        return;
      }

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
        await confirmAndCancelRegistration(cancelBtn.dataset.cancelRec, cancelBtn);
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
      if (!U.isValidProfileImage(editAvatarDataUrl)) {
        U.showToast('กรุณาเลือกรูปโปรไฟล์ก่อนบันทึก', 'error');
        return;
      }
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

    // ส่งคำขออนุญาตแก้ไขอีเมลมหาวิทยาลัย / รหัสนักศึกษา (บังคับบอกเหตุผล)
    if (els.btnOpenProfileRequest) {
      els.btnOpenProfileRequest.addEventListener('click', () => {
        const student = getCurrentStudent();
        if (!student || !els.profileRequestPanel) return;
        showProfileRequestError('');
        els.reqNewEmail.value = student.email;
        els.reqNewStudentId.value = student.studentId;
        els.reqChangeReason.value = '';
        els.reqChangeReason.classList.remove('is-invalid');
        els.profileRequestPanel.classList.remove('hidden');
        els.reqChangeReason.focus();
      });
    }

    if (els.btnCloseProfileRequest) {
      els.btnCloseProfileRequest.addEventListener('click', () => {
        showProfileRequestError('');
        if (els.profileRequestPanel) els.profileRequestPanel.classList.add('hidden');
      });
    }

    if (els.btnSubmitProfileRequest) {
      els.btnSubmitProfileRequest.addEventListener('click', async () => {
        const student = getCurrentStudent();
        if (!student) return;
        showProfileRequestError('');
        const reason = String(els.reqChangeReason.value || '').trim();
        if (!reason) {
          els.reqChangeReason.classList.add('is-invalid');
          showProfileRequestError('กรุณาระบุเหตุผลในการขอแก้ไขข้อมูล (บังคับกรอก)');
          els.reqChangeReason.focus();
          return;
        }
        els.reqChangeReason.classList.remove('is-invalid');
        els.btnSubmitProfileRequest.disabled = true;
        try {
          await store.submitProfileChangeRequest(student.id, {
            requestedEmail: els.reqNewEmail.value,
            requestedStudentId: els.reqNewStudentId.value,
            reason
          });
          if (els.profileRequestPanel) els.profileRequestPanel.classList.add('hidden');
          renderProfileRequestSection(student);
          U.showToast('ส่งคำขออนุญาตแก้ไขข้อมูลไปยังแอดมินเรียบร้อยแล้ว', 'success');
        } catch (err) {
          showProfileRequestError(err.message || 'ไม่สามารถส่งคำขอได้');
        } finally {
          els.btnSubmitProfileRequest.disabled = false;
        }
      });
    }

    if (els.profileRequestStatus) {
      els.profileRequestStatus.addEventListener('click', async (e) => {
        const cancelBtn = e.target.closest('[data-cancel-profile-req]');
        if (!cancelBtn) return;
        const student = getCurrentStudent();
        if (!student) return;
        cancelBtn.disabled = true;
        try {
          await store.cancelProfileChangeRequest(student.id, cancelBtn.dataset.cancelProfileReq);
          renderProfileRequestSection(student);
          U.showToast('ยกเลิกคำขอแก้ไขข้อมูลแล้ว', 'info');
        } catch (err) {
          await handleStudentActionError(err);
        } finally {
          cancelBtn.disabled = false;
        }
      });
    }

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

  async function confirmAndCancelRegistration(recordId, triggerBtn) {
    if (triggerBtn && triggerBtn.disabled) return;
    const student = getCurrentStudent();
    if (!student) return;
    const targetRec = (store.db.records || []).find((r) => r.id === recordId && r.studentId === student.id);
    const cancelCheck = U.canStudentCancelRecord(targetRec, store.db && store.db.activities);
    if (!cancelCheck.allowed) {
      U.showToast(cancelCheck.reason, 'error');
      return;
    }
    if (!confirm('ต้องการยกเลิกการลงทะเบียนกิจกรรมนี้ใช่หรือไม่?')) return;
    if (triggerBtn) triggerBtn.disabled = true;
    try {
      await store.cancelActivityRegistration(student.id, recordId);
      U.showToast('ยกเลิกกิจกรรมเรียบร้อยแล้ว', 'info');
      renderStudentView();
    } catch (err) {
      await handleStudentActionError(err);
    } finally {
      if (triggerBtn) triggerBtn.disabled = false;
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
        await confirmAndCancelRegistration(recordId, null);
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
