/**
 * สคริปต์ควบคุมระบบแอดมิน (แยกออกจากหน้านักศึกษา)
 * ประกอบด้วย 1. กิจกรรม, 2. ชั่วโมงที่ได้รับ, 3. ระบบแก้ไขชั่วโมงของแต่ละคน
 */
(function () {
  'use strict';

  const CFG = window.APP_CONFIG;
  const U = window.ActivityUtils;
  const store = window.activityStore;
  const SAFE_AVATAR = "data:image/svg+xml;charset=utf-8,%3Csvg%20xmlns='http://www.w3.org/2000/svg'%20viewBox='0%200%2040%2040'%3E%3Crect%20width='40'%20height='40'%20fill='%23dbeafe'/%3E%3Ccircle%20cx='20'%20cy='15'%20r='7'%20fill='%2360a5fa'/%3E%3Cpath%20d='M8%2036c0-6.6%205.4-11%2012-11s12%204.4%2012%2011'%20fill='%2360a5fa'/%3E%3C/svg%3E";

  let currentAdmin = null;
  let activeSection = 'overview';
  let activeStuPanel = 'edit';
  let activeParticipantsActivityId = null;
  let activeExportActivityId = null;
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
    sidebarRequestsBadge: document.getElementById('sidebar-requests-badge'),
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
    participantsSearch: document.getElementById('participants-search'),
    participantsStatusFilter: document.getElementById('participants-status-filter'),
    participantsSelectAll: document.getElementById('participants-select-all'),
    participantsTbody: document.getElementById('participants-tbody'),
    btnApproveSelectedParticipants: document.getElementById('btn-approve-selected-participants'),
    btnCompleteSelectedParticipants: document.getElementById('btn-complete-selected-participants'),
    btnRejectSelectedParticipants: document.getElementById('btn-reject-selected-participants'),
    btnApproveAllParticipants: document.getElementById('btn-approve-all-participants'),
    btnCompleteAllParticipants: document.getElementById('btn-complete-all-participants'),
    btnExportParticipantsFile: document.getElementById('btn-export-participants-file'),

    exportParticipantsModal: document.getElementById('export-participants-modal'),
    exportActSummary: document.getElementById('export-act-summary'),
    exportStatusScope: document.getElementById('export-status-scope'),
    exportMatchCount: document.getElementById('export-match-count'),
    exportFileFormat: document.getElementById('export-file-format'),
    exportPdfOptionsWrap: document.getElementById('export-pdf-options-wrap'),
    exportIncludeSignature: document.getElementById('export-include-signature'),
    btnConfirmExportParticipants: document.getElementById('btn-confirm-export-participants'),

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
    stuPanelRequests: document.getElementById('stu-panel-requests'),
    stuSearch: document.getElementById('adm-stu-search'),
    stuFacultyFilter: document.getElementById('adm-stu-faculty'),
    stuActiveCount: document.getElementById('stu-active-count'),
    studentsTbody: document.getElementById('adm-students-tbody'),
    blacklistSearch: document.getElementById('adm-blacklist-search'),
    stuBlacklistCount: document.getElementById('stu-blacklist-count'),
    blacklistTbody: document.getElementById('adm-blacklist-tbody'),
    stuRequestsCount: document.getElementById('stu-requests-count'),
    admReqStatusFilter: document.getElementById('adm-req-status-filter'),
    admRequestsTbody: document.getElementById('adm-requests-tbody'),
    reviewProfileReqModal: document.getElementById('review-profile-req-modal'),
    reviewReqForm: document.getElementById('review-profile-req-form'),
    reviewReqTitle: document.getElementById('review-req-title'),
    reviewReqId: document.getElementById('review-req-id'),
    reviewReqDecision: document.getElementById('review-req-decision'),
    reviewReqSummary: document.getElementById('review-req-summary'),
    reviewReqAdminNote: document.getElementById('review-req-admin-note'),
    btnConfirmReviewReq: document.getElementById('btn-confirm-review-req'),
    btnExportStudentsXlsx: document.getElementById('btn-export-students-xlsx'),
    btnExportStudentsPdf: document.getElementById('btn-export-students-pdf'),
    btnExportCsv: document.getElementById('btn-export-csv'),

    // 4. ตรวจสอบประวัติเข้ากิจกรรม
    historyStatsGrid: document.getElementById('history-stats-grid'),
    histSearchForm: document.getElementById('adm-hist-search-form'),
    histSearch: document.getElementById('adm-hist-search'),
    histActivity: document.getElementById('adm-hist-activity'),
    btnHistSearch: document.getElementById('btn-hist-search'),
    btnExportHistoryXlsx: document.getElementById('btn-export-history-xlsx'),
    btnExportHistoryPdf: document.getElementById('btn-export-history-pdf'),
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
      els.loginStatus.textContent = `⚠ ไม่สามารถเชื่อม Supabase (${supa.error}) — กำลังใช้ข้อมูลสำรองเฉพาะเครื่องนี้ (ข้อมูลไม่ตรงกับเครื่องอื่น)`;
      els.loginStatus.style.color = 'var(--danger-text)';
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
    const supa = store.getSupabaseStatus();
    if (store.useSupabase) {
      els.sidebarStorageMode.textContent = store.realtimeStatus === 'subscribed'
        ? 'โหมดฐานข้อมูล: Supabase (Real-time)'
        : 'โหมดฐานข้อมูล: Supabase (อัปเดตอัตโนมัติ)';
      els.sidebarStorageMode.style.color = '';
    } else if (store.useServer) {
      els.sidebarStorageMode.textContent = 'โหมดฐานข้อมูล: เซิร์ฟเวอร์ (อัปเดตอัตโนมัติ)';
      els.sidebarStorageMode.style.color = '';
    } else if (supa.configured) {
      els.sidebarStorageMode.textContent = '⚠ ไม่ได้เชื่อม Cloud (ข้อมูลเฉพาะเครื่อง)';
      els.sidebarStorageMode.style.color = '#fecaca';
    } else {
      els.sidebarStorageMode.textContent = 'โหมดฐานข้อมูล: เบราว์เซอร์ (Real-time ข้ามแท็บ)';
      els.sidebarStorageMode.style.color = '';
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

    const pendingProfileReqCount = (store.db.profileRequests || []).filter((pq) => pq.status === 'pending').length;
    if (els.sidebarRequestsBadge) {
      if (pendingProfileReqCount > 0) {
        els.sidebarRequestsBadge.textContent = String(pendingProfileReqCount);
        els.sidebarRequestsBadge.classList.remove('hidden');
      } else {
        els.sidebarRequestsBadge.classList.add('hidden');
      }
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
                      <img src="${stu.avatar || SAFE_AVATAR}" alt="">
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
                <button type="button" class="btn btn-primary btn-sm" data-export-participants="${U.escapeHtml(a.id)}">บันทึกรายชื่อ (Excel / PDF)</button>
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
                      <img src="${stu.avatar || SAFE_AVATAR}" alt="">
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

  function getFilteredEditStudents() {
    const allStudents = (store.db && store.db.students) || [];
    const activeAll = allStudents.filter((s) => !s.isBanned);
    const keyword = els.stuSearch ? els.stuSearch.value.trim().toLowerCase() : '';
    const faculty = els.stuFacultyFilter ? els.stuFacultyFilter.value : 'all';
    return activeAll.filter((s) => {
      if (faculty !== 'all' && s.faculty !== faculty) return false;
      if (keyword) {
        const hay = `${s.fullName} ${s.studentId} ${s.email} ${s.phone || ''} ${s.faculty} ${s.major}`.toLowerCase();
        if (!hay.includes(keyword)) return false;
      }
      return true;
    });
  }

  function getFilteredBlacklistStudents() {
    const allStudents = (store.db && store.db.students) || [];
    const bannedAll = allStudents.filter((s) => s.isBanned);
    const blackKeyword = els.blacklistSearch ? els.blacklistSearch.value.trim().toLowerCase() : '';
    return bannedAll.filter((s) => {
      if (blackKeyword) {
        const hay = `${s.fullName} ${s.studentId} ${s.email} ${s.phone || ''} ${s.faculty} ${s.major} ${s.banReason || ''}`.toLowerCase();
        if (!hay.includes(blackKeyword)) return false;
      }
      return true;
    });
  }

  function getFilteredProfileRequests() {
    const allReqs = ((store.db && store.db.profileRequests) || []).slice().sort((a, b) => {
      if (a.status === 'pending' && b.status !== 'pending') return -1;
      if (a.status !== 'pending' && b.status === 'pending') return 1;
      return String(b.createdAt || '').localeCompare(String(a.createdAt || ''));
    });
    const statusFilter = (els.admReqStatusFilter && els.admReqStatusFilter.value) || 'all';
    return allReqs.filter((pq) => statusFilter === 'all' || pq.status === statusFilter);
  }

  function updateStudentExportButtonLabels() {
    if (!store.db) return;
    let panelLabel = 'หน้าแก้ไข';
    let cnt = 0;
    if (activeStuPanel === 'blacklist') {
      panelLabel = 'Blacklist';
      cnt = getFilteredBlacklistStudents().length;
    } else if (activeStuPanel === 'requests') {
      panelLabel = 'คำขอแก้ข้อมูล';
      cnt = getFilteredProfileRequests().length;
    } else {
      cnt = getFilteredEditStudents().length;
    }
    const suffix = `• ${panelLabel} (${cnt})`;
    if (els.btnExportStudentsXlsx) els.btnExportStudentsXlsx.textContent = `บันทึก Excel (.xlsx) ${suffix}`;
    if (els.btnExportStudentsPdf) els.btnExportStudentsPdf.textContent = `บันทึก PDF ${suffix}`;
    if (els.btnExportCsv) els.btnExportCsv.textContent = `ส่งออกรายงาน CSV ${suffix}`;
  }

  function renderStudentsTable() {
    const allStudents = store.db.students || [];
    const activeAll = allStudents.filter((s) => !s.isBanned);
    const bannedAll = allStudents.filter((s) => s.isBanned);

    els.stuActiveCount.textContent = String(activeAll.length);
    els.stuBlacklistCount.textContent = String(bannedAll.length);

    // ช่องที่ 1: แก้ไขชั่วโมงนักศึกษา (บัญชีปกติ)
    const activeFiltered = getFilteredEditStudents();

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
                  <img src="${s.avatar || SAFE_AVATAR}" alt="${U.escapeHtml(s.fullName)}">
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
    const bannedFiltered = getFilteredBlacklistStudents();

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
                  <img src="${s.avatar || SAFE_AVATAR}" alt="${U.escapeHtml(s.fullName)}">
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

    renderProfileRequestsTable();
    updateStudentExportButtonLabels();
  }

  function renderProfileRequestsTable() {
    if (!els.admRequestsTbody) return;
    const allReqs = (store.db && store.db.profileRequests) || [];
    const pendingCnt = allReqs.filter((pq) => pq.status === 'pending').length;
    if (els.stuRequestsCount) {
      els.stuRequestsCount.textContent = String(pendingCnt);
    }

    const filtered = getFilteredProfileRequests();
    updateStudentExportButtonLabels();

    if (!filtered.length) {
      els.admRequestsTbody.innerHTML = `
        <tr><td colspan="5" style="text-align: center; padding: 30px; color: var(--text-muted);">
          ยังไม่มีคำขอแก้ไขข้อมูลนักศึกษา
        </td></tr>
      `;
      return;
    }

    els.admRequestsTbody.innerHTML = filtered
      .map((pq) => {
        const stu = getStudentById(pq.studentId);
        const curEmail = pq.currentEmail || (stu ? stu.email : '-');
        const curStuId = pq.currentStudentId || (stu ? stu.studentId : '-');
        const emailChanged = pq.requestedEmail && pq.requestedEmail.toLowerCase() !== String(curEmail).toLowerCase();
        const idChanged = pq.requestedStudentId && pq.requestedStudentId !== curStuId;

        let statusBadge = '<span class="badge badge-warning">รออนุมัติ</span>';
        if (pq.status === 'approved') statusBadge = '<span class="badge badge-success">✓ อนุมัติแล้ว</span>';
        if (pq.status === 'rejected') statusBadge = '<span class="badge badge-danger">ไม่อนุมัติ</span>';

        const actionHtml = pq.status === 'pending'
          ? `<div class="row-actions">
              <button type="button" class="btn btn-success btn-sm" data-review-profile-req="${U.escapeHtml(pq.id)}" data-decision="approved">อนุมัติ</button>
              <button type="button" class="btn btn-danger-soft btn-sm" data-review-profile-req="${U.escapeHtml(pq.id)}" data-decision="rejected">ไม่อนุมัติ</button>
            </div>`
          : `<span class="cell-sub">${pq.reviewedAt ? U.formatDateTimeThai(pq.reviewedAt) : '-'}</span>`;

        return `
          <tr>
            <td>
              <div class="student-cell">
                <img src="${(stu && stu.avatar) || SAFE_AVATAR}" alt="">
                <div>
                  <div class="cell-title">${U.escapeHtml(stu ? stu.fullName : 'ไม่พบนักศึกษา')}</div>
                  <div class="cell-sub">รหัสเดิม: ${U.escapeHtml(curStuId)} • อีเมลเดิม: ${U.escapeHtml(curEmail)}</div>
                </div>
              </div>
            </td>
            <td>
              ${emailChanged ? `<div>อีเมลใหม่: <strong style="color: var(--blue-700);">${U.escapeHtml(pq.requestedEmail)}</strong></div>` : '<div class="cell-sub">อีเมล: (ไม่เปลี่ยน)</div>'}
              ${idChanged ? `<div>รหัสใหม่: <strong style="color: var(--blue-700);">${U.escapeHtml(pq.requestedStudentId)}</strong></div>` : '<div class="cell-sub">รหัส: (ไม่เปลี่ยน)</div>'}
            </td>
            <td>
              <div style="font-size: 0.9rem; white-space: pre-wrap;">${U.escapeHtml(pq.reason || '-')}</div>
              <div class="cell-sub" style="margin-top: 4px;">ส่งเมื่อ: ${U.formatDateTimeThai(pq.createdAt)}</div>
            </td>
            <td>
              ${statusBadge}
              ${pq.adminNote ? `<div class="cell-sub" style="margin-top: 4px;">หมายเหตุ: ${U.escapeHtml(pq.adminNote)}</div>` : ''}
            </td>
            <td>${actionHtml}</td>
          </tr>
        `;
      })
      .join('');
  }

  function openReviewProfileReqModal(requestId, decision) {
    const pq = (store.db.profileRequests || []).find((x) => x.id === requestId);
    if (!pq || !els.reviewProfileReqModal) return;
    const stu = getStudentById(pq.studentId);
    const isApprove = decision === 'approved';
    els.reviewReqId.value = pq.id;
    els.reviewReqDecision.value = decision;
    els.reviewReqTitle.textContent = isApprove ? 'ยืนยันอนุมัติแก้ไขข้อมูลนักศึกษา' : 'ไม่อนุมัติคำขอแก้ไขข้อมูลนักศึกษา';
    els.btnConfirmReviewReq.textContent = isApprove ? 'อนุมัติและอัปเดตข้อมูลทันที' : 'ยืนยันไม่อนุมัติคำขอ';
    els.btnConfirmReviewReq.className = isApprove ? 'btn btn-success' : 'btn btn-danger';
    els.reviewReqSummary.innerHTML = `
      <div><strong>นักศึกษา:</strong> ${U.escapeHtml(stu ? stu.fullName : '-')}</div>
      <div><strong>อีเมล:</strong> ${U.escapeHtml(pq.currentEmail)} &rarr; <strong>${U.escapeHtml(pq.requestedEmail)}</strong></div>
      <div><strong>รหัสนักศึกษา:</strong> ${U.escapeHtml(pq.currentStudentId)} &rarr; <strong>${U.escapeHtml(pq.requestedStudentId)}</strong></div>
      <div style="margin-top: 6px;"><strong>เหตุผลจากนักศึกษา:</strong> ${U.escapeHtml(pq.reason)}</div>
    `;
    els.reviewReqAdminNote.value = '';
    els.reviewProfileReqModal.classList.remove('hidden');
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
                      <img src="${stu.avatar || SAFE_AVATAR}" alt="">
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
    const shouldResetSearch = !preserveChecked && (
      els.participantsModal.classList.contains('hidden') ||
      activityId !== activeParticipantsActivityId
    );
    if (shouldResetSearch && els.participantsSearch) {
      els.participantsSearch.value = '';
    }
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
    const searchQuery = String((els.participantsSearch && els.participantsSearch.value) || '').trim().toLowerCase();
    const list = allList.filter((r) => {
      if (filterVal !== 'all' && r.status !== filterVal) return false;
      if (!searchQuery) return true;
      const stu = getStudentById(r.studentId);
      const haystack = [
        r.applicantName,
        r.applicantStudentId,
        r.applicantPhone,
        r.applicantEmail,
        r.applicantFaculty,
        r.applicantMajor,
        r.applicantNote,
        stu ? stu.fullName : '',
        stu ? stu.studentId : '',
        stu ? stu.phone : '',
        stu ? stu.email : '',
        stu ? stu.faculty : '',
        stu ? stu.major : ''
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(searchQuery);
    });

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
          ${searchQuery ? 'ไม่พบรายชื่อผู้สมัครที่ตรงกับคำค้นหาหรือสถานะที่เลือก' : 'ไม่มีรายชื่อนักศึกษาในสถานะที่เลือก'}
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
                        <img src="${stu.avatar || SAFE_AVATAR}" alt="">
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
        <img src="${stu.avatar || SAFE_AVATAR}" alt="" style="width: 56px; height: 56px;">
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
        <img src="${stu.avatar || SAFE_AVATAR}" alt="">
        <div>
          <div class="cell-title">${U.escapeHtml(stu.fullName)}</div>
          <div class="cell-sub">รหัส ${U.escapeHtml(stu.studentId)} • ${U.escapeHtml(stu.email)}</div>
        </div>
      </div>
    `;
    els.banStudentModal.classList.remove('hidden');
  }

  function triggerBlobDownload(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function downloadCsv(lines, filename, successMsg) {
    const csvContent =
      '\uFEFF' +
      lines
        .map((row) =>
          row.map((col) => `"${String(col === undefined || col === null ? '' : col).replace(/"/g, '""')}"`).join(',')
        )
        .join('\r\n');

    triggerBlobDownload(new Blob([csvContent], { type: 'text/csv;charset=utf-8;' }), filename);
    U.showToast(successMsg, 'success');
  }

  // สร้างไฟล์ Excel (.xlsx) มาตรฐาน Office Open XML ภายในเครื่อง (รองรับภาษาไทย UTF-8 สมบูรณ์)
  function buildXlsxBlob(sheetName, headers, rows) {
    const encoder = new TextEncoder();
    const cleanXmlText = (val) =>
      String(val === undefined || val === null ? '' : val).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');
    const escXml = (str) =>
      cleanXmlText(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&apos;');
    const colRef = (idx) => {
      let n = idx;
      let s = '';
      while (n >= 0) {
        s = String.fromCharCode((n % 26) + 65) + s;
        n = Math.floor(n / 26) - 1;
      }
      return s;
    };

    const safeSheetName = cleanXmlText(sheetName || 'Sheet1')
      .replace(/[\\/?*\[\]:]/g, ' ')
      .trim()
      .slice(0, 31) || 'Sheet1';

    const colWidths = headers.map((h, ci) => {
      let maxLen = String(h || '').length;
      rows.forEach((r) => {
        const cell = r[ci];
        const txt = cell && typeof cell === 'object' ? String(cell.value === undefined ? '' : cell.value) : String(cell === undefined || cell === null ? '' : cell);
        maxLen = Math.max(maxLen, txt.length);
      });
      return Math.min(48, Math.max(11, Math.round(maxLen * 1.15) + 4));
    });

    const colsXml = colWidths
      .map((w, idx) => `<col min="${idx + 1}" max="${idx + 1}" width="${w}" customWidth="1"/>`)
      .join('');

    const buildCellXml = (val, rNum, cIdx, styleId) => {
      const ref = `${colRef(cIdx)}${rNum}`;
      const isNumObj = val && typeof val === 'object' && val.type === 'number';
      if (isNumObj && Number.isFinite(Number(val.value))) {
        return `<c r="${ref}" t="n" s="${styleId}"><v>${Number(val.value)}</v></c>`;
      }
      if (typeof val === 'number' && Number.isFinite(val)) {
        return `<c r="${ref}" t="n" s="${styleId}"><v>${val}</v></c>`;
      }
      const rawStr = val && typeof val === 'object' ? val.value : val;
      return `<c r="${ref}" t="inlineStr" s="${styleId}"><is><t xml:space="preserve">${escXml(rawStr)}</t></is></c>`;
    };

    const headerXml = `<row r="1" ht="24" customHeight="1">${headers.map((h, ci) => buildCellXml(String(h || ''), 1, ci, 1)).join('')}</row>`;
    const dataXml = rows
      .map((r, ri) => `<row r="${ri + 2}">${headers.map((_, ci) => buildCellXml(r[ci], ri + 2, ci, 2)).join('')}</row>`)
      .join('');

    const sheetXml =
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
      `<cols>${colsXml}</cols>` +
      `<sheetData>${headerXml}${dataXml}</sheetData>` +
      '</worksheet>';

    const stylesXml =
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
      '<fonts count="2">' +
      '<font><sz val="11"/><name val="Tahoma"/></font>' +
      '<font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Tahoma"/></font>' +
      '</fonts>' +
      '<fills count="3">' +
      '<fill><patternFill patternType="none"/></fill>' +
      '<fill><patternFill patternType="gray125"/></fill>' +
      '<fill><patternFill patternType="solid"><fgColor rgb="FF1E40AF"/></patternFill></fill>' +
      '</fills>' +
      '<borders count="2">' +
      '<border><left/><right/><top/><bottom/><diagonal/></border>' +
      '<border><left style="thin"><color rgb="FFCBD5E1"/></left><right style="thin"><color rgb="FFCBD5E1"/></right><top style="thin"><color rgb="FFCBD5E1"/></top><bottom style="thin"><color rgb="FFCBD5E1"/></bottom><diagonal/></border>' +
      '</borders>' +
      '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
      '<cellXfs count="3">' +
      '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>' +
      '<xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>' +
      '<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>' +
      '</cellXfs>' +
      '</styleSheet>';

    const contentTypesXml =
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
      '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
      '<Default Extension="xml" ContentType="application/xml"/>' +
      '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
      '<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>' +
      '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' +
      '</Types>';

    const rootRelsXml =
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>' +
      '</Relationships>';

    const workbookXml =
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
      `<sheets><sheet name="${escXml(safeSheetName)}" sheetId="1" r:id="rId1"/></sheets>` +
      '</workbook>';

    const workbookRelsXml =
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>' +
      '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>' +
      '</Relationships>';

    const files = [
      { name: '[Content_Types].xml', data: encoder.encode(contentTypesXml) },
      { name: '_rels/.rels', data: encoder.encode(rootRelsXml) },
      { name: 'xl/workbook.xml', data: encoder.encode(workbookXml) },
      { name: 'xl/_rels/workbook.xml.rels', data: encoder.encode(workbookRelsXml) },
      { name: 'xl/styles.xml', data: encoder.encode(stylesXml) },
      { name: 'xl/worksheets/sheet1.xml', data: encoder.encode(sheetXml) }
    ];

    const crcTable = (() => {
      const tbl = new Uint32Array(256);
      for (let i = 0; i < 256; i += 1) {
        let c = i;
        for (let k = 0; k < 8; k += 1) {
          c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
        }
        tbl[i] = c >>> 0;
      }
      return tbl;
    })();
    const crc32 = (bytes) => {
      let crc = 0xffffffff;
      for (let i = 0; i < bytes.length; i += 1) {
        crc = crcTable[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
      }
      return (crc ^ 0xffffffff) >>> 0;
    };

    const now = new Date();
    const dosTime = ((now.getHours() & 0x1f) << 11) | ((now.getMinutes() & 0x3f) << 5) | ((now.getSeconds() >> 1) & 0x1f);
    const dosDate = (((Math.max(1980, now.getFullYear()) - 1980) & 0x7f) << 9) | (((now.getMonth() + 1) & 0xf) << 5) | (now.getDate() & 0x1f);

    const localParts = [];
    const centralParts = [];
    let offset = 0;

    files.forEach((f) => {
      const nameBytes = encoder.encode(f.name);
      const crc = crc32(f.data);
      const size = f.data.length;

      const lfh = new Uint8Array(30 + nameBytes.length);
      const dvL = new DataView(lfh.buffer);
      dvL.setUint32(0, 0x04034b50, true);
      dvL.setUint16(4, 20, true);
      dvL.setUint16(6, 0x0800, true);
      dvL.setUint16(8, 0, true);
      dvL.setUint16(10, dosTime, true);
      dvL.setUint16(12, dosDate, true);
      dvL.setUint32(14, crc, true);
      dvL.setUint32(18, size, true);
      dvL.setUint32(22, size, true);
      dvL.setUint16(26, nameBytes.length, true);
      dvL.setUint16(28, 0, true);
      lfh.set(nameBytes, 30);

      const cdfh = new Uint8Array(46 + nameBytes.length);
      const dvC = new DataView(cdfh.buffer);
      dvC.setUint32(0, 0x02014b50, true);
      dvC.setUint16(4, 20, true);
      dvC.setUint16(6, 20, true);
      dvC.setUint16(8, 0x0800, true);
      dvC.setUint16(10, 0, true);
      dvC.setUint16(12, dosTime, true);
      dvC.setUint16(14, dosDate, true);
      dvC.setUint32(16, crc, true);
      dvC.setUint32(20, size, true);
      dvC.setUint32(24, size, true);
      dvC.setUint16(28, nameBytes.length, true);
      dvC.setUint16(30, 0, true);
      dvC.setUint16(32, 0, true);
      dvC.setUint16(34, 0, true);
      dvC.setUint16(36, 0, true);
      dvC.setUint32(38, 0, true);
      dvC.setUint32(42, offset, true);
      cdfh.set(nameBytes, 46);

      localParts.push(lfh, f.data);
      centralParts.push(cdfh);
      offset += lfh.length + size;
    });

    const cdSize = centralParts.reduce((sum, p) => sum + p.length, 0);
    const eocd = new Uint8Array(22);
    const dvE = new DataView(eocd.buffer);
    dvE.setUint32(0, 0x06054b50, true);
    dvE.setUint16(4, 0, true);
    dvE.setUint16(6, 0, true);
    dvE.setUint16(8, files.length, true);
    dvE.setUint16(10, files.length, true);
    dvE.setUint32(12, cdSize, true);
    dvE.setUint32(16, offset, true);
    dvE.setUint16(20, 0, true);

    return new Blob([...localParts, ...centralParts, eocd], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    });
  }

  function downloadXlsx(sheetName, headers, rows, filename, successMsg) {
    const blob = buildXlsxBlob(sheetName, headers, rows);
    triggerBlobDownload(blob, filename);
    U.showToast(successMsg, 'success');
  }

  function buildPdfPrintHtml({ title, subtitle, docFilename, metaItems, headers, rows, landscape, colStyles }) {
    const esc = U.escapeHtml;
    const nowLabel = U.formatDateTimeThai(new Date().toISOString());
    const metaHtml = (metaItems || [])
      .map((item) => `<div><strong>${esc(item.label)}:</strong> ${esc(item.value)}</div>`)
      .join('');
    const thHtml = headers
      .map((h, idx) => {
        const st = colStyles && colStyles[idx] ? ` style="${colStyles[idx]}"` : '';
        return `<th${st}>${esc(h)}</th>`;
      })
      .join('');
    const bodyHtml = rows
      .map((r) => {
        const tds = headers
          .map((_, idx) => {
            const cell = r[idx];
            const val = cell && typeof cell === 'object' ? cell.value : cell;
            const st = colStyles && colStyles[idx] ? ` style="${colStyles[idx]}"` : '';
            return `<td${st}>${esc(val === undefined || val === null ? '' : String(val))}</td>`;
          })
          .join('');
        return `<tr>${tds}</tr>`;
      })
      .join('');

    return `<!DOCTYPE html>
<html lang="th">
<head>
  <meta charset="UTF-8">
  <title>${esc(docFilename || title)}</title>
  <style>
    @page { size: A4 ${landscape ? 'landscape' : 'portrait'}; margin: 0; }
    * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    body {
      margin: 0;
      padding: 0;
      font-family: "Sarabun", "Tahoma", "Noto Sans Thai", sans-serif;
      color: #0f172a;
      font-size: 11.5px;
      line-height: 1.4;
    }
    .pdf-page-shell {
      width: 100%;
      border-collapse: collapse;
    }
    .pdf-page-spacer td {
      height: 11mm;
      border: 0;
      padding: 0;
      background: transparent;
    }
    .pdf-sheet-cell {
      padding: 0 10mm;
      border: 0;
      vertical-align: top;
    }
    .doc-head {
      border-bottom: 2px solid #1e40af;
      padding-bottom: 8px;
      margin-bottom: 10px;
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      gap: 12px;
    }
    .doc-org { font-size: 11px; color: #1e40af; font-weight: 700; }
    .doc-title { margin: 2px 0 0; font-size: 16px; font-weight: 700; color: #0f172a; }
    .doc-sub { font-size: 11.5px; color: #475569; margin-top: 2px; }
    .doc-date { font-size: 10.5px; color: #475569; white-space: nowrap; text-align: right; }
    .meta-box {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 4px 16px;
      background: #f8fafc;
      border: 1px solid #cbd5e1;
      border-radius: 6px;
      padding: 8px 10px;
      margin-bottom: 10px;
      font-size: 11px;
    }
    .data-grid { width: 100%; border-collapse: collapse; }
    .data-grid thead { display: table-header-group; }
    .data-grid tr { break-inside: avoid; page-break-inside: avoid; }
    .data-grid th, .data-grid td {
      border: 1px solid #94a3b8;
      padding: 5px 7px;
      vertical-align: middle;
      text-align: left;
      word-break: normal;
      overflow-wrap: break-word;
    }
    .data-grid th {
      background: #1e40af;
      color: #ffffff;
      font-weight: 700;
      font-size: 11px;
    }
    .data-grid tbody tr:nth-child(even) { background: #f8fafc; }
    .doc-foot {
      margin-top: 10px;
      font-size: 10.5px;
      color: #475569;
      display: flex;
      justify-content: space-between;
    }
    @media screen {
      .pdf-page-spacer td { height: 14px; }
      .pdf-sheet-cell { padding: 0 16px; }
    }
  </style>
</head>
<body>
  <table class="pdf-page-shell">
    <thead class="pdf-page-spacer"><tr><td>&nbsp;</td></tr></thead>
    <tbody>
      <tr>
        <td class="pdf-sheet-cell">
          <div class="doc-head">
            <div>
              <div class="doc-org">${esc(CFG.APP_NAME || 'ระบบกิจกรรม กยศ. และทุนการศึกษา')} • ${esc(CFG.ORG_NAME || 'งานบริการและสวัสดิการนักศึกษา')} • ${esc(CFG.UNIVERSITY_NAME || 'มหาวิทยาลัยราชภัฏภูเก็ต')}</div>
              <h1 class="doc-title">${esc(title)}</h1>
              ${subtitle ? `<div class="doc-sub">${esc(subtitle)}</div>` : ''}
            </div>
            <div class="doc-date">พิมพ์เมื่อ: ${esc(nowLabel)}</div>
          </div>
          ${metaHtml ? `<div class="meta-box">${metaHtml}</div>` : ''}
          <table id="pkru-pdf-data-table" class="data-grid">
            <thead><tr>${thHtml}</tr></thead>
            <tbody>${bodyHtml}</tbody>
          </table>
          <div class="doc-foot">
            <span>จำนวนรายการทั้งหมด ${rows.length} รายการ</span>
            <span>${esc(CFG.UNIVERSITY_NAME || 'มหาวิทยาลัยราชภัฏภูเก็ต')}</span>
          </div>
        </td>
      </tr>
    </tbody>
    <tfoot class="pdf-page-spacer"><tr><td>&nbsp;</td></tr></tfoot>
  </table>
</body>
</html>`;
  }

  function openPrintPdfReport(opts) {
    const html = buildPdfPrintHtml(opts);
    const iframe = document.getElementById('pkru-pdf-print-iframe');
    U.printHtmlToPdf(iframe, html, opts.docFilename || opts.title || 'report');
  }

  const EXPORT_SCOPE_LABELS = {
    active: 'ผู้สมัครที่ใช้งานอยู่ทั้งหมด (ไม่รวมไม่อนุมัติ)',
    registered: 'เฉพาะรอเช็คชื่อหลังจบงาน',
    approved: 'เฉพาะเช็คชื่อจบงานแล้ว',
    pending: 'เฉพาะรออนุมัติสมัคร',
    rejected: 'เฉพาะไม่อนุมัติ / ไม่ผ่าน',
    all: 'ทุกสถานะทั้งหมด'
  };

  function parseYearOrder(yearVal) {
    const m = String(yearVal || '').match(/\d+/);
    return m ? parseInt(m[0], 10) : 999;
  }

  function compareParticipantExportOrder(aInfo, bInfo, orderKeys) {
    for (const key of orderKeys) {
      if (key === 'year') {
        const yearNumA = parseYearOrder(aInfo.year);
        const yearNumB = parseYearOrder(bInfo.year);
        if (yearNumA !== yearNumB) return yearNumA - yearNumB;
      }
      const cmp = String(aInfo[key] || '').trim().localeCompare(String(bInfo[key] || '').trim(), 'th');
      if (cmp !== 0) return cmp;
    }
    return 0;
  }

  function getFilteredActivityParticipants(activityId, scope, orderKeys) {
    const keys = Array.isArray(orderKeys) ? orderKeys : ['major', 'faculty', 'year', 'studentId'];
    const allList = (store.db.records || []).filter((r) => r.activityId === activityId);
    const scoped = allList.filter((r) => {
      if (scope === 'active') return r.status !== 'rejected';
      if (scope === 'all') return true;
      return r.status === scope;
    });
    return scoped.slice().sort((a, b) => {
      const stuA = getStudentById(a.studentId);
      const stuB = getStudentById(b.studentId);
      return compareParticipantExportOrder(
        {
          major: a.applicantMajor || (stuA ? stuA.major : ''),
          faculty: a.applicantFaculty || (stuA ? stuA.faculty : ''),
          year: a.applicantYear || (stuA ? stuA.year : ''),
          studentId: a.applicantStudentId || (stuA ? stuA.studentId : '')
        },
        {
          major: b.applicantMajor || (stuB ? stuB.major : ''),
          faculty: b.applicantFaculty || (stuB ? stuB.faculty : ''),
          year: b.applicantYear || (stuB ? stuB.year : ''),
          studentId: b.applicantStudentId || (stuB ? stuB.studentId : '')
        },
        keys
      );
    });
  }

  function updateExportParticipantsPreview() {
    if (!activeExportActivityId) return;
    const act = (store.db.activities || []).find((a) => a.id === activeExportActivityId);
    if (!act) return;
    const scope = els.exportStatusScope.value || 'active';
    const list = getFilteredActivityParticipants(act.id, scope);
    els.exportMatchCount.textContent = `จำนวนนักศึกษาตามเงื่อนไขที่เลือก: ${list.length} คน`;
    els.btnConfirmExportParticipants.disabled = list.length === 0;
    const isPdf = (els.exportFileFormat.value || 'xlsx') === 'pdf';
    if (els.exportPdfOptionsWrap) {
      els.exportPdfOptionsWrap.classList.toggle('hidden', !isPdf);
    }
  }

  function openExportParticipantsModal(activityId, presetScope) {
    const act = (store.db.activities || []).find((a) => a.id === activityId);
    if (!act) return;
    activeExportActivityId = activityId;
    const termLabel = U.getActivityTermLabel(act, store.db && store.db.settings);
    els.exportActSummary.innerHTML = `
      <div style="font-weight: 700; color: var(--blue-950); margin-bottom: 4px;">${U.escapeHtml(act.title)}</div>
      <div style="color: var(--text-muted); font-size: 0.84rem;">
        วันที่: ${U.escapeHtml(U.formatDateThai(act.date))} (${U.escapeHtml(act.time || '-')}) •
        สถานที่: ${U.escapeHtml(act.location || '-')} •
        ภาคเรียน: ${U.escapeHtml(termLabel)} •
        ชั่วโมง: +${U.formatHours(act.hours)} ชม.
      </div>
    `;
    const validScopes = ['active', 'registered', 'approved', 'pending', 'rejected', 'all'];
    els.exportStatusScope.value = validScopes.includes(presetScope) ? presetScope : 'active';
    updateExportParticipantsPreview();
    els.exportParticipantsModal.classList.remove('hidden');
  }

  function mapRosterItemToContact(item) {
    const isRecord = item && item.activityId !== undefined;
    const stu = isRecord ? getStudentById(item.studentId) : item;
    return {
      studentId: String((isRecord ? item.applicantStudentId : '') || (stu ? stu.studentId : '') || '-'),
      fullName: String((isRecord ? item.applicantName : '') || (stu ? stu.fullName : '') || '-'),
      faculty: String((isRecord ? item.applicantFaculty : '') || (stu ? stu.faculty : '') || '-'),
      major: String((isRecord ? item.applicantMajor : '') || (stu ? stu.major : '') || '-'),
      year: String((isRecord ? item.applicantYear : '') || (stu ? stu.year : '') || '-'),
      phone: String((isRecord ? item.applicantPhone : '') || (stu ? stu.phone : '') || '-'),
      email: String((isRecord ? item.applicantEmail : '') || (stu ? stu.email : '') || '-')
    };
  }

  function buildRosterExportData(items, { format, includeSignature, numericIndex }) {
    const isPdf = format === 'pdf';
    const headers = ['ลำดับ', 'รหัสนักศึกษา', 'ชื่อ-สกุล', 'คณะ / วิทยาลัย', 'สาขาวิชา', 'ชั้นปี', 'เบอร์โทรศัพท์'];
    if (isPdf) {
      if (includeSignature) headers.push('ลายมือชื่อ');
    } else {
      headers.push('อีเมล');
    }

    const rows = items.map((item, idx) => {
      const c = mapRosterItemToContact(item);
      const indexCell = numericIndex ? { type: 'number', value: idx + 1 } : String(idx + 1);
      const row = [indexCell, c.studentId, c.fullName, c.faculty, c.major, c.year, c.phone];
      if (isPdf) {
        if (includeSignature) row.push('');
      } else {
        row.push(c.email);
      }
      return row;
    });

    return { headers, rows };
  }

  const PDF_ROSTER_COL_STYLES = {
    0: 'width: 40px; text-align: center; white-space: nowrap;',
    1: 'width: 98px; white-space: nowrap;',
    2: 'min-width: 185px; width: 205px;',
    3: 'width: 175px;',
    5: 'width: 46px; text-align: center; white-space: nowrap;',
    6: 'width: 96px; white-space: nowrap;'
  };

  function runExportParticipantsFile() {
    const act = (store.db.activities || []).find((a) => a.id === activeExportActivityId);
    if (!act) return;
    const scope = els.exportStatusScope.value || 'active';
    const format = els.exportFileFormat.value || 'xlsx';
    const list = getFilteredActivityParticipants(
      act.id,
      scope,
      ['year', 'faculty', 'major', 'studentId']
    );
    if (!list.length) {
      U.showToast('ไม่พบรายชื่อนักศึกษาตามเงื่อนไขที่เลือก', 'error');
      return;
    }

    const includeSignature = format === 'pdf' && Boolean(els.exportIncludeSignature && els.exportIncludeSignature.checked);
    const safeTitle = String(act.title || 'participants').replace(/[\\/:*?"<>|\s]+/g, '_').slice(0, 40);
    const fileBase = `รายชื่อนักศึกษา-${safeTitle}-${U.todayIso()}`;

    if (format === 'pdf') {
      const { headers: pdfHeaders, rows: pdfRows } = buildRosterExportData(list, {
        format: 'pdf',
        includeSignature,
        numericIndex: false
      });

      const termLabel = U.getActivityTermLabel(act, store.db && store.db.settings);
      const colStyles = { ...PDF_ROSTER_COL_STYLES };
      if (includeSignature) {
        colStyles[pdfHeaders.length - 1] = 'width: 135px; height: 28px; white-space: nowrap;';
      }
      els.exportParticipantsModal.classList.add('hidden');
      openPrintPdfReport({
        title: `รายชื่อนักศึกษาเข้าร่วมกิจกรรม`,
        subtitle: act.title,
        docFilename: fileBase,
        landscape: true,
        colStyles,
        metaItems: [
          { label: 'วันที่ / เวลา', value: `${U.formatDateThai(act.date)} (${act.time || '-'})` },
          { label: 'สถานที่', value: act.location || '-' },
          { label: 'ภาคเรียน', value: termLabel },
          { label: 'ชั่วโมงที่ได้รับ', value: `+${U.formatHours(act.hours)} ชั่วโมง` },
          { label: 'กลุ่มรายชื่อ', value: EXPORT_SCOPE_LABELS[scope] || scope },
          { label: 'จำนวนทั้งหมด', value: `${list.length} คน` }
        ],
        headers: pdfHeaders,
        rows: pdfRows
      });
      return;
    }

    const { headers, rows } = buildRosterExportData(list, {
      format: 'xlsx',
      includeSignature: false,
      numericIndex: true
    });

    downloadXlsx('รายชื่อนักศึกษา', headers, rows, `${fileBase}.xlsx`, `บันทึกรายชื่อ ${list.length} คน เป็น Excel (.xlsx) เรียบร้อยแล้ว`);
    els.exportParticipantsModal.classList.add('hidden');
  }

  function buildBlacklistExportData(studentsList, { format, numericIndex }) {
    const isPdf = format === 'pdf';
    const headers = ['ลำดับ', 'รหัสนักศึกษา', 'ชื่อ-สกุล', 'คณะ / วิทยาลัย', 'สาขาวิชา', 'ชั้นปี', 'เบอร์โทรศัพท์'];
    if (!isPdf) {
      headers.push('อีเมล', 'เริ่มแบนเมื่อ');
    }
    headers.push('ระยะเวลา / วันหมดอายุแบน', 'เหตุผลที่ติด Blacklist');

    const rows = studentsList.map((s, idx) => {
      const indexCell = numericIndex ? { type: 'number', value: idx + 1 } : String(idx + 1);
      const row = [
        indexCell,
        String(s.studentId || '-'),
        String(s.fullName || '-'),
        String(s.faculty || '-'),
        String(s.major || '-'),
        String(s.year || '-'),
        String(s.phone || '-')
      ];
      if (!isPdf) {
        row.push(
          String(s.email || '-'),
          s.bannedAt ? U.formatDateTimeThai(s.bannedAt) : '-'
        );
      }
      row.push(
        U.formatBanDurationText(s),
        String(s.banReason || '-')
      );
      return row;
    });

    return { headers, rows };
  }

  function buildProfileRequestsExportData(reqList, numericIndex) {
    const headers = ['ลำดับ', 'ชื่อ-สกุล', 'รหัสเดิม', 'รหัสที่ขอเปลี่ยน', 'อีเมลเดิม', 'อีเมลที่ขอเปลี่ยน', 'เหตุผลที่ขอแก้ไข', 'สถานะ', 'วันที่ส่งคำขอ'];
    const rows = reqList.map((pq, idx) => {
      const stu = getStudentById(pq.studentId);
      const statusText = pq.status === 'approved'
        ? 'อนุมัติแล้ว'
        : (pq.status === 'rejected' ? 'ไม่อนุมัติ' : 'รออนุมัติ');
      return [
        numericIndex ? { type: 'number', value: idx + 1 } : String(idx + 1),
        String(stu ? stu.fullName : '-'),
        String(pq.currentStudentId || (stu ? stu.studentId : '-')),
        String(pq.requestedStudentId || '-'),
        String(pq.currentEmail || (stu ? stu.email : '-')),
        String(pq.requestedEmail || '-'),
        String(pq.reason || '-'),
        statusText,
        pq.createdAt ? U.formatDateTimeThai(pq.createdAt) : '-'
      ];
    });
    return { headers, rows };
  }

  function exportStudentsReport(format, forcedPanel) {
    const panel = forcedPanel || activeStuPanel || 'edit';
    const curSemester = (store.db.settings && store.db.settings.currentSemester) || '';

    if (panel === 'blacklist') {
      const sortedBlacklist = getFilteredBlacklistStudents()
        .slice()
        .sort((a, b) => compareParticipantExportOrder(a, b, ['year', 'faculty', 'major', 'studentId']));
      if (!sortedBlacklist.length) {
        U.showToast('ไม่พบรายชื่อนักศึกษาใน Blacklist ตามเงื่อนไขที่เลือก', 'error');
        return;
      }
      const fileBase = `blacklist-students-${U.todayIso()}`;
      const { headers, rows } = buildBlacklistExportData(sortedBlacklist, {
        format,
        numericIndex: format === 'xlsx'
      });
      if (format === 'xlsx') {
        downloadXlsx('รายชื่อ Blacklist', headers, rows, `${fileBase}.xlsx`, `บันทึกรายชื่อ Blacklist ${sortedBlacklist.length} คน เป็น Excel (.xlsx) เรียบร้อยแล้ว`);
        return;
      }
      if (format === 'pdf') {
        openPrintPdfReport({
          title: 'รายชื่อนักศึกษาที่ติด Blacklist',
          subtitle: [curSemester, `จำนวน ${sortedBlacklist.length} คน`].filter(Boolean).join(' • '),
          docFilename: fileBase,
          landscape: true,
          colStyles: {
            0: 'width: 38px; text-align: center; white-space: nowrap;',
            1: 'width: 90px; white-space: nowrap;',
            2: 'min-width: 155px; width: 175px;',
            5: 'width: 42px; text-align: center; white-space: nowrap;',
            6: 'width: 90px; white-space: nowrap;'
          },
          headers,
          rows
        });
        return;
      }
      downloadCsv([headers, ...rows], `${fileBase}.csv`, `ส่งออกรายชื่อ Blacklist ${sortedBlacklist.length} คน เป็น CSV เรียบร้อยแล้ว`);
      return;
    }

    if (panel === 'requests') {
      const reqList = getFilteredProfileRequests();
      if (!reqList.length) {
        U.showToast('ไม่พบรายการคำขอแก้ไขข้อมูลสำหรับส่งออก', 'error');
        return;
      }
      const fileBase = `profile-requests-${U.todayIso()}`;
      const { headers, rows } = buildProfileRequestsExportData(reqList, format === 'xlsx');
      if (format === 'xlsx') {
        downloadXlsx('คำขอแก้ข้อมูล', headers, rows, `${fileBase}.xlsx`, `บันทึกคำขอแก้ข้อมูล ${reqList.length} รายการ เป็น Excel (.xlsx) เรียบร้อยแล้ว`);
        return;
      }
      if (format === 'pdf') {
        openPrintPdfReport({
          title: 'รายการคำขออนุญาตแก้ไขข้อมูลนักศึกษา',
          subtitle: [curSemester, `จำนวน ${reqList.length} รายการ`].filter(Boolean).join(' • '),
          docFilename: fileBase,
          landscape: true,
          colStyles: {
            0: 'width: 38px; text-align: center; white-space: nowrap;'
          },
          headers,
          rows
        });
        return;
      }
      downloadCsv([headers, ...rows], `${fileBase}.csv`, `ส่งออกคำขอแก้ข้อมูล ${reqList.length} รายการ เป็น CSV เรียบร้อยแล้ว`);
      return;
    }

    // แท็บเริ่มต้น ('edit'): ส่งออกเฉพาะนักศึกษาสถานะปกติในหน้าแก้ไขตามตัวกรองปัจจุบัน
    const sortedActive = getFilteredEditStudents()
      .slice()
      .sort((a, b) => compareParticipantExportOrder(a, b, ['year', 'faculty', 'major', 'studentId']));
    if (!sortedActive.length) {
      U.showToast('ไม่พบรายชื่อนักศึกษาในหน้าแก้ไขตามเงื่อนไขที่เลือก', 'error');
      return;
    }
    const fileBase = `activity-hours-report-${U.todayIso()}`;
    const { headers, rows } = buildRosterExportData(sortedActive, {
      format: format === 'pdf' ? 'pdf' : 'xlsx',
      includeSignature: format === 'pdf',
      numericIndex: format === 'xlsx'
    });
    if (format === 'xlsx') {
      downloadXlsx('รายชื่อนักศึกษา', headers, rows, `${fileBase}.xlsx`, `บันทึกไฟล์รายชื่อนักศึกษา ${sortedActive.length} คน เป็น Excel (.xlsx) เรียบร้อยแล้ว`);
      return;
    }
    if (format === 'pdf') {
      openPrintPdfReport({
        title: 'รายชื่อนักศึกษา (เรียงตามชั้นปี คณะ และสาขา)',
        subtitle: [curSemester, `เฉพาะสถานะปกติ ${sortedActive.length} คน`].filter(Boolean).join(' • '),
        docFilename: fileBase,
        landscape: true,
        colStyles: {
          ...PDF_ROSTER_COL_STYLES,
          [headers.length - 1]: 'width: 135px; height: 28px; white-space: nowrap;'
        },
        headers,
        rows
      });
      return;
    }
    downloadCsv([headers, ...rows], `${fileBase}.csv`, `ส่งออกรายงาน CSV (${sortedActive.length} คน) เรียบร้อยแล้ว`);
  }

  function buildHistoryReportDataset(numericHours) {
    const filtered = getFilteredHistoryRecords();
    const activitiesMap = new Map((store.db.activities || []).map((a) => [a.id, a]));
    const headers = ['วันที่กิจกรรม', 'ภาคเรียน / ปีการศึกษา', 'เวลาที่บันทึก', 'รหัสนักศึกษา', 'ชื่อ-นามสกุล', 'เบอร์โทรศัพท์', 'อีเมล', 'ชื่อกิจกรรม', 'หมวดหมู่', 'สถานที่จัดกิจกรรม', 'ชั่วโมง', 'สถานะ', 'ข้อมูลเพิ่มเติมผู้สมัคร', 'หมายเหตุ'];

    const rows = filtered.map((r) => {
      const stu = getStudentById(r.studentId);
      const act = r.activityId ? activitiesMap.get(r.activityId) : null;
      const meta = U.getRecordStatusMeta(r.status);
      const termText = U.getRecordTermLabel(r, store.db && store.db.settings);
      return [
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
        numericHours ? { type: 'number', value: U.roundHours(r.hours || 0) } : U.formatHours(r.hours || 0),
        meta.label,
        r.applicantNote || '',
        r.note || ''
      ];
    });
    return { headers, rows };
  }

  function exportHistoryReport(format) {
    if (!histHasSearched) {
      U.showToast('กรุณากดปุ่มค้นหาข้อมูลก่อนส่งออกรายงาน', 'error');
      return;
    }
    const fileBase = `activity-history-report-${U.todayIso()}`;
    if (format === 'xlsx') {
      const { headers, rows } = buildHistoryReportDataset(true);
      downloadXlsx('ประวัติเข้ากิจกรรม', headers, rows, `${fileBase}.xlsx`, 'บันทึกไฟล์ประวัติเข้ากิจกรรม Excel (.xlsx) เรียบร้อยแล้ว');
      return;
    }
    if (format === 'pdf') {
      const { headers, rows } = buildHistoryReportDataset(false);
      openPrintPdfReport({
        title: 'รายงานประวัติการเข้าร่วมกิจกรรมนักศึกษา',
        subtitle: (store.db.settings && store.db.settings.currentSemester) || '',
        docFilename: fileBase,
        landscape: true,
        colStyles: { 10: 'width: 48px; text-align: center;' },
        headers,
        rows
      });
      return;
    }
    const { headers, rows } = buildHistoryReportDataset(false);
    downloadCsv([headers, ...rows], `${fileBase}.csv`, 'ส่งออกรายงานประวัติเข้ากิจกรรม CSV เรียบร้อยแล้ว');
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
        activeStuPanel = panel || 'edit';
        els.stuPanelButtons.forEach((b) => {
          b.classList.toggle('active', b.dataset.stuPanel === panel);
        });
        els.stuPanelEdit.classList.toggle('hidden', panel !== 'edit');
        els.stuPanelBlacklist.classList.toggle('hidden', panel !== 'blacklist');
        if (els.stuPanelRequests) {
          els.stuPanelRequests.classList.toggle('hidden', panel !== 'requests');
        }
        updateStudentExportButtonLabels();
      });
    });
    if (els.admReqStatusFilter) {
      els.admReqStatusFilter.addEventListener('change', renderProfileRequestsTable);
    }
    if (els.reviewReqForm) {
      els.reviewReqForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (els.btnConfirmReviewReq) els.btnConfirmReviewReq.disabled = true;
        try {
          const dec = els.reviewReqDecision.value;
          await store.reviewProfileChangeRequest(els.reviewReqId.value, dec, els.reviewReqAdminNote.value);
          els.reviewProfileReqModal.classList.add('hidden');
          renderAll();
          U.showToast(dec === 'approved' ? 'อนุมัติและอัปเดตข้อมูลนักศึกษาเรียบร้อยแล้ว' : 'บันทึกไม่อนุมัติคำขอเรียบร้อยแล้ว', dec === 'approved' ? 'success' : 'info');
        } catch (err) {
          U.showToast(err.message, 'error');
        } finally {
          if (els.btnConfirmReviewReq) els.btnConfirmReviewReq.disabled = false;
        }
      });
    }

    els.quickGoStudents.addEventListener('click', () => showSection('students'));
    els.quickAddActivity.addEventListener('click', () => {
      showSection('activities');
      openActivityModal(null);
    });

    els.overviewRefreshBtn.addEventListener('click', async () => {
      if (els.overviewRefreshBtn.disabled) return;
      els.overviewRefreshBtn.disabled = true;
      try {
        if (store.isCloudOffline()) {
          await store.init();
        } else {
          await store.refresh({ forceAvatars: true });
        }
        renderAll();
        if (store.isCloudOffline()) {
          U.showToast('ยังไม่สามารถเชื่อมต่อ Supabase ได้ ข้อมูลอาจไม่ตรงกับเครื่องอื่น', 'error');
        } else {
          U.showToast('อัปเดตข้อมูลล่าสุดแล้ว', 'info');
        }
      } catch (err) {
        U.showToast((err && err.message) || 'อัปเดตข้อมูลไม่สำเร็จ', 'error');
      } finally {
        els.overviewRefreshBtn.disabled = false;
      }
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
          await store.refresh({ forceAvatars: true });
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

    if (els.participantsSearch) {
      els.participantsSearch.addEventListener('input', () => {
        if (activeParticipantsActivityId) renderParticipantsModal(activeParticipantsActivityId);
      });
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
        if (btnDelAct.disabled) return;
        if (!confirm('ยืนยันการลบกิจกรรมนี้หรือไม่? (ประวัติชั่วโมงที่อนุมัติแล้วจะยังคงอยู่)')) return;
        btnDelAct.disabled = true;
        try {
          await store.deleteActivity(btnDelAct.dataset.deleteActivity);
          renderAll();
          U.showToast('ลบกิจกรรมเรียบร้อยแล้ว', 'info');
        } catch (err) {
          U.showToast(err.message, 'error');
        } finally {
          btnDelAct.disabled = false;
        }
        return;
      }

      const btnParticipants = e.target.closest('[data-view-participants]');
      if (btnParticipants) {
        renderParticipantsModal(btnParticipants.dataset.viewParticipants);
        return;
      }

      const btnExportParticipants = e.target.closest('[data-export-participants]');
      if (btnExportParticipants) {
        openExportParticipantsModal(btnExportParticipants.dataset.exportParticipants, 'active');
        return;
      }

      const btnReviewProfileReq = e.target.closest('[data-review-profile-req]');
      if (btnReviewProfileReq) {
        openReviewProfileReqModal(btnReviewProfileReq.dataset.reviewProfileReq, btnReviewProfileReq.dataset.decision);
        return;
      }

      const btnStageApprove = e.target.closest('[data-stage-approve]');
      if (btnStageApprove) {
        if (btnStageApprove.disabled) return;
        const rec = (store.db.records || []).find((r) => r.id === btnStageApprove.dataset.stageApprove);
        if (!rec) return;
        const stu = getStudentById(rec.studentId);
        if (stu && stu.isBanned) {
          U.showToast('นักศึกษารายนี้ถูกแบนอยู่ ไม่สามารถอนุมัติสมัครได้ กรุณาปลดแบนก่อน', 'error');
          return;
        }
        btnStageApprove.disabled = true;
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
        } finally {
          btnStageApprove.disabled = false;
        }
        return;
      }

      const btnStageComplete = e.target.closest('[data-stage-complete]');
      if (btnStageComplete) {
        if (btnStageComplete.disabled) return;
        const rec = (store.db.records || []).find((r) => r.id === btnStageComplete.dataset.stageComplete);
        if (!rec) return;
        btnStageComplete.disabled = true;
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
        } finally {
          btnStageComplete.disabled = false;
        }
        return;
      }

      const btnReject = e.target.closest('[data-quick-reject]');
      if (btnReject) {
        if (btnReject.disabled) return;
        const rec = (store.db.records || []).find((r) => r.id === btnReject.dataset.quickReject);
        if (!rec) return;
        const rejectNote = rec.status === 'registered' ? 'ไม่มาร่วมงาน / ไม่ผ่านการเช็คชื่อจบงาน' : 'ไม่อนุมัติคำขอสมัครเข้าร่วมกิจกรรม';
        btnReject.disabled = true;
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
        } finally {
          btnReject.disabled = false;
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
        if (btnDelRec.disabled) return;
        if (!confirm('ต้องการลบรายการชั่วโมงนี้ใช่หรือไม่?')) return;
        btnDelRec.disabled = true;
        try {
          await store.deleteRecord(btnDelRec.dataset.deleteRecord);
          renderAll();
          U.showToast('ลบรายการชั่วโมงเรียบร้อยแล้ว', 'info');
        } catch (err) {
          U.showToast(err.message, 'error');
        } finally {
          btnDelRec.disabled = false;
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
        if (btnUnbanStu.disabled) return;
        const stu = getStudentById(btnUnbanStu.dataset.unbanStudent);
        if (!stu) return;
        if (!confirm(`ยืนยันการปลดแบนนักศึกษา "${stu.fullName}" ใช่หรือไม่?`)) return;
        btnUnbanStu.disabled = true;
        try {
          await store.setStudentBanStatus(stu.id, false, '');
          renderAll();
          U.showToast(`ปลดแบน "${stu.fullName}" เรียบร้อยแล้ว`, 'success');
        } catch (err) {
          U.showToast(err.message, 'error');
        } finally {
          btnUnbanStu.disabled = false;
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

    if (els.btnExportParticipantsFile) {
      els.btnExportParticipantsFile.addEventListener('click', () => {
        if (!activeParticipantsActivityId) return;
        const curFilter = els.participantsStatusFilter ? els.participantsStatusFilter.value : 'all';
        const mappedScope = curFilter === 'all' ? 'active' : curFilter;
        openExportParticipantsModal(activeParticipantsActivityId, mappedScope);
      });
    }
    if (els.exportStatusScope) {
      els.exportStatusScope.addEventListener('change', updateExportParticipantsPreview);
    }
    if (els.exportFileFormat) {
      els.exportFileFormat.addEventListener('change', updateExportParticipantsPreview);
    }
    if (els.btnConfirmExportParticipants) {
      els.btnConfirmExportParticipants.addEventListener('click', runExportParticipantsFile);
    }

    if (els.btnExportStudentsXlsx) {
      els.btnExportStudentsXlsx.addEventListener('click', () => exportStudentsReport('xlsx'));
    }
    if (els.btnExportStudentsPdf) {
      els.btnExportStudentsPdf.addEventListener('click', () => exportStudentsReport('pdf'));
    }
    els.btnExportCsv.addEventListener('click', () => exportStudentsReport('csv'));

    if (els.btnExportHistoryXlsx) {
      els.btnExportHistoryXlsx.addEventListener('click', () => exportHistoryReport('xlsx'));
    }
    if (els.btnExportHistoryPdf) {
      els.btnExportHistoryPdf.addEventListener('click', () => exportHistoryReport('pdf'));
    }
    els.btnExportHistoryCsv.addEventListener('click', () => exportHistoryReport('csv'));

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
    store.setClientContext({ role: 'admin', studentId: null });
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
