/**
 * สคริปต์ควบคุมระบบแอดมิน (แยกออกจากหน้านักศึกษา)
 * ประกอบด้วย 1. กิจกรรม, 2. ชั่วโมงที่ได้รับ, 3. ระบบแก้ไขชั่วโมงของแต่ละคน
 */
(function () {
  'use strict';

  const CFG = window.APP_CONFIG;
  const U = window.ActivityUtils;
  const store = window.activityStore;

  let currentAdmin = null;
  let activeSection = 'overview';
  let activeParticipantsActivityId = null;
  let activeStudentHoursId = null;
  let adminCalendar = null;

  const els = {
    loginView: document.getElementById('admin-login-view'),
    dashView: document.getElementById('admin-dashboard-view'),
    loginForm: document.getElementById('admin-login-form'),
    loginError: document.getElementById('admin-login-error'),
    loginStatus: document.getElementById('admin-login-status'),
    loginBtn: document.getElementById('admin-login-btn'),
    adminPassword: document.getElementById('admin-password'),

    sidebar: document.getElementById('admin-sidebar'),
    mobileMenuBtn: document.getElementById('mobile-menu-btn'),
    sidebarLinks: document.querySelectorAll('[data-admin-sec]'),
    sidebarPendingBadge: document.getElementById('sidebar-pending-badge'),
    sidebarBannedBadge: document.getElementById('sidebar-banned-badge'),
    sidebarAdminName: document.getElementById('sidebar-admin-name'),
    sidebarStorageMode: document.getElementById('sidebar-storage-mode'),
    sidebarSemesterBadge: document.getElementById('sidebar-semester-badge'),
    adminLogoutBtn: document.getElementById('admin-logout-btn'),

    sections: {
      overview: document.getElementById('sec-overview'),
      activities: document.getElementById('sec-activities'),
      calendar: document.getElementById('sec-calendar'),
      hours: document.getElementById('sec-hours'),
      students: document.getElementById('sec-students'),
      history: document.getElementById('sec-history'),
      settings: document.getElementById('sec-settings')
    },

    calendarRoot: document.getElementById('adm-calendar-root'),
    btnCalendarAddActivity: document.getElementById('btn-calendar-add-activity'),

    overviewStatsGrid: document.getElementById('overview-stats-grid'),
    overviewSemesterBadge: document.getElementById('overview-semester-badge'),
    overviewPendingTbody: document.getElementById('overview-pending-tbody'),
    overviewRefreshBtn: document.getElementById('overview-refresh-btn'),
    quickGoStudents: document.getElementById('quick-go-students'),
    quickAddActivity: document.getElementById('quick-add-activity'),

    // 1. กิจกรรม
    btnOpenAddActivity: document.getElementById('btn-open-add-activity'),
    actSearch: document.getElementById('adm-act-search'),
    actStatus: document.getElementById('adm-act-status'),
    activitiesTbody: document.getElementById('adm-activities-tbody'),

    activityModal: document.getElementById('activity-modal'),
    activityModalTitle: document.getElementById('activity-modal-title'),
    activityForm: document.getElementById('activity-form'),
    actId: document.getElementById('act-id'),
    actTitle: document.getElementById('act-title'),
    actCategory: document.getElementById('act-category'),
    actHours: document.getElementById('act-hours'),
    actDate: document.getElementById('act-date'),
    actTime: document.getElementById('act-time'),
    actLocation: document.getElementById('act-location'),
    actMax: document.getElementById('act-max'),
    actStatusInput: document.getElementById('act-status'),
    actSemesterTerm: document.getElementById('act-semester-term'),
    actAcademicYear: document.getElementById('act-academic-year'),
    actDesc: document.getElementById('act-desc'),

    participantsModal: document.getElementById('participants-modal'),
    participantsTitle: document.getElementById('participants-modal-title'),
    participantsSummary: document.getElementById('participants-summary'),
    participantsStatusFilter: document.getElementById('participants-status-filter'),
    participantsSelectAll: document.getElementById('participants-select-all'),
    participantsTbody: document.getElementById('participants-tbody'),
    btnApproveSelectedParticipants: document.getElementById('btn-approve-selected-participants'),
    btnCompleteSelectedParticipants: document.getElementById('btn-complete-selected-participants'),
    btnRejectSelectedParticipants: document.getElementById('btn-reject-selected-participants'),
    btnApproveAllParticipants: document.getElementById('btn-approve-all-participants'),
    btnCompleteAllParticipants: document.getElementById('btn-complete-all-participants'),

    // 2. ชั่วโมงที่ได้รับ
    btnOpenAwardHours: document.getElementById('btn-open-award-hours'),
    recSearch: document.getElementById('adm-rec-search'),
    recStatus: document.getElementById('adm-rec-status'),
    recActivityFilter: document.getElementById('adm-rec-activity'),
    recordsTbody: document.getElementById('adm-records-tbody'),

    recordModal: document.getElementById('record-modal'),
    recordModalTitle: document.getElementById('record-modal-title'),
    recordForm: document.getElementById('record-form'),
    recId: document.getElementById('rec-id'),
    recStudent: document.getElementById('rec-student'),
    recActivitySelect: document.getElementById('rec-activity-select'),
    recTitle: document.getElementById('rec-title'),
    recCategory: document.getElementById('rec-category'),
    recHours: document.getElementById('rec-hours'),
    recDate: document.getElementById('rec-date'),
    recStatusInput: document.getElementById('rec-status'),
    recSemesterTerm: document.getElementById('rec-semester-term'),
    recAcademicYear: document.getElementById('rec-academic-year'),
    recNote: document.getElementById('rec-note'),

    // 3. แก้ไขชั่วโมงรายบุคคล & Blacklist นักศึกษา
    stuPanelButtons: document.querySelectorAll('[data-stu-panel]'),
    stuPanelEdit: document.getElementById('stu-panel-edit'),
    stuPanelBlacklist: document.getElementById('stu-panel-blacklist'),
    stuSearch: document.getElementById('adm-stu-search'),
    stuFacultyFilter: document.getElementById('adm-stu-faculty'),
    stuActiveCount: document.getElementById('stu-active-count'),
    studentsTbody: document.getElementById('adm-students-tbody'),
    blacklistSearch: document.getElementById('adm-blacklist-search'),
    stuBlacklistCount: document.getElementById('stu-blacklist-count'),
    blacklistTbody: document.getElementById('adm-blacklist-tbody'),
    btnExportCsv: document.getElementById('btn-export-csv'),

    // 4. ตรวจสอบประวัติเข้ากิจกรรม
    historyStatsGrid: document.getElementById('history-stats-grid'),
    histSearchForm: document.getElementById('adm-hist-search-form'),
    histSearch: document.getElementById('adm-hist-search'),
    histActivity: document.getElementById('adm-hist-activity'),
    btnHistSearch: document.getElementById('btn-hist-search'),
    btnExportHistoryCsv: document.getElementById('btn-export-history-csv'),
    historyTbody: document.getElementById('adm-history-tbody'),

    stuHoursModal: document.getElementById('student-hours-modal'),
    stuHoursModalTitle: document.getElementById('stu-hrs-modal-title'),
    stuHoursProfileBox: document.getElementById('stu-hrs-profile-box'),
    stuHoursBanBanner: document.getElementById('stu-hrs-ban-banner'),
    editStuHoursForm: document.getElementById('stu-edit-hours-form'),
    editStuHoursId: document.getElementById('edit-stu-hours-id'),
    editStuHoursVal: document.getElementById('edit-stu-hours-val'),
    stuHoursRecordsTbody: document.getElementById('stu-hrs-records-tbody'),

    // Modal แบน / กำหนดเวลา Blacklist นักศึกษา
    banStudentModal: document.getElementById('ban-student-modal'),
    banModalTitle: document.getElementById('ban-modal-title'),
    banStudentForm: document.getElementById('ban-student-form'),
    banStuId: document.getElementById('ban-stu-id'),
    banStuInfo: document.getElementById('ban-stu-info'),
    banStuDays: document.getElementById('ban-stu-days'),
    banStuHours: document.getElementById('ban-stu-hours'),
    banStuMinutes: document.getElementById('ban-stu-minutes'),
    banStuUntil: document.getElementById('ban-stu-until'),
    banStuExpirePreview: document.getElementById('ban-stu-expire-preview'),
    banStuReason: document.getElementById('ban-stu-reason'),
    banStuSubmitBtn: document.getElementById('ban-stu-submit-btn'),

    // ตั้งค่าและล้างชั่วโมง/เทอม
    settingsForm: document.getElementById('adm-settings-form'),
    setSemesterTerm: document.getElementById('set-semester-term'),
    setAcademicYear: document.getElementById('set-academic-year'),
    setCurrentTermPreview: document.getElementById('set-current-term-preview'),
    setAllowedDomains: document.getElementById('set-allowed-domains'),
    setNewAdminPw: document.getElementById('set-new-admin-pw'),
    btnExportJson: document.getElementById('btn-export-json'),
    btnImportJson: document.getElementById('btn-import-json'),
    importJsonInput: document.getElementById('import-json-input'),
    supabaseStatusBox: document.getElementById('supabase-status-box'),
    supabaseErrorBox: document.getElementById('supabase-error-box'),
    supabaseConfigForm: document.getElementById('supabase-config-form'),
    supaUrlInput: document.getElementById('supa-url'),
    supaAnonKeyInput: document.getElementById('supa-anon-key'),
    btnSyncLocalSupa: document.getElementById('btn-sync-local-supa'),
    btnClearSupaOverride: document.getElementById('btn-clear-supa-override'),
    resetSemesterStatusBox: document.getElementById('reset-semester-status-box'),
    resetSemesterError: document.getElementById('reset-semester-error'),
    resetSemesterForm: document.getElementById('reset-semester-form'),
    resetTermSelect: document.getElementById('reset-term-select'),
    resetAcademicYear: document.getElementById('reset-academic-year'),
    resetTermPassword: document.getElementById('reset-term-password'),
    resetSemesterConfirmModal: document.getElementById('reset-semester-confirm-modal'),
    resetSemesterConfirmSummary: document.getElementById('reset-semester-confirm-summary'),
    confirmResetSemesterBtn: document.getElementById('confirm-reset-semester-btn')
  };

  function populateDropdowns() {
    els.actCategory.innerHTML = CFG.ACTIVITY_CATEGORIES.map(
      (c) => `<option value="${U.escapeHtml(c)}">${U.escapeHtml(c)}</option>`
    ).join('');

    els.stuFacultyFilter.innerHTML =
      '<option value="all">ทุกคณะ / วิทยาลัย</option>' +
      CFG.FACULTIES.map(
        (f) => `<option value="${U.escapeHtml(f)}">${U.escapeHtml(f)}</option>`
      ).join('');
  }

  function showSection(secName) {
    activeSection = secName;
    els.sidebarLinks.forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.adminSec === secName);
    });
    Object.keys(els.sections).forEach((k) => {
      els.sections[k].classList.toggle('hidden', k !== secName);
    });
    els.sidebar.classList.remove('open');
    if (secName === 'calendar' && adminCalendar) {
      adminCalendar.render();
    }
  }

  function getStudentById(id) {
    return (store.db.students || []).find((s) => s.id === id) || null;
  }

  function renderLoginConnectionStatus(initializing) {
    if (!els.loginStatus) return;
    if (initializing) {
      els.loginStatus.textContent = 'กำลังตรวจสอบการเชื่อมต่อฐานข้อมูล...';
      els.loginStatus.style.color = 'var(--text-muted)';
      return;
    }
    const supa = store.getSupabaseStatus();
    if (supa.active) {
      els.loginStatus.textContent = 'โหมดฐานข้อมูล: เชื่อมต่อ Supabase (Cloud) พร้อมใช้งาน';
      els.loginStatus.style.color = 'var(--success-text)';
    } else if (supa.configured && supa.error) {
      els.loginStatus.textContent = `ไม่สามารถเชื่อม Supabase (${supa.error}) — กำลังใช้โหมดสำรองในเครื่อง`;
      els.loginStatus.style.color = 'var(--warning-text)';
    } else if (store.useServer) {
      els.loginStatus.textContent = 'โหมดฐานข้อมูล: เซิร์ฟเวอร์ท้องถิ่น (data/db.json)';
      els.loginStatus.style.color = 'var(--text-muted)';
    } else {
      els.loginStatus.textContent = 'โหมดฐานข้อมูล: เบราว์เซอร์ (localStorage)';
      els.loginStatus.style.color = 'var(--text-muted)';
    }
  }

  function updateSidebarStorageLabel() {
    if (!els.sidebarStorageMode) return;
    if (store.useSupabase) {
      els.sidebarStorageMode.textContent = store.realtimeStatus === 'subscribed'
        ? 'โหมดฐานข้อมูล: Supabase (Real-time)'
        : 'โหมดฐานข้อมูล: Supabase (อัปเดตอัตโนมัติ)';
    } else if (store.useServer) {
      els.sidebarStorageMode.textContent = 'โหมดฐานข้อมูล: เซิร์ฟเวอร์ (อัปเดตอัตโนมัติ)';
    } else {
      els.sidebarStorageMode.textContent = 'โหมดฐานข้อมูล: เบราว์เซอร์ (Real-time ข้ามแท็บ)';
    }
  }

  function renderAll(options) {
    const opts = options || {};
    const fromRealtime = Boolean(opts.fromRealtime);
    if (!currentAdmin || !store.db) {
      els.dashView.classList.add('hidden');
      els.loginView.classList.remove('hidden');
      renderLoginConnectionStatus(false);
      return;
    }

    els.loginView.classList.add('hidden');
    els.dashView.classList.remove('hidden');

    els.sidebarAdminName.textContent = currentAdmin.displayName || 'ผู้ดูแลระบบ';
    updateSidebarStorageLabel();

    const currentTermLabel = String((store.db.settings && store.db.settings.currentSemester) || '').trim();
    els.sidebarSemesterBadge.textContent = currentTermLabel
      ? `ภาคเรียน: ${currentTermLabel}`
      : 'ภาคเรียน: ยังไม่ระบุ';
    if (currentTermLabel) {
      els.overviewSemesterBadge.textContent = `ภาคเรียนปัจจุบัน: ${currentTermLabel}`;
      els.overviewSemesterBadge.classList.remove('hidden');
    } else {
      els.overviewSemesterBadge.classList.add('hidden');
      els.overviewSemesterBadge.textContent = '';
    }

    const records = store.db.records || [];
    const pendingCount = records.filter((r) => r.status === 'pending' || r.status === 'registered').length;
    if (pendingCount > 0) {
      els.sidebarPendingBadge.textContent = String(pendingCount);
      els.sidebarPendingBadge.classList.remove('hidden');
    } else {
      els.sidebarPendingBadge.classList.add('hidden');
    }

    const bannedCount = (store.db.students || []).filter((s) => s.isBanned).length;
    if (bannedCount > 0) {
      els.sidebarBannedBadge.textContent = String(bannedCount);
      els.sidebarBannedBadge.classList.remove('hidden');
    } else {
      els.sidebarBannedBadge.classList.add('hidden');
    }

    renderOverview();
    renderActivitiesTable();
    renderHoursSection();
    renderStudentsTable();
    renderHistoryAuditSection();
    const editingSettings = Boolean(
      fromRealtime &&
      els.sections.settings &&
      document.activeElement &&
      els.sections.settings.contains(document.activeElement)
    );
    if (!editingSettings) {
      renderSettingsSection();
    }
    if (adminCalendar) {
      adminCalendar.render();
    }

    if (activeParticipantsActivityId && !els.participantsModal.classList.contains('hidden')) {
      renderParticipantsModal(activeParticipantsActivityId, { preserveChecked: fromRealtime });
    }
    if (activeStudentHoursId && !els.stuHoursModal.classList.contains('hidden')) {
      renderStudentHoursModal(activeStudentHoursId, { preserveHoursInput: fromRealtime });
    }
  }

  let banUntilManualMode = false;

  function toDatetimeLocalValue(isoStr) {
    if (!isoStr) return '';
    const d = new Date(isoStr);
    if (Number.isNaN(d.getTime())) return '';
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  function renderBanBadge(stu) {
    if (!stu || !stu.isBanned) return '';
    const mins = parseInt(stu.banMinutes, 10) || ((parseInt(stu.banDays, 10) || 0) * 1440);
    const label = mins > 0 ? `ถูกแบน ${U.formatDurationMinutesThai(mins)}` : 'ถูกแบน';
    const title = U.escapeHtml(U.formatBanDurationText(stu));
    return `<span class="badge badge-danger" style="margin-left: 6px;" title="${title}">${U.escapeHtml(label)}</span>`;
  }

  function renderRecordTermBadge(r) {
    const label = U.getRecordTermLabel(r, store.db && store.db.settings);
    if (r && r.termArchived) {
      return `<span class="badge badge-slate">${U.escapeHtml(label)} (ภาคเรียนก่อน)</span>`;
    }
    return `<span class="badge badge-blue">${U.escapeHtml(label)}</span>`;
  }

  function renderOverview() {
    const students = store.db.students || [];
    const activities = store.db.activities || [];
    const records = store.db.records || [];

    const bannedStudents = students.filter((s) => s.isBanned).length;
    const activeStudents = students.length - bannedStudents;
    const pendingApply = records.filter((r) => r.status === 'pending');
    const waitingCheckin = records.filter((r) => r.status === 'registered');
    const queueList = records.filter((r) => r.status === 'pending' || r.status === 'registered');
    const openActivities = activities.filter((a) => a.status === 'open').length;

    els.overviewStatsGrid.innerHTML = `
      <div class="stat-card">
        <div class="stat-label">นักศึกษาที่ลงทะเบียนทั้งหมด</div>
        <div class="stat-value">${students.length}</div>
        <div class="stat-sub">ปกติ ${activeStudents} คน • ถูกแบน ${bannedStudents} คน</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">กิจกรรมในระบบ</div>
        <div class="stat-value">${activities.length}</div>
        <div class="stat-sub">กำลังเปิดรับสมัคร ${openActivities} กิจกรรม</div>
      </div>
      <div class="stat-card" style="border-left-color: #d97706;">
        <div class="stat-label">รายการรอดำเนินการ</div>
        <div class="stat-value">${queueList.length}</div>
        <div class="stat-sub">รออนุมัติสมัคร ${pendingApply.length} • รอเช็คชื่อจบงาน ${waitingCheckin.length}</div>
      </div>
    `;

    if (!queueList.length) {
      els.overviewPendingTbody.innerHTML = `
        <tr><td colspan="5" style="text-align: center; padding: 28px; color: var(--text-muted);">
          ไม่มีรายการที่รออนุมัติสมัครหรือรอเช็คชื่อจบงานในขณะนี้
        </td></tr>
      `;
      return;
    }

    els.overviewPendingTbody.innerHTML = queueList
      .map((r) => {
        const stu = getStudentById(r.studentId);
        const meta = U.getRecordStatusMeta(r.status);
        const actionBtn = r.status === 'pending'
          ? `<button type="button" class="btn btn-primary btn-sm" data-stage-approve="${U.escapeHtml(r.id)}">อนุมัติสมัคร</button>`
          : `<button type="button" class="btn btn-success btn-sm" data-stage-complete="${U.escapeHtml(r.id)}">เช็คชื่อจบงาน</button>`;
        const rejectText = r.status === 'pending' ? 'ไม่อนุมัติ' : 'ไม่มาเข้าร่วม';
        return `
          <tr>
            <td style="white-space: nowrap;">${U.formatDateThai(r.date)}</td>
            <td>
              ${
                stu
                  ? `<div class="student-cell">
                      <img src="${stu.avatar}" alt="">
                      <div>
                        <div class="cell-title">${U.escapeHtml(r.applicantName || stu.fullName)}${renderBanBadge(stu)}</div>
                        <div class="cell-sub">${U.escapeHtml(r.applicantStudentId || stu.studentId)} • ${U.escapeHtml(r.applicantEmail || stu.email)}${(r.applicantPhone || stu.phone) ? ` • โทร ${U.escapeHtml(r.applicantPhone || stu.phone)}` : ''}</div>
                      </div>
                    </div>`
                  : '<span class="cell-sub">ไม่พบนักศึกษา</span>'
              }
            </td>
            <td><div class="cell-title">${U.escapeHtml(r.title)}</div></td>
            <td><span class="badge ${meta.badgeClass}">${U.escapeHtml(meta.label)}</span></td>
            <td>
              <div class="row-actions">
                ${actionBtn}
                <button type="button" class="btn btn-danger-soft btn-sm" data-quick-reject="${U.escapeHtml(r.id)}">${rejectText}</button>
              </div>
            </td>
          </tr>
        `;
      })
      .join('');
  }

  function renderActivitiesTable() {
    const keyword = els.actSearch.value.trim().toLowerCase();
    const statusFilter = els.actStatus.value;
    const records = store.db.records || [];

    const activities = U.sortActivitiesUpcoming(
      (store.db.activities || []).filter((a) => {
        if (statusFilter !== 'all' && a.status !== statusFilter) return false;
        if (keyword) {
          const hay = `${a.title} ${a.location} ${a.category}`.toLowerCase();
          if (!hay.includes(keyword)) return false;
        }
        return true;
      })
    );

    if (!activities.length) {
      els.activitiesTbody.innerHTML = `
        <tr><td colspan="7" style="text-align: center; padding: 34px; color: var(--text-muted);">
          ไม่พบกิจกรรมที่ค้นหา
        </td></tr>
      `;
      return;
    }

    els.activitiesTbody.innerHTML = activities
      .map((a) => {
        const joined = records.filter((r) => r.activityId === a.id && r.status !== 'rejected');
        const pending = joined.filter((r) => r.status === 'pending').length;
        const registered = joined.filter((r) => r.status === 'registered').length;
        const completed = joined.filter((r) => r.status === 'approved').length;
        const maxLabel = a.maxParticipants > 0 ? `/ ${a.maxParticipants}` : '(ไม่จำกัด)';

        let statusBadge = '<span class="badge badge-blue">เปิดรับสมัคร</span>';
        if (a.status === 'closed') {
          statusBadge = a.autoClosedFull
            ? '<span class="badge badge-warning">ปิดรับสมัคร (เต็มอัตโนมัติ)</span>'
            : '<span class="badge badge-warning">ปิดรับสมัคร</span>';
        }
        if (a.status === 'completed') statusBadge = '<span class="badge badge-slate">เสร็จสิ้นแล้ว</span>';

        return `
          <tr>
            <td>
              <div class="cell-title">${U.escapeHtml(a.title)}</div>
              <div class="cell-sub">${U.escapeHtml(a.description || '-')}</div>
              <div style="margin-top: 4px;"><span class="badge badge-slate">${U.escapeHtml(U.getActivityTermLabel(a, store.db && store.db.settings))}</span></div>
            </td>
            <td><span class="badge badge-blue">${U.escapeHtml(a.category)}</span></td>
            <td>
              <div>${U.formatDateThai(a.date)} (${U.escapeHtml(a.time || '-')})</div>
              <div class="cell-sub">${U.escapeHtml(a.location || '-')}</div>
            </td>
            <td><span class="hours-badge">+${U.formatHours(a.hours)} ชม.</span></td>
            <td>
              <strong>${joined.length}</strong> ${maxLabel}
              ${pending > 0 ? `<div class="cell-sub" style="color: #b45309;">รออนุมัติสมัคร ${pending} คน</div>` : ''}
              ${registered > 0 ? `<div class="cell-sub" style="color: #1d4ed8;">รอเช็คชื่อจบงาน ${registered} คน</div>` : ''}
              ${completed > 0 ? `<div class="cell-sub" style="color: #047857;">จบงานแล้ว ${completed} คน</div>` : ''}
            </td>
            <td>${statusBadge}</td>
            <td>
              <div class="row-actions">
                <button type="button" class="btn btn-soft btn-sm" data-view-participants="${U.escapeHtml(a.id)}">ผู้สมัคร / เช็คชื่อ (${joined.length})</button>
                <button type="button" class="btn btn-secondary btn-sm" data-edit-activity="${U.escapeHtml(a.id)}">แก้ไข</button>
                <button type="button" class="btn btn-danger-soft btn-sm" data-delete-activity="${U.escapeHtml(a.id)}">ลบ</button>
              </div>
            </td>
          </tr>
        `;
      })
      .join('');
  }

  function renderHoursSection() {
    const records = store.db.records || [];

    // เติมตัวเลือกกิจกรรมในตัวกรอง (รักษาค่าเดิมที่เลือกไว้)
    const prevActFilter = els.recActivityFilter.value || 'all';
    els.recActivityFilter.innerHTML =
      '<option value="all">ทุกกิจกรรม / รายการปรับปรุง</option>' +
      '<option value="manual">เฉพาะรายการปรับปรุงโดยแอดมิน</option>' +
      (store.db.activities || [])
        .map((a) => `<option value="${U.escapeHtml(a.id)}">${U.escapeHtml(a.title)}</option>`)
        .join('');
    if ([...els.recActivityFilter.options].some((o) => o.value === prevActFilter)) {
      els.recActivityFilter.value = prevActFilter;
    }

    const keyword = els.recSearch.value.trim().toLowerCase();
    const statusFilter = els.recStatus.value;
    const actFilter = els.recActivityFilter.value;

    const filtered = records
      .filter((r) => {
        if (statusFilter !== 'all' && r.status !== statusFilter) return false;
        if (actFilter === 'manual' && r.activityId) return false;
        if (actFilter !== 'all' && actFilter !== 'manual' && r.activityId !== actFilter) return false;
        if (keyword) {
          const stu = getStudentById(r.studentId);
          const hay = `${r.title} ${r.note} ${stu ? `${stu.fullName} ${stu.studentId} ${stu.email}` : ''}`.toLowerCase();
          if (!hay.includes(keyword)) return false;
        }
        return true;
      })
      .sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));

    if (!filtered.length) {
      els.recordsTbody.innerHTML = `
        <tr><td colspan="7" style="text-align: center; padding: 34px; color: var(--text-muted);">
          ไม่พบรายการชั่วโมงที่ตรงกับตัวกรอง
        </td></tr>
      `;
      return;
    }

    els.recordsTbody.innerHTML = filtered
      .map((r) => {
        const stu = getStudentById(r.studentId);
        const hrs = U.roundHours(r.hours);
        const hrsText = hrs >= 0 ? `+${U.formatHours(hrs)} ชม.` : `${U.formatHours(hrs)} ชม.`;
        const hrsStyle = hrs >= 0 ? 'color: var(--blue-700); font-weight: 700;' : 'color: #dc2626; font-weight: 700;';

        const meta = U.getRecordStatusMeta(r.status);
        const statusBadge = `<span class="badge ${meta.badgeClass}">${U.escapeHtml(meta.label)}</span>`;
        let stageBtn = '';
        if (r.status === 'pending') {
          stageBtn = `<button type="button" class="btn btn-primary btn-sm" data-stage-approve="${U.escapeHtml(r.id)}">อนุมัติสมัคร</button>`;
        } else if (r.status === 'registered') {
          stageBtn = `<button type="button" class="btn btn-success btn-sm" data-stage-complete="${U.escapeHtml(r.id)}">เช็คชื่อจบงาน</button>`;
        }

        return `
          <tr>
            <td style="white-space: nowrap;">${U.formatDateThai(r.date)}</td>
            <td>
              ${
                stu
                  ? `<div class="student-cell">
                      <img src="${stu.avatar}" alt="">
                      <div>
                        <div class="cell-title">${U.escapeHtml(r.applicantName || stu.fullName)}${renderBanBadge(stu)}</div>
                        <div class="cell-sub">${U.escapeHtml(r.applicantStudentId || stu.studentId)}${(r.applicantPhone || stu.phone) ? ` • โทร ${U.escapeHtml(r.applicantPhone || stu.phone)}` : ''}</div>
                      </div>
                    </div>`
                  : '<span class="cell-sub">ไม่พบนักศึกษา</span>'
              }
            </td>
            <td>
              <div class="cell-title">${U.escapeHtml(r.title)}</div>
              <div class="cell-sub">${U.escapeHtml(r.category || '-')} • ${renderRecordTermBadge(r)}</div>
            </td>
            <td style="${hrsStyle}; white-space: nowrap;">${hrsText}</td>
            <td>${statusBadge}</td>
            <td>${U.escapeHtml(r.note || '-')}</td>
            <td>
              <div class="row-actions">
                ${stageBtn}
                <button type="button" class="btn btn-secondary btn-sm" data-edit-record="${U.escapeHtml(r.id)}">แก้ไข</button>
                <button type="button" class="btn btn-danger-soft btn-sm" data-delete-record="${U.escapeHtml(r.id)}">ลบ</button>
              </div>
            </td>
          </tr>
        `;
      })
      .join('');
  }

  function renderStudentsTable() {
    const allStudents = store.db.students || [];
    const activeAll = allStudents.filter((s) => !s.isBanned);
    const bannedAll = allStudents.filter((s) => s.isBanned);

    els.stuActiveCount.textContent = String(activeAll.length);
    els.stuBlacklistCount.textContent = String(bannedAll.length);

    // ช่องที่ 1: แก้ไขชั่วโมงนักศึกษา (บัญชีปกติ)
    const keyword = els.stuSearch.value.trim().toLowerCase();
    const faculty = els.stuFacultyFilter.value;
    const activeFiltered = activeAll.filter((s) => {
      if (faculty !== 'all' && s.faculty !== faculty) return false;
      if (keyword) {
        const hay = `${s.fullName} ${s.studentId} ${s.email} ${s.phone || ''} ${s.faculty} ${s.major}`.toLowerCase();
        if (!hay.includes(keyword)) return false;
      }
      return true;
    });

    if (!activeFiltered.length) {
      els.studentsTbody.innerHTML = `
        <tr><td colspan="6" style="text-align: center; padding: 30px; color: var(--text-muted);">
          ไม่พบข้อมูลนักศึกษาในช่องแก้ไข
        </td></tr>
      `;
    } else {
      els.studentsTbody.innerHTML = activeFiltered
        .map((s) => {
          const stuHours = U.roundHours(s.hours || 0);
          return `
            <tr>
              <td>
                <div class="student-cell">
                  <img src="${s.avatar}" alt="${U.escapeHtml(s.fullName)}">
                  <div>
                    <div class="cell-title">${U.escapeHtml(s.fullName)}</div>
                    <div class="cell-sub">รหัส ${U.escapeHtml(s.studentId)}</div>
                  </div>
                </div>
              </td>
              <td>
                <div><span class="badge badge-blue">${U.escapeHtml(s.email)}</span></div>
                <div class="cell-sub" style="margin-top: 4px;">โทร: ${U.escapeHtml(s.phone || '-')}</div>
              </td>
              <td>
                <div class="cell-title">${U.escapeHtml(s.faculty)}</div>
                <div class="cell-sub">${U.escapeHtml(s.major)} • ชั้นปี ${U.escapeHtml(s.year)}</div>
              </td>
              <td>
                <span class="hours-badge">${U.formatHours(stuHours)} ชม.</span>
              </td>
              <td>
                <button type="button" class="btn btn-primary btn-sm" data-manage-stu-hours="${U.escapeHtml(s.id)}">แก้ไขชั่วโมง</button>
              </td>
              <td>
                <button type="button" class="btn btn-danger btn-sm" data-ban-student="${U.escapeHtml(s.id)}">เข้า Blacklist</button>
              </td>
            </tr>
          `;
        })
        .join('');
    }

    // ช่องที่ 2: Blacklist (รายชื่อนักศึกษาที่ถูกแบน)
    const blackKeyword = els.blacklistSearch.value.trim().toLowerCase();
    const bannedFiltered = bannedAll.filter((s) => {
      if (blackKeyword) {
        const hay = `${s.fullName} ${s.studentId} ${s.email} ${s.phone || ''} ${s.faculty} ${s.major} ${s.banReason || ''}`.toLowerCase();
        if (!hay.includes(blackKeyword)) return false;
      }
      return true;
    });

    if (!bannedFiltered.length) {
      els.blacklistTbody.innerHTML = `
        <tr><td colspan="6" style="text-align: center; padding: 30px; color: var(--text-muted);">
          ยังไม่มีนักศึกษาใน Blacklist
        </td></tr>
      `;
    } else {
      els.blacklistTbody.innerHTML = bannedFiltered
        .map((s) => {
          const stuHours = U.roundHours(s.hours || 0);
          return `
            <tr>
              <td>
                <div class="student-cell">
                  <img src="${s.avatar}" alt="${U.escapeHtml(s.fullName)}">
                  <div>
                    <div class="cell-title">${U.escapeHtml(s.fullName)}<span class="badge badge-danger" style="margin-left: 6px;">Blacklist</span></div>
                    <div class="cell-sub">รหัส ${U.escapeHtml(s.studentId)} • ชม.สะสม ${U.formatHours(stuHours)} ชม.</div>
                  </div>
                </div>
              </td>
              <td>
                <div><span class="badge badge-blue">${U.escapeHtml(s.email)}</span></div>
                <div class="cell-sub" style="margin-top: 4px;">โทร: ${U.escapeHtml(s.phone || '-')}</div>
              </td>
              <td>
                <span class="badge badge-danger">${U.escapeHtml(U.formatBanDurationText(s))}</span>
                ${s.bannedAt ? `<div class="cell-sub" style="margin-top: 4px;">เริ่มแบน: ${U.formatDateTimeThai(s.bannedAt)}</div>` : ''}
              </td>
              <td>
                <div style="color: var(--danger-text); font-size: 0.9rem;">${U.escapeHtml(s.banReason || '-')}</div>
              </td>
              <td>
                <button type="button" class="btn btn-primary btn-sm" data-manage-stu-hours="${U.escapeHtml(s.id)}">แก้ไขชั่วโมง</button>
              </td>
              <td>
                <div class="row-actions">
                  <button type="button" class="btn btn-soft btn-sm" data-ban-student="${U.escapeHtml(s.id)}">กำหนดเวลา</button>
                  <button type="button" class="btn btn-success btn-sm" data-unban-student="${U.escapeHtml(s.id)}">ปลด Blacklist</button>
                </div>
              </td>
            </tr>
          `;
        })
        .join('');
    }
  }

  function getFilteredHistoryRecords() {
    const records = store.db.records || [];
    const activitiesMap = new Map((store.db.activities || []).map((a) => [a.id, a]));
    const keyword = els.histSearch.value.trim().toLowerCase();
    const actFilter = els.histActivity.value || 'all';

    return records
      .filter((r) => {
        if (actFilter === 'manual' && r.activityId) return false;
        if (actFilter !== 'all' && actFilter !== 'manual' && r.activityId !== actFilter) return false;
        if (keyword) {
          const stu = getStudentById(r.studentId);
          const act = r.activityId ? activitiesMap.get(r.activityId) : null;
          const hay = [
            r.title,
            r.category,
            r.note,
            r.applicantName,
            r.applicantStudentId,
            r.applicantPhone,
            r.applicantEmail,
            r.applicantNote,
            act ? act.location : '',
            stu ? `${stu.fullName} ${stu.studentId} ${stu.email} ${stu.phone || ''}` : ''
          ]
            .filter(Boolean)
            .join(' ')
            .toLowerCase();
          if (!hay.includes(keyword)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const cmpDate = String(b.date || '').localeCompare(String(a.date || ''));
        if (cmpDate !== 0) return cmpDate;
        return String(b.createdAt || '').localeCompare(String(a.createdAt || ''));
      });
  }

  let histHasSearched = false;

  function renderHistoryAuditSection() {
    const prevAct = els.histActivity.value || 'all';
    els.histActivity.innerHTML =
      '<option value="all">ทุกกิจกรรม / รายการปรับปรุง</option>' +
      '<option value="manual">เฉพาะรายการปรับปรุงโดยแอดมิน</option>' +
      (store.db.activities || [])
        .map((a) => `<option value="${U.escapeHtml(a.id)}">${U.escapeHtml(a.title)}</option>`)
        .join('');
    if ([...els.histActivity.options].some((o) => o.value === prevAct)) {
      els.histActivity.value = prevAct;
    }

    if (!histHasSearched) {
      els.historyStatsGrid.classList.add('hidden');
      els.historyStatsGrid.innerHTML = '';
      els.historyTbody.innerHTML = `
        <tr><td colspan="7" style="text-align: center; padding: 38px; color: var(--text-muted);">
          กรุณากรอกคำค้นหา หรือเลือกกิจกรรม แล้วกดปุ่ม <strong>ค้นหา</strong> เพื่อแสดงข้อมูลนักศึกษา
        </td></tr>
      `;
      return;
    }

    els.historyStatsGrid.classList.remove('hidden');

    const filtered = getFilteredHistoryRecords();
    const activitiesMap = new Map((store.db.activities || []).map((a) => [a.id, a]));

    const approvedList = filtered.filter((r) => r.status === 'approved');
    const waitingCheckinCount = filtered.filter((r) => r.status === 'registered').length;
    const pendingCount = filtered.filter((r) => r.status === 'pending').length;
    const rejectedCount = filtered.filter((r) => r.status === 'rejected').length;
    const approvedHours = U.roundHours(
      approvedList.reduce((acc, r) => acc + (Number(r.hours) || 0), 0)
    );

    els.historyStatsGrid.innerHTML = `
      <div class="stat-card">
        <div class="stat-label">รายการที่พบ</div>
        <div class="stat-value">${filtered.length}</div>
        <div class="stat-sub">จบงาน ${approvedList.length} • รอเช็คชื่อ ${waitingCheckinCount}</div>
      </div>
      <div class="stat-card" style="border-left-color: #d97706;">
        <div class="stat-label">รอพิจารณา / ไม่ผ่าน</div>
        <div class="stat-value">${pendingCount + rejectedCount}</div>
        <div class="stat-sub">รออนุมัติ ${pendingCount} • ไม่อนุมัติ ${rejectedCount}</div>
      </div>
      <div class="stat-card" style="border-left-color: #047857;">
        <div class="stat-label">ชั่วโมงรวมที่ผ่าน</div>
        <div class="stat-value">${U.formatHours(approvedHours)}</div>
        <div class="stat-sub">นับเฉพาะรายการที่เช็คชื่อจบงานแล้ว</div>
      </div>
    `;

    if (!filtered.length) {
      els.historyTbody.innerHTML = `
        <tr><td colspan="7" style="text-align: center; padding: 34px; color: var(--text-muted);">
          ไม่พบประวัติการเข้ากิจกรรมที่ตรงกับเงื่อนไข
        </td></tr>
      `;
      return;
    }

    els.historyTbody.innerHTML = filtered
      .map((r) => {
        const stu = getStudentById(r.studentId);
        const act = r.activityId ? activitiesMap.get(r.activityId) : null;
        const hrs = U.roundHours(r.hours || 0);
        const hrsText = hrs >= 0 ? `+${U.formatHours(hrs)} ชม.` : `${U.formatHours(hrs)} ชม.`;
        const hrsStyle = r.status === 'approved'
          ? 'color: var(--success-text); font-weight: 700;'
          : 'color: var(--text-muted); font-weight: 600;';
        const meta = U.getRecordStatusMeta(r.status);
        const statusBadge = `<span class="badge ${meta.badgeClass}">${U.escapeHtml(meta.label)}</span>`;

        const dispName = r.applicantName || (stu ? stu.fullName : 'ไม่พบนักศึกษา');
        const dispStuId = r.applicantStudentId || (stu ? stu.studentId : '-');
        const dispPhone = r.applicantPhone || (stu ? stu.phone : '');
        const dispEmail = r.applicantEmail || (stu ? stu.email : '');
        const dispFaculty = r.applicantFaculty || (stu ? stu.faculty : '');
        const subContact = [dispStuId, dispPhone ? `โทร ${dispPhone}` : '', dispEmail].filter(Boolean).join(' • ');

        return `
          <tr>
            <td style="white-space: nowrap;">
              <div>${U.formatDateThai(r.date)}</div>
              ${r.createdAt ? `<div class="cell-sub">บันทึก: ${U.formatDateTimeThai(r.createdAt)}</div>` : ''}
            </td>
            <td>
              ${
                stu
                  ? `<div class="student-cell">
                      <img src="${stu.avatar}" alt="">
                      <div>
                        <div class="cell-title">${U.escapeHtml(dispName)}${renderBanBadge(stu)}</div>
                        <div class="cell-sub">${U.escapeHtml(subContact)}</div>
                        ${dispFaculty ? `<div class="cell-sub">${U.escapeHtml(dispFaculty)}</div>` : ''}
                      </div>
                    </div>`
                  : `<div class="cell-title">${U.escapeHtml(dispName)}</div><div class="cell-sub">${U.escapeHtml(subContact)}</div>`
              }
            </td>
            <td>
              <div class="cell-title">${U.escapeHtml(r.title)}</div>
              <div class="cell-sub">${U.escapeHtml(r.category || '-')}${act && act.location ? ` • สถานที่: ${U.escapeHtml(act.location)}` : ''} • ${renderRecordTermBadge(r)}</div>
            </td>
            <td style="white-space: nowrap; ${hrsStyle}">${hrsText}</td>
            <td>${statusBadge}</td>
            <td>
              <div>${U.escapeHtml(r.note || '-')}</div>
              ${r.applicantNote ? `<div class="cell-sub" style="color: var(--blue-800); margin-top: 3px;">ผู้สมัครระบุ: ${U.escapeHtml(r.applicantNote)}</div>` : ''}
            </td>
            <td>
              ${
                stu
                  ? `<button type="button" class="btn btn-soft btn-sm" data-manage-stu-hours="${U.escapeHtml(stu.id)}">ดูรายบุคคล</button>`
                  : '<span class="cell-sub">-</span>'
              }
            </td>
          </tr>
        `;
      })
      .join('');
  }

  function updateSettingsTermPreview() {
    const label = U.formatSemesterLabel(els.setSemesterTerm.value, els.setAcademicYear.value, '');
    els.setCurrentTermPreview.textContent = label
      ? `ภาคเรียนปัจจุบันที่จะแสดง: ${label}`
      : 'ยังไม่ระบุภาคเรียนและปีการศึกษา';
  }

  function renderSettingsSection() {
    const defSem = U.inferSemesterFromDate('');
    const settings = store.db.settings || {};
    const curTerm = (settings.semesterTerm === '1' || settings.semesterTerm === '2') ? settings.semesterTerm : defSem.semesterTerm;
    const curYear = /^\d{4}$/.test(String(settings.academicYear || '')) ? String(settings.academicYear) : defSem.academicYear;

    els.setAllowedDomains.value = (settings.allowedDomains || CFG.ALLOWED_EMAIL_DOMAINS).join(', ');
    els.setSemesterTerm.value = curTerm;
    els.setAcademicYear.value = curYear;
    els.setNewAdminPw.value = '';
    els.resetTermPassword.value = '';
    updateSettingsTermPreview();

    const students = store.db.students || [];
    const records = store.db.records || [];
    const totalCurrentHours = U.roundHours(students.reduce((sum, s) => sum + (Number(s.hours) || 0), 0));
    const activeApprovedCount = records.filter((r) => r.status === 'approved' && !r.termArchived).length;
    const termLabel = String(settings.currentSemester || '').trim() || U.formatSemesterLabel(curTerm, curYear, '');
    const lastResetText = settings.lastHoursResetAt ? U.formatDateTimeThai(settings.lastHoursResetAt) : 'ยังไม่เคยรีเซ็ตชั่วโมง';

    // เสนอเทอมถัดไปให้แก้สะดวก (สามารถเปลี่ยนเป็นเทอม 1 หรือ 2 ได้อิสระ)
    const curYearNum = parseInt(curYear, 10);
    if (curTerm === '1') {
      els.resetTermSelect.value = '2';
      if (Number.isInteger(curYearNum)) els.resetAcademicYear.value = String(curYearNum);
    } else {
      els.resetTermSelect.value = '1';
      if (Number.isInteger(curYearNum)) els.resetAcademicYear.value = String(curYearNum + 1);
    }

    els.resetSemesterStatusBox.innerHTML = `
      <div style="display: flex; flex-direction: column; gap: 4px; font-size: 0.9rem;">
        <div><strong>ภาคเรียนที่บันทึกไว้ตอนนี้:</strong> <span class="badge badge-blue">${U.escapeHtml(termLabel)}</span> • <strong>รีเซ็ตชั่วโมงล่าสุด:</strong> ${U.escapeHtml(lastResetText)}</div>
        <div><strong>สถานะภาคเรียนนี้:</strong> นักศึกษา ${students.length} คน • ชั่วโมงสะสมรวม <strong>${U.formatHours(totalCurrentHours)} ชั่วโมง</strong> • รายการจบงานภาคเรียนนี้ ${activeApprovedCount} รายการ</div>
      </div>
    `;

    const supa = store.getSupabaseStatus();
    if (supa.url && !els.supaUrlInput.value) els.supaUrlInput.value = supa.url;
    if (supa.anonKey && !els.supaAnonKeyInput.value) els.supaAnonKeyInput.value = supa.anonKey;

    if (supa.active) {
      const sourceNote = supa.source === 'config'
        ? 'ตั้งค่าผ่านไฟล์ <code>js/config.js</code> (พร้อมใช้งานทุกเครื่อง/นักศึกษาทุกคน)'
        : 'เชื่อมต่อผ่านเบราว์เซอร์นี้ (แนะนำให้นำ URL และ Anon Key ไปใส่ใน <code>js/config.js</code> ด้วยเพื่อให้นักศึกษาทุกคนใช้ฐานข้อมูลเดียวกัน)';
      els.supabaseStatusBox.innerHTML = `
        <div style="display: flex; flex-direction: column; gap: 4px; font-size: 0.9rem;">
          <div><span class="badge badge-success">✓ เชื่อมต่อ Supabase สำเร็จ</span> <strong>${U.escapeHtml(supa.url)}</strong></div>
          <div>${sourceNote}</div>
        </div>
      `;
      els.supabaseErrorBox.classList.add('hidden');
      els.supabaseErrorBox.textContent = '';
      els.btnSyncLocalSupa.classList.remove('hidden');
    } else {
      const fallbackLabel = store.useServer ? 'เซิร์ฟเวอร์ (data/db.json)' : 'เบราว์เซอร์ (localStorage)';
      els.supabaseStatusBox.innerHTML = `
        <div style="display: flex; flex-direction: column; gap: 4px; font-size: 0.9rem;">
          <div><span class="badge badge-slate">ยังไม่ได้เชื่อมต่อ Supabase</span> กำลังใช้โหมดสำรอง: <strong>${fallbackLabel}</strong></div>
          <div>นำไฟล์ <code>supabase-setup.sql</code> ไปกด Run ใน Supabase SQL Editor แล้วใส่ค่า URL / Anon Key ด้านล่างหรือใน <code>js/config.js</code></div>
        </div>
      `;
      if (supa.error) {
        els.supabaseErrorBox.textContent = supa.error;
        els.supabaseErrorBox.classList.remove('hidden');
      } else {
        els.supabaseErrorBox.classList.add('hidden');
        els.supabaseErrorBox.textContent = '';
      }
      els.btnSyncLocalSupa.classList.add('hidden');
    }
    els.btnClearSupaOverride.classList.toggle('hidden', supa.source !== 'override');
  }

  // =========================================================
  // Modals: กิจกรรม, ผู้เข้าร่วม, บันทึกชั่วโมง, แก้ไขชั่วโมงรายบุคคล
  // =========================================================

  function openActivityModal(activityId, presetDate) {
    if (activityId) {
      const act = (store.db.activities || []).find((a) => a.id === activityId);
      if (!act) return;
      els.activityModalTitle.textContent = 'แก้ไขข้อมูลกิจกรรม';
      els.actId.value = act.id;
      els.actTitle.value = act.title;
      els.actCategory.value = act.category || CFG.ACTIVITY_CATEGORIES[0];
      els.actHours.value = act.hours;
      els.actDate.value = act.date || U.todayIso();
      els.actTime.value = act.time || '';
      els.actLocation.value = act.location || '';
      els.actMax.value = act.maxParticipants || 0;
      const settings = store.db.settings || {};
      const defSem = U.inferSemesterFromDate(act.date || '');
      els.actStatusInput.value = act.status || 'open';
      els.actSemesterTerm.value = (act.semesterTerm === '1' || act.semesterTerm === '2') ? act.semesterTerm : (settings.semesterTerm || defSem.semesterTerm);
      els.actAcademicYear.value = /^\d{4}$/.test(String(act.academicYear || '')) ? String(act.academicYear) : (settings.academicYear || defSem.academicYear);
      els.actDesc.value = act.description || '';
    } else {
      const settings = store.db.settings || {};
      const targetDate = presetDate || U.todayIso();
      const defSem = U.inferSemesterFromDate(targetDate);
      els.activityModalTitle.textContent = 'เพิ่มกิจกรรมใหม่';
      els.activityForm.reset();
      els.actId.value = '';
      els.actCategory.value = CFG.ACTIVITY_CATEGORIES[0];
      els.actHours.value = 3;
      els.actDate.value = targetDate;
      els.actTime.value = '09:00 - 12:00 น.';
      els.actMax.value = 100;
      els.actStatusInput.value = 'open';
      els.actSemesterTerm.value = settings.semesterTerm || defSem.semesterTerm;
      els.actAcademicYear.value = settings.academicYear || defSem.academicYear;
    }
    els.activityModal.classList.remove('hidden');
  }

  function renderParticipantsModal(activityId, options) {
    const preserveChecked = Boolean(options && options.preserveChecked);
    const previouslyCheckedIds = preserveChecked
      ? new Set([...els.participantsTbody.querySelectorAll('.participant-check:checked')].map((cb) => cb.value))
      : null;

    activeParticipantsActivityId = activityId;
    const act = (store.db.activities || []).find((a) => a.id === activityId);
    if (!act) {
      if (preserveChecked) els.participantsModal.classList.add('hidden');
      return;
    }

    const allList = (store.db.records || []).filter((r) => r.activityId === activityId);
    const pendingCount = allList.filter((r) => r.status === 'pending').length;
    const registeredCount = allList.filter((r) => r.status === 'registered').length;
    const completedCount = allList.filter((r) => r.status === 'approved').length;

    const filterVal = els.participantsStatusFilter.value || 'all';
    const list = allList.filter((r) => filterVal === 'all' || r.status === filterVal);

    els.participantsTitle.textContent = `ผู้สมัคร & เช็คชื่อจบงาน: ${act.title}`;
    els.participantsSummary.innerHTML =
      `ชั่วโมง: <strong>+${U.formatHours(act.hours)} ชม.</strong> | ` +
      `รออนุมัติสมัคร <strong>${pendingCount}</strong> • ` +
      `รอเช็คจบงาน <strong>${registeredCount}</strong> • ` +
      `จบงานแล้ว <strong>${completedCount}</strong>`;

    els.btnApproveAllParticipants.disabled = pendingCount === 0;
    els.btnCompleteAllParticipants.disabled = registeredCount === 0;
    if (!preserveChecked) {
      els.participantsSelectAll.checked = false;
    }

    if (!list.length) {
      els.participantsTbody.innerHTML = `
        <tr><td colspan="6" style="text-align: center; padding: 28px; color: var(--text-muted);">
          ไม่มีรายชื่อนักศึกษาในสถานะที่เลือก
        </td></tr>
      `;
    } else {
      els.participantsTbody.innerHTML = list
        .map((r) => {
          const stu = getStudentById(r.studentId);
          const isBannedStu = Boolean(stu && stu.isBanned);
          const disabledBanAttr = isBannedStu ? 'disabled title="นักศึกษาถูกแบนอยู่ กรุณาปลดแบนก่อน"' : '';
          const meta = U.getRecordStatusMeta(r.status);
          const badge = `<span class="badge ${meta.badgeClass}">${U.escapeHtml(meta.label)}</span>`;

          let stageActions = '';
          if (r.status === 'pending') {
            stageActions = `
              <button type="button" class="btn btn-primary btn-sm" data-stage-approve="${U.escapeHtml(r.id)}" ${disabledBanAttr}>อนุมัติสมัคร</button>
              <button type="button" class="btn btn-danger-soft btn-sm" data-quick-reject="${U.escapeHtml(r.id)}">ไม่อนุมัติ</button>
            `;
          } else if (r.status === 'registered') {
            stageActions = `
              <button type="button" class="btn btn-success btn-sm" data-stage-complete="${U.escapeHtml(r.id)}">เช็คชื่อจบงาน</button>
              <button type="button" class="btn btn-danger-soft btn-sm" data-quick-reject="${U.escapeHtml(r.id)}">ไม่มาเข้าร่วม</button>
            `;
          } else if (r.status === 'rejected') {
            stageActions = `<button type="button" class="btn btn-primary btn-sm" data-stage-approve="${U.escapeHtml(r.id)}" ${disabledBanAttr}>เปลี่ยนเป็นอนุมัติสมัคร</button>`;
          }

          const appPhone = r.applicantPhone || (stu ? stu.phone : '');
          const appName = r.applicantName || (stu ? stu.fullName : '');
          const appStuId = r.applicantStudentId || (stu ? stu.studentId : '');
          const appEmail = r.applicantEmail || (stu ? stu.email : '-');
          const appSub = [appStuId, appPhone ? `โทร ${appPhone}` : '', r.applicantFaculty ? `${r.applicantFaculty}${r.applicantMajor ? ' • ' + r.applicantMajor : ''}` : ''].filter(Boolean).join(' • ');
          const isCheckedAttr = previouslyCheckedIds && previouslyCheckedIds.has(r.id) ? 'checked' : '';
          return `
            <tr>
              <td><input type="checkbox" class="participant-check" value="${U.escapeHtml(r.id)}" ${isCheckedAttr}></td>
              <td>
                ${
                  stu
                    ? `<div class="student-cell">
                        <img src="${stu.avatar}" alt="">
                        <div>
                          <div class="cell-title">${U.escapeHtml(appName)}${renderBanBadge(stu)}</div>
                          <div class="cell-sub">${U.escapeHtml(appSub)}</div>
                          ${r.applicantNote ? `<div class="cell-sub" style="color: var(--blue-800);">หมายเหตุผู้สมัคร: ${U.escapeHtml(r.applicantNote)}</div>` : ''}
                        </div>
                      </div>`
                    : 'ไม่พบนักศึกษา'
                }
              </td>
              <td>${U.escapeHtml(appEmail)}</td>
              <td><strong>${U.formatHours(r.hours)} ชม.</strong></td>
              <td>${badge}</td>
              <td>
                <div class="row-actions">
                  ${stageActions}
                  <button type="button" class="btn btn-secondary btn-sm" data-edit-record="${U.escapeHtml(r.id)}">แก้ไข</button>
                </div>
              </td>
            </tr>
          `;
        })
        .join('');
    }

    els.participantsModal.classList.remove('hidden');
  }

  function openRecordModal(recordId, presetStudentId) {
    const students = store.db.students || [];
    const activities = store.db.activities || [];

    els.recStudent.innerHTML = students
      .map((s) => `<option value="${U.escapeHtml(s.id)}">${U.escapeHtml(s.studentId)} - ${U.escapeHtml(s.fullName)}</option>`)
      .join('');

    els.recActivitySelect.innerHTML =
      '<option value="">-- กำหนดรายการเอง (ไม่ได้ผูกกับกิจกรรม) --</option>' +
      activities
        .map((a) => `<option value="${U.escapeHtml(a.id)}">${U.escapeHtml(a.title)} (+${U.formatHours(a.hours)} ชม.)</option>`)
        .join('');

    if (recordId) {
      const rec = (store.db.records || []).find((r) => r.id === recordId);
      if (!rec) return;
      els.recordModalTitle.textContent = 'แก้ไขรายการชั่วโมงกิจกรรม';
      els.recId.value = rec.id;
      els.recStudent.value = rec.studentId;
      els.recActivitySelect.value = rec.activityId || '';
      els.recTitle.value = rec.title;
      els.recCategory.value = rec.category || 'กิจกรรมมหาวิทยาลัย';
      els.recHours.value = rec.hours;
      els.recDate.value = rec.date || U.todayIso();
      const settings = store.db.settings || {};
      const defSem = U.inferSemesterFromDate(rec.date || rec.createdAt || '');
      els.recStatusInput.value = rec.status || 'approved';
      els.recSemesterTerm.value = (rec.semesterTerm === '1' || rec.semesterTerm === '2') ? rec.semesterTerm : (settings.semesterTerm || defSem.semesterTerm);
      els.recAcademicYear.value = /^\d{4}$/.test(String(rec.academicYear || '')) ? String(rec.academicYear) : (settings.academicYear || defSem.academicYear);
      els.recNote.value = rec.note || '';
    } else {
      const settings = store.db.settings || {};
      const defSem = U.inferSemesterFromDate('');
      els.recordModalTitle.textContent = 'บันทึก / ให้ชั่วโมงกิจกรรมแก่นักศึกษา';
      els.recordForm.reset();
      els.recId.value = '';
      if (presetStudentId) {
        els.recStudent.value = presetStudentId;
      } else if (students.length) {
        els.recStudent.value = students[0].id;
      }
      if (activities.length) {
        els.recActivitySelect.value = activities[0].id;
        els.recTitle.value = activities[0].title;
        els.recCategory.value = activities[0].category;
        els.recHours.value = activities[0].hours;
        els.recDate.value = activities[0].date || U.todayIso();
        els.recSemesterTerm.value = activities[0].semesterTerm || settings.semesterTerm || defSem.semesterTerm;
        els.recAcademicYear.value = activities[0].academicYear || settings.academicYear || defSem.academicYear;
      } else {
        els.recDate.value = U.todayIso();
        els.recHours.value = 3;
        els.recSemesterTerm.value = settings.semesterTerm || defSem.semesterTerm;
        els.recAcademicYear.value = settings.academicYear || defSem.academicYear;
      }
      els.recStatusInput.value = 'approved';
    }

    els.recordModal.classList.remove('hidden');
  }

  function renderStudentHoursModal(studentInternalId, options) {
    const preserveHoursInput = Boolean(options && options.preserveHoursInput);
    activeStudentHoursId = studentInternalId;
    const stu = getStudentById(studentInternalId);
    if (!stu) return;

    const records = (store.db.records || [])
      .filter((r) => r.studentId === studentInternalId)
      .sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
    const stuHours = U.roundHours(stu.hours || 0);

    els.stuHoursModalTitle.textContent = `แก้ไขชั่วโมงของแต่ละคน: ${stu.fullName}`;
    els.editStuHoursId.value = stu.id;
    const editingHoursField = Boolean(preserveHoursInput && els.editStuHoursVal && document.activeElement === els.editStuHoursVal);
    if (!editingHoursField) {
      els.editStuHoursVal.value = stuHours;
    }

    els.stuHoursProfileBox.innerHTML = `
      <div class="student-cell">
        <img src="${stu.avatar}" alt="" style="width: 56px; height: 56px;">
        <div>
          <div style="font-size: 1.05rem; font-weight: 700; color: var(--blue-950);">${U.escapeHtml(stu.fullName)}${renderBanBadge(stu)}</div>
          <div style="font-size: 0.85rem;">รหัส ${U.escapeHtml(stu.studentId)} • ${U.escapeHtml(stu.email)}${stu.phone ? ` • โทร ${U.escapeHtml(stu.phone)}` : ''}</div>
          <div style="font-size: 0.82rem; color: var(--text-muted);">${U.escapeHtml(stu.faculty)} (${U.escapeHtml(stu.major)})</div>
        </div>
      </div>
      <div style="display: flex; align-items: center; gap: 16px; flex-wrap: wrap;">
        <div style="text-align: right;">
          <div style="font-size: 0.8rem; color: var(--text-muted);">ชั่วโมงของนักศึกษา</div>
          <div style="font-size: 1.6rem; font-weight: 700; color: var(--blue-700);">
            ${U.formatHours(stuHours)} <span style="font-size: 0.9rem; font-weight: 500;">ชั่วโมง</span>
          </div>
        </div>
        ${
          stu.isBanned
            ? `<button type="button" class="btn btn-success btn-sm" data-unban-student="${U.escapeHtml(stu.id)}">ปลดแบนนักศึกษา</button>`
            : `<button type="button" class="btn btn-danger btn-sm" data-ban-student="${U.escapeHtml(stu.id)}">แบนนักศึกษา</button>`
        }
      </div>
    `;

    if (stu.isBanned) {
      els.stuHoursBanBanner.innerHTML = `
        <div style="display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap;">
          <div>
            <strong>บัญชีนี้กำลังถูกแบนอยู่ (${U.escapeHtml(U.formatBanDurationText(stu))})</strong>
            ${stu.banReason ? `— เหตุผล: ${U.escapeHtml(stu.banReason)}` : ''}
            ${stu.bannedAt ? `<span style="font-size: 0.82rem; opacity: 0.85;"> (เริ่มแบน ${U.formatDateTimeThai(stu.bannedAt)})</span>` : ''}
          </div>
        </div>
      `;
      els.stuHoursBanBanner.classList.remove('hidden');
    } else {
      els.stuHoursBanBanner.classList.add('hidden');
      els.stuHoursBanBanner.innerHTML = '';
    }

    if (!records.length) {
      els.stuHoursRecordsTbody.innerHTML = `
        <tr><td colspan="6" style="text-align: center; padding: 26px; color: var(--text-muted);">
          นักศึกษาคนนี้ยังไม่มีรายการกิจกรรม
        </td></tr>
      `;
    } else {
      els.stuHoursRecordsTbody.innerHTML = records
        .map((r) => {
          const hrs = U.roundHours(r.hours);
          const hrsText = hrs >= 0 ? `+${U.formatHours(hrs)} ชม.` : `${U.formatHours(hrs)} ชม.`;
          const hrsStyle = hrs >= 0 ? 'color: var(--blue-700); font-weight: 700;' : 'color: #dc2626; font-weight: 700;';

          const meta = U.getRecordStatusMeta(r.status);
          const badge = `<span class="badge ${meta.badgeClass}">${U.escapeHtml(meta.label)}</span>`;

          return `
            <tr>
              <td style="white-space: nowrap;">${U.formatDateThai(r.date)}</td>
              <td>
                <div class="cell-title">${U.escapeHtml(r.title)}</div>
                <div class="cell-sub">${U.escapeHtml(r.category || '-')} • ${renderRecordTermBadge(r)}</div>
              </td>
              <td style="${hrsStyle}; white-space: nowrap;">${hrsText}</td>
              <td>${badge}</td>
              <td>${U.escapeHtml(r.note || '-')}</td>
              <td>
                <div class="row-actions">
                  <button type="button" class="btn btn-secondary btn-sm" data-edit-record="${U.escapeHtml(r.id)}">แก้ไข</button>
                  <button type="button" class="btn btn-danger-soft btn-sm" data-delete-record="${U.escapeHtml(r.id)}">ลบ</button>
                </div>
              </td>
            </tr>
          `;
        })
        .join('');
    }

    els.stuHoursModal.classList.remove('hidden');
  }

  function updateBanExpirePreview(fromCustomDatetime) {
    if (fromCustomDatetime) {
      banUntilManualMode = true;
      const rawUntil = String(els.banStuUntil.value || '').trim();
      if (!rawUntil) {
        els.banStuDays.value = '0';
        els.banStuHours.value = '0';
        els.banStuMinutes.value = '0';
        els.banStuExpirePreview.textContent = 'ระยะเวลา Blacklist: แบนถาวร (แอดมินต้องกดปลดเอง)';
        return;
      }
      const untilMs = Date.parse(rawUntil);
      const diffMin = Math.round((untilMs - Date.now()) / 60000);
      if (Number.isNaN(untilMs) || diffMin <= 0) {
        els.banStuExpirePreview.textContent = 'กรุณาเลือกวันและเวลาในอนาคต';
        return;
      }
      const d = Math.floor(diffMin / 1440);
      const rem = diffMin % 1440;
      const h = Math.floor(rem / 60);
      const m = rem % 60;
      els.banStuDays.value = String(d);
      els.banStuHours.value = String(h);
      els.banStuMinutes.value = String(m);
      els.banStuExpirePreview.textContent = `แบน ${U.formatDurationMinutesThai(diffMin)} • ปลด Blacklist อัตโนมัติ: ${U.formatDateTimeThai(new Date(untilMs).toISOString())}`;
      return;
    }

    banUntilManualMode = false;
    const d = parseInt(String(els.banStuDays.value || '0').trim(), 10);
    const h = parseInt(String(els.banStuHours.value || '0').trim(), 10);
    const m = parseInt(String(els.banStuMinutes.value || '0').trim(), 10);
    if (Number.isNaN(d) || d < 0 || Number.isNaN(h) || h < 0 || Number.isNaN(m) || m < 0) {
      els.banStuExpirePreview.textContent = 'กรุณาระบุวัน/ชั่วโมง/นาทีเป็นตัวเลขตั้งแต่ 0 ขึ้นไป';
      return;
    }
    const totalMins = d * 1440 + h * 60 + m;
    if (totalMins === 0) {
      els.banStuUntil.value = '';
      els.banStuExpirePreview.textContent = 'ระยะเวลา Blacklist: แบนถาวร (แอดมินต้องกดปลดเอง)';
      return;
    }
    const untilIso = new Date(Date.now() + totalMins * 60000).toISOString();
    els.banStuUntil.value = toDatetimeLocalValue(untilIso);
    els.banStuExpirePreview.textContent = `แบน ${U.formatDurationMinutesThai(totalMins)} • ปลด Blacklist อัตโนมัติ: ${U.formatDateTimeThai(untilIso)}`;
  }

  function openBanStudentModal(studentInternalId) {
    const stu = getStudentById(studentInternalId);
    if (!stu) return;
    els.banStuId.value = stu.id;
    els.banModalTitle.textContent = stu.isBanned
      ? 'แก้ไขเวลา / ข้อมูล Blacklist'
      : 'เพิ่มเข้า Blacklist / แบนบัญชีนักศึกษา';
    els.banStuSubmitBtn.textContent = stu.isBanned
      ? 'บันทึกเวลา Blacklist'
      : 'ยืนยันแบนนักศึกษา';

    if (stu.isBanned) {
      els.banStuReason.value = stu.banReason || '';
      if (stu.banUntil) {
        els.banStuUntil.value = toDatetimeLocalValue(stu.banUntil);
        updateBanExpirePreview(true);
      } else {
        els.banStuDays.value = '0';
        els.banStuHours.value = '0';
        els.banStuMinutes.value = '0';
        updateBanExpirePreview(false);
      }
    } else {
      els.banStuDays.value = '7';
      els.banStuHours.value = '0';
      els.banStuMinutes.value = '0';
      els.banStuReason.value = '';
      updateBanExpirePreview(false);
    }

    els.banStuInfo.innerHTML = `
      <div class="student-cell">
        <img src="${stu.avatar}" alt="">
        <div>
          <div class="cell-title">${U.escapeHtml(stu.fullName)}</div>
          <div class="cell-sub">รหัส ${U.escapeHtml(stu.studentId)} • ${U.escapeHtml(stu.email)}</div>
        </div>
      </div>
    `;
    els.banStudentModal.classList.remove('hidden');
  }

  function downloadCsv(lines, filename, successMsg) {
    const csvContent =
      '\uFEFF' +
      lines
        .map((row) =>
          row.map((col) => `"${String(col || '').replace(/"/g, '""')}"`).join(',')
        )
        .join('\r\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
    U.showToast(successMsg, 'success');
  }

  function exportStudentsCsv() {
    const lines = [['รหัสนักศึกษา', 'ชื่อ-นามสกุล', 'อีเมลมหาวิทยาลัย', 'เบอร์โทรศัพท์', 'คณะ', 'สาขาวิชา', 'ชั้นปี', 'ชั่วโมง', 'สถานะบัญชี', 'ระยะเวลาแบน', 'วันหมดอายุแบน', 'เหตุผลการแบน']];

    (store.db.students || []).forEach((s) => {
      lines.push([
        s.studentId,
        s.fullName,
        s.email,
        s.phone || '',
        s.faculty,
        s.major,
        s.year,
        U.formatHours(s.hours || 0),
        s.isBanned ? 'ถูกแบน' : 'ปกติ',
        s.isBanned ? U.formatBanDurationText(s) : '-',
        s.isBanned && s.banUntil ? U.formatDateTimeThai(s.banUntil) : '-',
        s.banReason || ''
      ]);
    });

    downloadCsv(lines, `activity-hours-report-${U.todayIso()}.csv`, 'ส่งออกรายงาน CSV เรียบร้อยแล้ว');
  }

  function exportHistoryCsv() {
    if (!histHasSearched) {
      U.showToast('กรุณากดปุ่มค้นหาข้อมูลก่อนส่งออกรายงาน CSV', 'error');
      return;
    }
    const filtered = getFilteredHistoryRecords();
    const activitiesMap = new Map((store.db.activities || []).map((a) => [a.id, a]));
    const lines = [['วันที่กิจกรรม', 'ภาคเรียน / ปีการศึกษา', 'เวลาที่บันทึก', 'รหัสนักศึกษา', 'ชื่อ-นามสกุล', 'เบอร์โทรศัพท์', 'อีเมล', 'ชื่อกิจกรรม', 'หมวดหมู่', 'สถานที่จัดกิจกรรม', 'ชั่วโมง', 'สถานะ', 'ข้อมูลเพิ่มเติมผู้สมัคร', 'หมายเหตุ']];

    filtered.forEach((r) => {
      const stu = getStudentById(r.studentId);
      const act = r.activityId ? activitiesMap.get(r.activityId) : null;
      const meta = U.getRecordStatusMeta(r.status);
      const termText = U.getRecordTermLabel(r, store.db && store.db.settings);
      lines.push([
        U.formatDateThai(r.date),
        r.termArchived ? `${termText} (ภาคเรียนก่อน)` : termText,
        r.createdAt ? U.formatDateTimeThai(r.createdAt) : '-',
        r.applicantStudentId || (stu ? stu.studentId : ''),
        r.applicantName || (stu ? stu.fullName : ''),
        r.applicantPhone || (stu ? stu.phone : ''),
        r.applicantEmail || (stu ? stu.email : ''),
        r.title,
        r.category || '',
        act && act.location ? act.location : '-',
        U.formatHours(r.hours || 0),
        meta.label,
        r.applicantNote || '',
        r.note || ''
      ]);
    });

    downloadCsv(lines, `activity-history-report-${U.todayIso()}.csv`, 'ส่งออกรายงานประวัติเข้ากิจกรรม CSV เรียบร้อยแล้ว');
  }

  function bindEvents() {
    document.querySelectorAll('[data-toggle-pw]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = document.getElementById(btn.dataset.togglePw);
        if (!target) return;
        const isPw = target.type === 'password';
        target.type = isPw ? 'text' : 'password';
        btn.textContent = isPw ? 'ซ่อน' : 'แสดง';
      });
    });

    document.querySelectorAll('[data-close-modal]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const modal = document.getElementById(btn.dataset.closeModal);
        if (modal) modal.classList.add('hidden');
      });
    });

    els.mobileMenuBtn.addEventListener('click', () => {
      els.sidebar.classList.toggle('open');
    });

    els.sidebarLinks.forEach((btn) => {
      btn.addEventListener('click', () => showSection(btn.dataset.adminSec));
    });

    els.stuPanelButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const panel = btn.dataset.stuPanel;
        els.stuPanelButtons.forEach((b) => {
          b.classList.toggle('active', b.dataset.stuPanel === panel);
        });
        els.stuPanelEdit.classList.toggle('hidden', panel !== 'edit');
        els.stuPanelBlacklist.classList.toggle('hidden', panel !== 'blacklist');
      });
    });

    els.quickGoStudents.addEventListener('click', () => showSection('students'));
    els.quickAddActivity.addEventListener('click', () => {
      showSection('activities');
      openActivityModal(null);
    });

    els.overviewRefreshBtn.addEventListener('click', async () => {
      await store.refresh();
      renderAll();
      U.showToast('อัปเดตข้อมูลล่าสุดแล้ว', 'info');
    });

    // เข้าสู่ระบบ / ออกจากระบบแอดมิน
    els.loginForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      els.loginError.classList.add('hidden');
      els.loginError.textContent = '';
      if (els.loginBtn) {
        els.loginBtn.disabled = true;
        els.loginBtn.textContent = 'กำลังตรวจสอบ...';
      }
      try {
        const admin = await store.loginAdmin(els.adminPassword.value);
        currentAdmin = admin;
        try {
          sessionStorage.setItem(CFG.ADMIN_SESSION_KEY, JSON.stringify(admin));
        } catch (_storageErr) {
          // ignore storage access errors in restricted contexts
        }
        els.loginForm.reset();
        if (!store.db) {
          await store.refresh();
        }
        renderAll();
        U.showToast('เข้าสู่ระบบแอดมินสำเร็จ', 'success');
      } catch (err) {
        const msg = (err && err.message) || 'ไม่สามารถเข้าสู่ระบบผู้ดูแลระบบได้';
        els.loginError.textContent = msg;
        els.loginError.classList.remove('hidden');
        renderLoginConnectionStatus(false);
        U.showToast(msg, 'error');
      } finally {
        if (els.loginBtn) {
          els.loginBtn.disabled = false;
          els.loginBtn.textContent = 'เข้าสู่ระบบผู้ดูแลระบบ';
        }
      }
    });

    els.adminLogoutBtn.addEventListener('click', () => {
      currentAdmin = null;
      try {
        sessionStorage.removeItem(CFG.ADMIN_SESSION_KEY);
      } catch (_storageErr) {
        // ignore storage access errors
      }
      renderAll();
      U.showToast('ออกจากระบบผู้ดูแลระบบแล้ว', 'info');
    });

    // ตัวกรอง
    els.actSearch.addEventListener('input', renderActivitiesTable);
    els.actStatus.addEventListener('change', renderActivitiesTable);
    els.recSearch.addEventListener('input', renderHoursSection);
    els.recStatus.addEventListener('change', renderHoursSection);
    els.recActivityFilter.addEventListener('change', renderHoursSection);
    els.stuSearch.addEventListener('input', renderStudentsTable);
    els.stuFacultyFilter.addEventListener('change', renderStudentsTable);
    els.blacklistSearch.addEventListener('input', renderStudentsTable);

    els.histSearchForm.addEventListener('submit', (e) => {
      e.preventDefault();
      histHasSearched = true;
      renderHistoryAuditSection();
    });
    els.histSearch.addEventListener('input', () => {
      if (histHasSearched && !els.histSearch.value.trim() && els.histActivity.value === 'all') {
        histHasSearched = false;
        renderHistoryAuditSection();
      }
    });
    els.histActivity.addEventListener('change', () => {
      if (histHasSearched) {
        if (!els.histSearch.value.trim() && els.histActivity.value === 'all') {
          histHasSearched = false;
        }
        renderHistoryAuditSection();
      }
    });

    // เพิ่มกิจกรรม / ให้ชั่วโมง
    els.btnOpenAddActivity.addEventListener('click', () => openActivityModal(null));
    els.btnCalendarAddActivity.addEventListener('click', () => openActivityModal(null));
    els.btnOpenAwardHours.addEventListener('click', () => {
      if (!(store.db.students || []).length) {
        U.showToast('ยังไม่มีนักศึกษาในระบบ', 'error');
        return;
      }
      openRecordModal(null);
    });

    els.recActivitySelect.addEventListener('change', () => {
      const actId = els.recActivitySelect.value;
      if (!actId) return;
      const act = (store.db.activities || []).find((a) => a.id === actId);
      if (act) {
        const settings = store.db.settings || {};
        els.recTitle.value = act.title;
        els.recCategory.value = act.category;
        els.recHours.value = act.hours;
        els.recDate.value = act.date || U.todayIso();
        els.recSemesterTerm.value = act.semesterTerm || settings.semesterTerm || '1';
        els.recAcademicYear.value = act.academicYear || settings.academicYear || '';
      }
    });

    // บันทึกกิจกรรม
    els.activityForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        const requestedStatus = els.actStatusInput.value;
        const savedAct = await store.saveActivity({
          id: els.actId.value || null,
          title: els.actTitle.value,
          category: els.actCategory.value,
          hours: els.actHours.value,
          date: els.actDate.value,
          time: els.actTime.value,
          location: els.actLocation.value,
          maxParticipants: els.actMax.value,
          status: requestedStatus,
          semesterTerm: els.actSemesterTerm.value,
          academicYear: els.actAcademicYear.value,
          description: els.actDesc.value
        });
        els.activityModal.classList.add('hidden');
        renderAll();
        if (requestedStatus === 'open' && savedAct && savedAct.status === 'closed' && savedAct.autoClosedFull) {
          U.showToast('บันทึกกิจกรรมแล้ว (ระบบปิดรับสมัครอัตโนมัติเนื่องจากผู้สมัครครบจำนวนแล้ว)', 'info');
        } else {
          U.showToast('บันทึกข้อมูลกิจกรรมเรียบร้อยแล้ว', 'success');
        }
      } catch (err) {
        U.showToast(err.message, 'error');
      }
    });

    function getSelectedParticipantIds() {
      return [...els.participantsTbody.querySelectorAll('.participant-check:checked')].map((cb) => cb.value);
    }

    els.participantsStatusFilter.addEventListener('change', () => {
      if (activeParticipantsActivityId) renderParticipantsModal(activeParticipantsActivityId);
    });

    els.participantsSelectAll.addEventListener('change', () => {
      const checked = els.participantsSelectAll.checked;
      els.participantsTbody.querySelectorAll('.participant-check').forEach((cb) => {
        cb.checked = checked;
      });
    });

    // ขั้นที่ 1: เลือกอนุมัติผู้สมัครกิจกรรม
    els.btnApproveSelectedParticipants.addEventListener('click', async () => {
      const ids = getSelectedParticipantIds();
      if (!ids.length) {
        U.showToast('กรุณาติ๊กเลือกนักศึกษาที่ต้องการอนุมัติสมัครก่อน', 'error');
        return;
      }
      try {
        const count = await store.batchUpdateRecordStatus(ids, 'registered', 'แอดมินอนุมัติสมัครแล้ว (รอเช็คชื่อหลังจบงาน)');
        renderAll();
        U.showToast(`อนุมัติสมัครกิจกรรมเรียบร้อยแล้ว ${count} คน`, 'success');
      } catch (err) {
        U.showToast(err.message, 'error');
      }
    });

    // ขั้นที่ 2: เลือกเช็คชื่อหลังจบกิจกรรม
    els.btnCompleteSelectedParticipants.addEventListener('click', async () => {
      const ids = getSelectedParticipantIds();
      if (!ids.length) {
        U.showToast('กรุณาติ๊กเลือกนักศึกษาที่เข้าร่วมจบงานแล้ว', 'error');
        return;
      }
      try {
        const count = await store.batchUpdateRecordStatus(ids, 'approved', 'เช็คชื่อหลังจบงานเรียบร้อยแล้ว');
        renderAll();
        U.showToast(`เช็คชื่อจบงานเรียบร้อยแล้ว ${count} คน`, 'success');
      } catch (err) {
        U.showToast(err.message, 'error');
      }
    });

    els.btnRejectSelectedParticipants.addEventListener('click', async () => {
      const ids = getSelectedParticipantIds();
      if (!ids.length) {
        U.showToast('กรุณาติ๊กเลือกนักศึกษาที่ต้องการปฏิเสธ/ไม่มาเข้าร่วม', 'error');
        return;
      }
      try {
        const count = await store.batchUpdateRecordStatus(ids, 'rejected', 'ไม่อนุมัติ / ไม่มาร่วมกิจกรรม');
        renderAll();
        U.showToast(`บันทึกสถานะไม่อนุมัติ/ไม่มาแล้ว ${count} คน`, 'info');
      } catch (err) {
        U.showToast(err.message, 'error');
      }
    });

    // อนุมัติสมัครทั้งหมดที่รออยู่ (ขั้นที่ 1)
    els.btnApproveAllParticipants.addEventListener('click', async () => {
      if (!activeParticipantsActivityId) return;
      try {
        const count = await store.approveAllForActivity(activeParticipantsActivityId);
        renderAll();
        U.showToast(`อนุมัติสมัครทั้งหมดเรียบร้อยแล้ว ${count} คน`, 'success');
      } catch (err) {
        U.showToast(err.message, 'error');
      }
    });

    // เช็คชื่อจบงานทั้งหมดที่อนุมัติสมัครแล้ว (ขั้นที่ 2)
    els.btnCompleteAllParticipants.addEventListener('click', async () => {
      if (!activeParticipantsActivityId) return;
      try {
        const count = await store.completeAllForActivity(activeParticipantsActivityId);
        renderAll();
        U.showToast(`เช็คชื่อจบงานเรียบร้อยแล้ว ${count} คน`, 'success');
      } catch (err) {
        U.showToast(err.message, 'error');
      }
    });

    // บันทึก/แก้ไขรายการชั่วโมง
    els.recordForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        await store.saveRecord({
          id: els.recId.value || null,
          studentId: els.recStudent.value,
          activityId: els.recActivitySelect.value || null,
          title: els.recTitle.value,
          category: els.recCategory.value,
          hours: els.recHours.value,
          date: els.recDate.value,
          status: els.recStatusInput.value,
          semesterTerm: els.recSemesterTerm.value,
          academicYear: els.recAcademicYear.value,
          note: els.recNote.value
        });
        els.recordModal.classList.add('hidden');
        renderAll();
        U.showToast('บันทึกรายการชั่วโมงกิจกรรมเรียบร้อยแล้ว', 'success');
      } catch (err) {
        U.showToast(err.message, 'error');
      }
    });

    // แก้ไขชั่วโมงของนักศึกษาแต่ละคนโดยตรง
    els.editStuHoursForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        await store.setStudentHours(els.editStuHoursId.value, els.editStuHoursVal.value);
        renderAll();
        U.showToast('บันทึกชั่วโมงของนักศึกษาเรียบร้อยแล้ว', 'success');
      } catch (err) {
        U.showToast(err.message, 'error');
      }
    });

    // ยืนยัน / แก้ไขเวลา Blacklist นักศึกษา
    els.banStuDays.addEventListener('input', () => updateBanExpirePreview(false));
    els.banStuHours.addEventListener('input', () => updateBanExpirePreview(false));
    els.banStuMinutes.addEventListener('input', () => updateBanExpirePreview(false));
    els.banStuUntil.addEventListener('change', () => updateBanExpirePreview(true));
    els.banStuUntil.addEventListener('input', () => updateBanExpirePreview(true));

    els.banStudentForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        let timingPayload;
        let successLabel = '';
        if (banUntilManualMode) {
          const rawUntil = String(els.banStuUntil.value || '').trim();
          if (rawUntil) {
            const untilIso = new Date(rawUntil).toISOString();
            timingPayload = { banUntil: untilIso };
            successLabel = `กำหนดเวลา Blacklist ถึง ${U.formatDateTimeThai(untilIso)} เรียบร้อยแล้ว`;
          } else {
            timingPayload = { days: 0, hours: 0, minutes: 0 };
            successLabel = 'บันทึก Blacklist แบบถาวรเรียบร้อยแล้ว';
          }
        } else {
          const d = parseInt(els.banStuDays.value || '0', 10) || 0;
          const h = parseInt(els.banStuHours.value || '0', 10) || 0;
          const m = parseInt(els.banStuMinutes.value || '0', 10) || 0;
          const totalMins = d * 1440 + h * 60 + m;
          timingPayload = { days: d, hours: h, minutes: m };
          successLabel = totalMins > 0
            ? `กำหนดเวลา Blacklist ${U.formatDurationMinutesThai(totalMins)} เรียบร้อยแล้ว`
            : 'บันทึก Blacklist แบบถาวรเรียบร้อยแล้ว';
        }
        await store.setStudentBanStatus(els.banStuId.value, true, els.banStuReason.value, timingPayload);
        els.banStudentModal.classList.add('hidden');
        renderAll();
        U.showToast(successLabel, 'info');
      } catch (err) {
        U.showToast(err.message, 'error');
      }
    });

    // Event Delegation สำหรับปุ่มในตารางทั้งหมด
    document.addEventListener('click', async (e) => {
      const btnPresetDuration = e.target.closest('[data-ban-duration-preset]');
      if (btnPresetDuration) {
        const parts = String(btnPresetDuration.dataset.banDurationPreset || '0,0,0').split(',');
        els.banStuDays.value = parts[0] || '0';
        els.banStuHours.value = parts[1] || '0';
        els.banStuMinutes.value = parts[2] || '0';
        updateBanExpirePreview(false);
        return;
      }
      const btnEditAct = e.target.closest('[data-edit-activity]');
      if (btnEditAct) {
        openActivityModal(btnEditAct.dataset.editActivity);
        return;
      }

      const btnDelAct = e.target.closest('[data-delete-activity]');
      if (btnDelAct) {
        if (!confirm('ยืนยันการลบกิจกรรมนี้หรือไม่? (ประวัติชั่วโมงที่อนุมัติแล้วจะยังคงอยู่)')) return;
        try {
          await store.deleteActivity(btnDelAct.dataset.deleteActivity);
          renderAll();
          U.showToast('ลบกิจกรรมเรียบร้อยแล้ว', 'info');
        } catch (err) {
          U.showToast(err.message, 'error');
        }
        return;
      }

      const btnParticipants = e.target.closest('[data-view-participants]');
      if (btnParticipants) {
        renderParticipantsModal(btnParticipants.dataset.viewParticipants);
        return;
      }

      const btnStageApprove = e.target.closest('[data-stage-approve]');
      if (btnStageApprove) {
        const rec = (store.db.records || []).find((r) => r.id === btnStageApprove.dataset.stageApprove);
        if (!rec) return;
        const stu = getStudentById(rec.studentId);
        if (stu && stu.isBanned) {
          U.showToast('นักศึกษารายนี้ถูกแบนอยู่ ไม่สามารถอนุมัติสมัครได้ กรุณาปลดแบนก่อน', 'error');
          return;
        }
        try {
          await store.saveRecord({
            ...rec,
            status: 'registered',
            note: 'แอดมินอนุมัติสมัครแล้ว (รอเช็คชื่อหลังจบงาน)'
          });
          renderAll();
          U.showToast('อนุมัติสมัครเข้าร่วมกิจกรรมเรียบร้อยแล้ว (รอเช็คชื่อจบงาน)', 'success');
        } catch (err) {
          U.showToast(err.message, 'error');
        }
        return;
      }

      const btnStageComplete = e.target.closest('[data-stage-complete]');
      if (btnStageComplete) {
        const rec = (store.db.records || []).find((r) => r.id === btnStageComplete.dataset.stageComplete);
        if (!rec) return;
        try {
          await store.saveRecord({
            ...rec,
            status: 'approved',
            note: 'เช็คชื่อหลังจบงานเรียบร้อยแล้ว'
          });
          renderAll();
          U.showToast('เช็คชื่อหลังจบงานเรียบร้อยแล้ว', 'success');
        } catch (err) {
          U.showToast(err.message, 'error');
        }
        return;
      }

      const btnReject = e.target.closest('[data-quick-reject]');
      if (btnReject) {
        const rec = (store.db.records || []).find((r) => r.id === btnReject.dataset.quickReject);
        if (!rec) return;
        const rejectNote = rec.status === 'registered' ? 'ไม่มาร่วมงาน / ไม่ผ่านการเช็คชื่อจบงาน' : 'ไม่อนุมัติคำขอสมัครเข้าร่วมกิจกรรม';
        try {
          await store.saveRecord({
            ...rec,
            status: 'rejected',
            note: rejectNote
          });
          renderAll();
          U.showToast('บันทึกสถานะเรียบร้อยแล้ว', 'info');
        } catch (err) {
          U.showToast(err.message, 'error');
        }
        return;
      }

      const btnEditRec = e.target.closest('[data-edit-record]');
      if (btnEditRec) {
        openRecordModal(btnEditRec.dataset.editRecord);
        return;
      }

      const btnDelRec = e.target.closest('[data-delete-record]');
      if (btnDelRec) {
        if (!confirm('ต้องการลบรายการชั่วโมงนี้ใช่หรือไม่?')) return;
        try {
          await store.deleteRecord(btnDelRec.dataset.deleteRecord);
          renderAll();
          U.showToast('ลบรายการชั่วโมงเรียบร้อยแล้ว', 'info');
        } catch (err) {
          U.showToast(err.message, 'error');
        }
        return;
      }

      const btnStuHours = e.target.closest('[data-manage-stu-hours]');
      if (btnStuHours) {
        renderStudentHoursModal(btnStuHours.dataset.manageStuHours);
        return;
      }

      const btnBanStu = e.target.closest('[data-ban-student]');
      if (btnBanStu) {
        openBanStudentModal(btnBanStu.dataset.banStudent);
        return;
      }

      const btnUnbanStu = e.target.closest('[data-unban-student]');
      if (btnUnbanStu) {
        const stu = getStudentById(btnUnbanStu.dataset.unbanStudent);
        if (!stu) return;
        if (!confirm(`ยืนยันการปลดแบนนักศึกษา "${stu.fullName}" ใช่หรือไม่?`)) return;
        try {
          await store.setStudentBanStatus(stu.id, false, '');
          renderAll();
          U.showToast(`ปลดแบน "${stu.fullName}" เรียบร้อยแล้ว`, 'success');
        } catch (err) {
          U.showToast(err.message, 'error');
        }
        return;
      }
    });

    // ตั้งค่า & ส่งออก/นำเข้าข้อมูล
    els.setSemesterTerm.addEventListener('change', updateSettingsTermPreview);
    els.setAcademicYear.addEventListener('input', updateSettingsTermPreview);

    els.settingsForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const newPw = els.setNewAdminPw.value;
      if (newPw && newPw.length < 4) {
        U.showToast('รหัสผ่านแอดมินใหม่ต้องมีอย่างน้อย 4 ตัวอักษร', 'error');
        return;
      }
      if (newPw && !confirm('มีการกรอกรหัสผ่านแอดมินใหม่ในช่องเปลี่ยนรหัสผ่าน ต้องการเปลี่ยนรหัสผ่านแอดมินใช่หรือไม่?')) {
        els.setNewAdminPw.value = '';
        return;
      }
      try {
        await store.updateSettings({
          allowedDomains: els.setAllowedDomains.value,
          semesterTerm: els.setSemesterTerm.value,
          academicYear: els.setAcademicYear.value,
          newAdminPassword: newPw || null
        });
        els.setNewAdminPw.value = '';
        renderAll();
        U.showToast('บันทึกการตั้งค่าระบบและภาคเรียนเรียบร้อยแล้ว', 'success');
      } catch (err) {
        U.showToast(err.message, 'error');
      }
    });

    els.btnExportCsv.addEventListener('click', exportStudentsCsv);
    els.btnExportHistoryCsv.addEventListener('click', exportHistoryCsv);

    els.btnExportJson.addEventListener('click', () => {
      const jsonStr = JSON.stringify(store.db, null, 2);
      const blob = new Blob([jsonStr], { type: 'application/json;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `pkru-activity-backup-${U.todayIso()}.json`;
      a.click();
      URL.revokeObjectURL(url);
      U.showToast('ดาวน์โหลดไฟล์สำรองข้อมูลเรียบร้อยแล้ว', 'success');
    });

    els.btnImportJson.addEventListener('click', () => els.importJsonInput.click());
    els.importJsonInput.addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = async () => {
        try {
          const parsed = JSON.parse(reader.result);
          await store.importDatabase(parsed);
          renderAll();
          U.showToast('นำเข้าข้อมูลสำเร็จแล้ว', 'success');
        } catch (err) {
          U.showToast('ไม่สามารถนำเข้าไฟล์ได้: ' + err.message, 'error');
        }
      };
      reader.readAsText(file);
    });

    // ตั้งค่าและทดสอบการเชื่อมต่อฐานข้อมูล Supabase
    els.supabaseConfigForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        await store.connectSupabaseOverride(els.supaUrlInput.value, els.supaAnonKeyInput.value);
        renderAll();
        U.showToast('เชื่อมต่อฐานข้อมูล Supabase สำเร็จแล้ว', 'success');
      } catch (err) {
        renderSettingsSection();
        U.showToast(err.message, 'error');
      }
    });

    els.btnSyncLocalSupa.addEventListener('click', async () => {
      if (!confirm('ต้องการนำข้อมูลที่มีอยู่ในเบราว์เซอร์ (localStorage) เขียนขึ้นไปเก็บใน Supabase หรือไม่? (ข้อมูลปัจจุบันใน Supabase จะถูกแทนที่)')) return;
      try {
        const res = await store.pushLocalBackupToSupabase();
        renderAll();
        U.showToast(`ซิงก์ขึ้น Supabase เรียบร้อย (นักศึกษา ${res.students} คน, กิจกรรม ${res.activities} งาน, ประวัติ ${res.records} รายการ)`, 'success');
      } catch (err) {
        U.showToast(err.message, 'error');
      }
    });

    els.btnClearSupaOverride.addEventListener('click', async () => {
      await store.clearSupabaseOverride();
      els.supaUrlInput.value = '';
      els.supaAnonKeyInput.value = '';
      renderAll();
      U.showToast('ยกเลิกการเชื่อมต่อ Supabase เฉพาะหน้าเว็บแล้ว', 'info');
    });

    // ล้างชั่วโมง/เทอม: ใส่รหัสผ่าน -> เปิด Modal ถามซ้ำก่อนยืนยัน
    function showResetSemesterError(msg) {
      if (!msg) {
        els.resetSemesterError.classList.add('hidden');
        els.resetSemesterError.textContent = '';
        return;
      }
      els.resetSemesterError.textContent = msg;
      els.resetSemesterError.classList.remove('hidden');
    }

    els.resetSemesterForm.addEventListener('submit', (e) => {
      e.preventDefault();
      showResetSemesterError('');
      const pw = els.resetTermPassword.value;
      if (!pw) {
        showResetSemesterError('กรุณากรอกรหัสผ่านผู้ดูแลระบบเพื่อยืนยันการรีเซ็ตชั่วโมง');
        els.resetTermPassword.focus();
        return;
      }

      const students = store.db.students || [];
      const records = store.db.records || [];
      const totalCurrentHours = U.roundHours(students.reduce((sum, s) => sum + (Number(s.hours) || 0), 0));
      const activeApprovedCount = records.filter((r) => r.status === 'approved' && !r.termArchived).length;
      const cleanAcadYear = els.resetAcademicYear.value.trim();
      if (cleanAcadYear && !/^\d{4}$/.test(cleanAcadYear)) {
        showResetSemesterError('กรุณาระบุปีการศึกษาเป็นตัวเลข พ.ศ. 4 หลัก (เช่น 2570)');
        els.resetAcademicYear.focus();
        return;
      }
      const newTermLabel = U.formatSemesterLabel(els.resetTermSelect.value, cleanAcadYear, '');

      els.resetSemesterConfirmSummary.innerHTML = `
        <ul style="margin: 0 0 10px; padding-left: 20px;">
          <li>นักศึกษาที่จะถูกรีเซ็ตชั่วโมงเป็น <strong>0 ชั่วโมง</strong>: <strong>${students.length} คน</strong></li>
          <li>ชั่วโมงสะสมรวมในภาคเรียนนี้ที่จะถูกล้าง: <strong>${U.formatHours(totalCurrentHours)} ชั่วโมง</strong></li>
          <li>รายการเช็คชื่อจบงานภาคเรียนนี้ที่จะย้ายเป็นประวัติภาคเรียนก่อน: <strong>${activeApprovedCount} รายการ</strong></li>
          ${newTermLabel ? `<li>เทอม/ปีการศึกษาใหม่ที่จะบันทึก: <strong>${U.escapeHtml(newTermLabel)}</strong></li>` : ''}
        </ul>
        <div style="font-size: 0.85rem; color: var(--text-muted);">แนะนำให้ดาวน์โหลดไฟล์สำรองข้อมูล (.json) เก็บไว้ก่อน — ต้องการยืนยันรีเซ็ตชั่วโมงใช่หรือไม่?</div>
      `;
      els.resetSemesterConfirmModal.classList.remove('hidden');
    });

    els.confirmResetSemesterBtn.addEventListener('click', async () => {
      const pw = els.resetTermPassword.value;
      const semesterTerm = els.resetTermSelect.value;
      const academicYear = els.resetAcademicYear.value.trim();
      els.confirmResetSemesterBtn.disabled = true;
      try {
        const res = await store.resetSemesterHours(pw, { semesterTerm, academicYear });
        els.resetSemesterConfirmModal.classList.add('hidden');
        els.resetSemesterForm.reset();
        showResetSemesterError('');
        renderAll();
        const cnt = res && typeof res.resetStudentsCount === 'number' ? res.resetStudentsCount : (store.db.students || []).length;
        U.showToast(`รีเซ็ตชั่วโมงสะสมของนักศึกษา ${cnt} คน เป็น 0 ชั่วโมงสำหรับภาคเรียนใหม่เรียบร้อยแล้ว`, 'success');
      } catch (err) {
        els.resetSemesterConfirmModal.classList.add('hidden');
        els.resetTermPassword.value = '';
        showResetSemesterError(err.message);
        U.showToast(err.message, 'error');
        els.resetTermPassword.focus();
      } finally {
        els.confirmResetSemesterBtn.disabled = false;
      }
    });
  }

  async function init() {
    populateDropdowns();
    adminCalendar = new window.ActivityCalendar(els.calendarRoot, {
      mode: 'admin',
      getActivities: () => (store.db && store.db.activities) || [],
      getRecords: () => (store.db && store.db.records) || [],
      onEditActivity: (activityId) => openActivityModal(activityId),
      onViewParticipants: (activityId) => renderParticipantsModal(activityId),
      onAddActivityOnDate: (dateStr) => openActivityModal(null, dateStr)
    });
    bindEvents();
    renderLoginConnectionStatus(true);
    await store.init();
    renderLoginConnectionStatus(false);

    try {
      const saved = sessionStorage.getItem(CFG.ADMIN_SESSION_KEY);
      if (saved) {
        currentAdmin = JSON.parse(saved);
      }
    } catch (_err) {
      currentAdmin = null;
    }
    renderAll();

    store.subscribe((evt) => {
      if (!currentAdmin) {
        renderLoginConnectionStatus(false);
        return;
      }
      if (evt && evt.statusOnly) {
        updateSidebarStorageLabel();
        return;
      }
      renderAll({ fromRealtime: true });
    });
  }

  init();
})();
