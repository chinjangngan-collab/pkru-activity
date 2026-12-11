/**
 * คอมโพเนนต์ปฏิทินกิจกรรมรายเดือน (ใช้ร่วมกันทั้งหน้านักศึกษาและหน้าแอดมิน)
 */
(function (global) {
  'use strict';

  const CFG = global.APP_CONFIG;
  const U = global.ActivityUtils;

  const THAI_MONTHS_FULL = [
    'มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน',
    'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'
  ];
  const WEEKDAYS_TH = ['อา.', 'จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.', 'ส.'];

  function getCategoryColor(category) {
    const map = CFG.CATEGORY_COLORS || {};
    return map[category] || { bg: '#eff6ff', text: '#1d4ed8', border: '#bfdbfe', dot: '#2563eb' };
  }

  function toIsoDate(year, monthZeroBased, day) {
    const y = String(year);
    const m = String(monthZeroBased + 1).padStart(2, '0');
    const d = String(day).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function getStatusBadgeHtml(actOrStatus) {
    const status = typeof actOrStatus === 'string' ? actOrStatus : (actOrStatus && actOrStatus.status);
    const autoClosedFull = Boolean(actOrStatus && typeof actOrStatus === 'object' && actOrStatus.autoClosedFull);
    if (status === 'open') return '<span class="badge badge-blue">เปิดรับสมัคร</span>';
    if (status === 'closed') {
      return autoClosedFull
        ? '<span class="badge badge-warning">ปิดรับสมัคร (เต็มแล้ว)</span>'
        : '<span class="badge badge-warning">ปิดรับสมัคร</span>';
    }
    return '<span class="badge badge-slate">เสร็จสิ้นแล้ว</span>';
  }

  class ActivityCalendar {
    constructor(container, options) {
      this.container = container;
      this.options = options || {};

      const now = new Date();
      this.viewYear = now.getFullYear();
      this.viewMonth = now.getMonth();
      this.selectedDate = U.todayIso();
      this.searchDate = '';
      this.filterMode = 'all'; // 'all' | 'open' | 'upcoming'
      this.filterCategory = 'all';
      this.modalDate = null;

      this.modalEl = document.createElement('div');
      this.modalEl.className = 'modal-backdrop hidden';
      document.body.appendChild(this.modalEl);

      this._bindEvents();
    }

    _getActivities() {
      return (this.options.getActivities ? this.options.getActivities() : []) || [];
    }

    _getRecords() {
      return (this.options.getRecords ? this.options.getRecords() : []) || [];
    }

    _getFilteredForGrid() {
      const today = U.todayIso();
      return this._getActivities().filter((act) => {
        if (this.filterCategory !== 'all' && act.category !== this.filterCategory) return false;
        if (this.filterMode === 'open' && act.status !== 'open') return false;
        if (this.filterMode === 'upcoming' && (String(act.date || '') < today || act.status === 'completed')) {
          return false;
        }
        return true;
      });
    }

    _jumpToDate(dateStr, openModal) {
      if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return;
      const parts = dateStr.split('-');
      this.viewYear = parseInt(parts[0], 10);
      this.viewMonth = parseInt(parts[1], 10) - 1;
      this.selectedDate = dateStr;
      if (openModal) {
        this.modalDate = dateStr;
      }
      this.render();
    }

    _renderModalContent() {
      if (!this.modalDate) {
        this.modalEl.classList.add('hidden');
        this.modalEl.innerHTML = '';
        return;
      }

      const dateStr = this.modalDate;
      const allOnDate = this._getActivities().filter((a) => String(a.date || '').slice(0, 10) === dateStr);
      const visibleOnDate = U.sortActivitiesUpcoming(
        allOnDate.filter((a) => this.filterCategory === 'all' || a.category === this.filterCategory)
      );
      const records = this._getRecords();
      const isStudent = this.options.mode === 'student';
      const student = isStudent && this.options.getCurrentStudent ? this.options.getCurrentStudent() : null;

      let bodyHtml = '';
      if (!visibleOnDate.length) {
        bodyHtml = `
          <div class="empty-state" style="padding: 32px 16px;">
            <h3>ไม่มีกิจกรรมในวันที่ ${U.formatDateThai(dateStr)}</h3>
            <p style="margin-bottom: 0;">คุณสามารถเลือกวันอื่นในปฏิทินหรือค้นหาจากตัวกรองด้านบนได้</p>
          </div>
        `;
      } else {
        bodyHtml = visibleOnDate
          .map((act) => {
            const col = getCategoryColor(act.category);
            const joinedCount = records.filter((r) => r.activityId === act.id && r.status !== 'rejected').length;
            const capText = act.maxParticipants > 0 ? `${joinedCount} / ${act.maxParticipants} คน` : `${joinedCount} คน (ไม่จำกัด)`;

            let actionHtml = '';
            if (isStudent && student) {
              const myRec = records.find(
                (r) => r.studentId === student.id && r.activityId === act.id && r.status !== 'rejected'
              );
              const isFull = act.maxParticipants > 0 && joinedCount >= act.maxParticipants;
              if (myRec) {
                if (myRec.status === 'approved') {
                  actionHtml = '<span class="badge badge-success">✓ เข้าร่วมจบงานแล้ว</span>';
                } else {
                  const badgeHtml = myRec.status === 'registered'
                    ? '<span class="badge badge-blue">✓ อนุมัติสมัครแล้ว (รอเช็คชื่อจบงาน)</span>'
                    : '<span class="badge badge-warning">รออนุมัติสมัคร</span>';
                  const cancelCheck = U.canStudentCancelRecord(myRec, act);
                  const cancelBtnHtml = cancelCheck.allowed
                    ? `<button type="button" class="btn btn-danger-soft btn-sm" data-cal-cancel-rec="${U.escapeHtml(myRec.id)}">ยกเลิกกิจกรรม</button>`
                    : `<button type="button" class="btn btn-secondary btn-sm" disabled title="${U.escapeHtml(cancelCheck.reason)}">ยกเลิกกิจกรรม (ถึงวันงานแล้ว)</button>`;
                  actionHtml = `${badgeHtml} ${cancelBtnHtml}`;
                }
              } else if (act.status !== 'open') {
                const closedText = act.status === 'completed'
                  ? 'เสร็จสิ้นแล้ว'
                  : (act.autoClosedFull || isFull ? 'ปิดรับสมัคร (เต็มแล้ว)' : 'ปิดรับสมัคร');
                actionHtml = `<button type="button" class="btn btn-secondary btn-sm" disabled>${closedText}</button>`;
              } else if (isFull) {
                actionHtml = '<button type="button" class="btn btn-secondary btn-sm" disabled>เต็มแล้ว</button>';
              } else if (student.isBanned) {
                actionHtml = '<button type="button" class="btn btn-danger-soft btn-sm" data-cal-banned-notice="1">ถูกแบน — ไม่สามารถสมัครได้</button>';
              } else {
                actionHtml = `<button type="button" class="btn btn-primary btn-sm" data-cal-join-act="${U.escapeHtml(act.id)}">ลงทะเบียนเข้าร่วม</button>`;
              }
            } else if (!isStudent) {
              actionHtml = `
                <button type="button" class="btn btn-soft btn-sm" data-cal-admin-participants="${U.escapeHtml(act.id)}">ผู้สมัคร (${joinedCount})</button>
                <button type="button" class="btn btn-secondary btn-sm" data-cal-admin-edit="${U.escapeHtml(act.id)}">แก้ไขกิจกรรม</button>
              `;
            }

            return `
              <div class="cal-detail-card" style="border-left-color: ${col.dot};">
                <div style="display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap; margin-bottom: 8px;">
                  <span class="badge" style="background: ${col.bg}; color: ${col.text}; border: 1px solid ${col.border};">${U.escapeHtml(act.category)}</span>
                  ${getStatusBadgeHtml(act)}
                </div>
                <h4 style="margin: 0 0 6px; font-size: 1.05rem; color: var(--blue-950);">${U.escapeHtml(act.title)}</h4>
                <p style="margin: 0 0 10px; font-size: 0.86rem; color: var(--text-muted);">${U.escapeHtml(act.description || 'ไม่มีรายละเอียดเพิ่มเติม')}</p>
                <div class="activity-meta-list" style="margin-bottom: 12px; background: #ffffff;">
                  <div><strong>ชั่วโมงที่ได้รับ:</strong> <span class="hours-badge" style="font-size: 0.82rem; padding: 2px 8px;">+${U.formatHours(act.hours)} ชม.</span></div>
                  <div><strong>วันจัดกิจกรรม:</strong> ${U.formatDateThai(act.date)}</div>
                  <div><strong>เวลา:</strong> ${U.escapeHtml(act.time || '-')}</div>
                  <div><strong>สถานที่:</strong> ${U.escapeHtml(act.location || '-')}</div>
                  <div><strong>ผู้ลงทะเบียน:</strong> ${U.escapeHtml(capText)}</div>
                </div>
                <div style="display: flex; justify-content: flex-end; gap: 8px; flex-wrap: wrap;">
                  ${actionHtml}
                </div>
              </div>
            `;
          })
          .join('');
      }

      const adminAddBtn = !isStudent
        ? `<button type="button" class="btn btn-primary btn-sm" data-cal-admin-add-date="${U.escapeHtml(dateStr)}">+ เพิ่มกิจกรรมในวันนี้</button>`
        : '';

      this.modalEl.innerHTML = `
        <div class="modal-box">
          <div class="modal-header">
            <h3>รายละเอียดกิจกรรม วันที่ ${U.formatDateThai(dateStr)}</h3>
            <button type="button" class="modal-close" data-cal-close-modal="1">&times;</button>
          </div>
          <div class="modal-body">${bodyHtml}</div>
          <div class="modal-footer">
            ${adminAddBtn}
            <button type="button" class="btn btn-secondary" data-cal-close-modal="1">ปิดหน้าต่าง</button>
          </div>
        </div>
      `;
      this.modalEl.classList.remove('hidden');
    }

    render() {
      const today = U.todayIso();
      const beYear = this.viewYear + 543;
      const monthLabel = `${THAI_MONTHS_FULL[this.viewMonth]} ${beYear}`;

      const filteredActivities = this._getFilteredForGrid();
      const byDate = {};
      filteredActivities.forEach((act) => {
        const d = String(act.date || '').slice(0, 10);
        if (!d) return;
        if (!byDate[d]) byDate[d] = [];
        byDate[d].push(act);
      });

      // สร้างตารางวันแบบรายเดือน (เริ่มวันอาทิตย์)
      const firstOfMonth = new Date(this.viewYear, this.viewMonth, 1);
      const startDow = firstOfMonth.getDay();
      const daysInMonth = new Date(this.viewYear, this.viewMonth + 1, 0).getDate();
      const prevMonthDays = new Date(this.viewYear, this.viewMonth, 0).getDate();

      const cells = [];
      for (let i = startDow - 1; i >= 0; i--) {
        const dayNum = prevMonthDays - i;
        const dObj = new Date(this.viewYear, this.viewMonth - 1, dayNum);
        cells.push({
          dateStr: toIsoDate(dObj.getFullYear(), dObj.getMonth(), dayNum),
          dayNum,
          otherMonth: true
        });
      }
      for (let d = 1; d <= daysInMonth; d++) {
        cells.push({
          dateStr: toIsoDate(this.viewYear, this.viewMonth, d),
          dayNum: d,
          otherMonth: false
        });
      }
      const trailingCount = (7 - (cells.length % 7)) % 7;
      for (let t = 1; t <= trailingCount; t++) {
        const dObj = new Date(this.viewYear, this.viewMonth + 1, t);
        cells.push({
          dateStr: toIsoDate(dObj.getFullYear(), dObj.getMonth(), t),
          dayNum: t,
          otherMonth: true
        });
      }

      const cellsHtml = cells
        .map((c) => {
          const dayEvents = byDate[c.dateStr] || [];
          const classes = ['cal-day-cell'];
          if (c.otherMonth) classes.push('is-other-month');
          if (c.dateStr === today) classes.push('is-today');
          if (c.dateStr === this.selectedDate) classes.push('is-selected');

          const chipsHtml = dayEvents
            .slice(0, 3)
            .map((ev) => {
              const col = getCategoryColor(ev.category);
              return `<div class="cal-event-chip" title="${U.escapeHtml(ev.title)}" style="background: ${col.bg}; color: ${col.text}; border-color: ${col.border};">${U.escapeHtml(ev.title)}</div>`;
            })
            .join('');
          const moreHtml = dayEvents.length > 3 ? `<div class="cal-event-more">+อีก ${dayEvents.length - 3} กิจกรรม</div>` : '';

          return `
            <div class="${classes.join(' ')}" data-cal-day="${U.escapeHtml(c.dateStr)}">
              <div class="cal-day-top">
                <span class="cal-day-num">${c.dayNum}</span>
                ${c.dateStr === today ? '<span class="cal-today-tag">วันนี้</span>' : ''}
              </div>
              <div class="cal-events-list">${chipsHtml}${moreHtml}</div>
            </div>
          `;
        })
        .join('');

      // คำอธิบายสีตามประเภทกิจกรรม (คลิกเพื่อกรองตามประเภทได้)
      const legendHtml =
        `<button type="button" class="cal-legend-item ${this.filterCategory === 'all' ? 'active' : ''}" data-cal-cat="all" style="${this.filterCategory === 'all' ? 'border-color: var(--blue-600); color: var(--blue-700); background: var(--blue-50);' : ''}">ทุกประเภท</button>` +
        CFG.ACTIVITY_CATEGORIES.map((cat) => {
          const col = getCategoryColor(cat);
          const isActive = this.filterCategory === cat;
          const activeStyle = isActive
            ? `background: ${col.bg}; color: ${col.text}; border-color: ${col.dot};`
            : `border-color: var(--border);`;
          return `
            <button type="button" class="cal-legend-item ${isActive ? 'active' : ''}" data-cal-cat="${U.escapeHtml(cat)}" style="${activeStyle}">
              <span class="cal-legend-dot" style="background: ${col.dot};"></span>
              <span>${U.escapeHtml(cat)}</span>
            </button>
          `;
        }).join('');

      // นับจำนวนสำหรับปุ่มตัวกรองด้านบนปฏิทิน
      const allActivities = this._getActivities().filter(
        (a) => this.filterCategory === 'all' || a.category === this.filterCategory
      );
      const openList = allActivities.filter((a) => a.status === 'open');
      const upcomingList = allActivities.filter((a) => String(a.date || '') >= today && a.status !== 'completed');

      this.container.innerHTML = `
        <div class="cal-toolbar">
          <div class="cal-month-nav">
            <button type="button" class="btn btn-secondary btn-sm" data-cal-nav="prev">&lt; เดือนก่อน</button>
            <h2 class="cal-month-title">${U.escapeHtml(monthLabel)}</h2>
            <button type="button" class="btn btn-secondary btn-sm" data-cal-nav="next">เดือนถัดไป &gt;</button>
            <button type="button" class="btn btn-soft btn-sm" data-cal-nav="today">วันนี้</button>
          </div>

          <div class="cal-search-group">
            <label for="cal-date-search-${U.escapeHtml(this.options.mode || 'stu')}" style="font-size: 0.85rem; font-weight: 600; color: var(--text-secondary);">ค้นหาตามวันที่:</label>
            <input type="date" id="cal-date-search-${U.escapeHtml(this.options.mode || 'stu')}" class="form-control" style="width: auto; padding: 7px 10px;" value="${U.escapeHtml(this.searchDate)}" data-cal-date-input="1">
            ${this.searchDate ? '<button type="button" class="btn btn-secondary btn-sm" data-cal-clear-date="1">แสดงทั้งเดือน</button>' : ''}
          </div>
        </div>

        <div class="cal-filter-row">
          <div class="cal-mode-pills">
            <button type="button" class="cal-mode-pill ${this.filterMode === 'all' ? 'active' : ''}" data-cal-mode="all">ทั้งหมดในเดือนนี้</button>
            <button type="button" class="cal-mode-pill ${this.filterMode === 'open' ? 'active' : ''}" data-cal-mode="open">กำลังเปิดรับสมัคร (${openList.length})</button>
            <button type="button" class="cal-mode-pill ${this.filterMode === 'upcoming' ? 'active' : ''}" data-cal-mode="upcoming">กำลังจะมาถึง (${upcomingList.length})</button>
          </div>

          <div class="cal-legend">
            ${legendHtml}
          </div>
        </div>

        <div class="cal-grid-wrap">
          <div class="cal-weekdays">
            ${WEEKDAYS_TH.map((w) => `<div class="cal-weekday">${w}</div>`).join('')}
          </div>
          <div class="cal-days-grid">
            ${cellsHtml}
          </div>
        </div>
      `;

      if (this.modalDate) {
        this._renderModalContent();
      }
    }

    _bindEvents() {
      this.container.addEventListener('click', (e) => {
        const navBtn = e.target.closest('[data-cal-nav]');
        if (navBtn) {
          const dir = navBtn.dataset.calNav;
          if (dir === 'prev') {
            this.viewMonth -= 1;
            if (this.viewMonth < 0) {
              this.viewMonth = 11;
              this.viewYear -= 1;
            }
          } else if (dir === 'next') {
            this.viewMonth += 1;
            if (this.viewMonth > 11) {
              this.viewMonth = 0;
              this.viewYear += 1;
            }
          } else if (dir === 'today') {
            const now = new Date();
            this.viewYear = now.getFullYear();
            this.viewMonth = now.getMonth();
            this.selectedDate = U.todayIso();
            this.searchDate = '';
          }
          this.render();
          return;
        }

        const modeBtn = e.target.closest('[data-cal-mode]');
        if (modeBtn) {
          this.filterMode = modeBtn.dataset.calMode;
          this.render();
          return;
        }

        const catBtn = e.target.closest('[data-cal-cat]');
        if (catBtn) {
          const cat = catBtn.dataset.calCat;
          this.filterCategory = this.filterCategory === cat && cat !== 'all' ? 'all' : cat;
          this.render();
          return;
        }

        const clearDateBtn = e.target.closest('[data-cal-clear-date]');
        if (clearDateBtn) {
          this.searchDate = '';
          this.render();
          return;
        }

        const dayCell = e.target.closest('[data-cal-day]');
        if (dayCell) {
          this._jumpToDate(dayCell.dataset.calDay, true);
        }
      });

      this.container.addEventListener('change', (e) => {
        const dateInput = e.target.closest('[data-cal-date-input]');
        if (dateInput) {
          this.searchDate = dateInput.value || '';
          if (this.searchDate) {
            this._jumpToDate(this.searchDate, true);
          } else {
            this.render();
          }
        }
      });

      this.modalEl.addEventListener('click', async (e) => {
        if (e.target === this.modalEl || e.target.closest('[data-cal-close-modal]')) {
          this.modalDate = null;
          this.modalEl.classList.add('hidden');
          return;
        }

        const bannedNoticeBtn = e.target.closest('[data-cal-banned-notice]');
        if (bannedNoticeBtn) {
          const student = this.options.getCurrentStudent ? this.options.getCurrentStudent() : null;
          if (student) {
            U.showToast(U.getStudentBanMessage(student), 'error');
          }
          return;
        }

        const joinBtn = e.target.closest('[data-cal-join-act]');
        if (joinBtn && this.options.onJoinActivity) {
          await this.options.onJoinActivity(joinBtn.dataset.calJoinAct);
          return;
        }

        const cancelBtn = e.target.closest('[data-cal-cancel-rec]');
        if (cancelBtn && this.options.onCancelRecord) {
          await this.options.onCancelRecord(cancelBtn.dataset.calCancelRec);
          return;
        }

        const editBtn = e.target.closest('[data-cal-admin-edit]');
        if (editBtn && this.options.onEditActivity) {
          this.modalDate = null;
          this.modalEl.classList.add('hidden');
          this.options.onEditActivity(editBtn.dataset.calAdminEdit);
          return;
        }

        const partBtn = e.target.closest('[data-cal-admin-participants]');
        if (partBtn && this.options.onViewParticipants) {
          this.modalDate = null;
          this.modalEl.classList.add('hidden');
          this.options.onViewParticipants(partBtn.dataset.calAdminParticipants);
          return;
        }

        const addDateBtn = e.target.closest('[data-cal-admin-add-date]');
        if (addDateBtn && this.options.onAddActivityOnDate) {
          const targetDate = addDateBtn.dataset.calAdminAddDate;
          this.modalDate = null;
          this.modalEl.classList.add('hidden');
          this.options.onAddActivityOnDate(targetDate);
        }
      });
    }
  }

  global.ActivityCalendar = ActivityCalendar;
})(window);
