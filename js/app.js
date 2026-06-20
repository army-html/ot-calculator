/**
 * OT Calculator - Main Application Logic
 * ฟังก์ชันคำนวณ + จัดการ UI + Event Handlers
 */

const App = (() => {
    // ==========================================
    // ส่วนที่ 1: ฟังก์ชันคำนวณ (Pure Logic)
    // ==========================================

    /**
     * คำนวณเรทค่าจ้างต่อชั่วโมง
     * สูตร: (เงินเดือน / 30 วัน) / ชั่วโมงทำงานปกติ
     */
    function calculateHourlyRate(salary, dailyHours) {
        if (!salary || !dailyHours || dailyHours <= 0) return 0;
        return (salary / 30) / dailyHours;
    }

    /**
     * คำนวณเงิน OT ต่อรายการ
     * สูตร: เรทต่อชั่วโมง x จำนวนชั่วโมง OT x ตัวคูณ
     */
    function calculateOTAmount(hourlyRate, hours, multiplier) {
        return hourlyRate * hours * multiplier;
    }

    /**
     * คำนวณเงิน OT ทั้งหมดจากรายการ
     */
    function calculateTotalOT(records, hourlyRate) {
        return records.reduce((total, record) => {
            return total + calculateOTAmount(hourlyRate, record.hours, record.multiplier);
        }, 0);
    }

    /**
     * จัดกลุ่มรายการ OT ตามวันที่
     */
    function groupByDate(records) {
        const grouped = {};
        records.forEach(record => {
            if (!grouped[record.date]) {
                grouped[record.date] = [];
            }
            grouped[record.date].push(record);
        });
        return grouped;
    }

    // ==========================================
    // ส่วนที่ 2: Utility Functions
    // ==========================================

    function formatCurrency(amount) {
        return '฿' + amount.toLocaleString('th-TH', {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
        });
    }

    function formatDate(dateStr) {
        const date = new Date(dateStr);
        const options = {
            year: 'numeric',
            month: 'long',
            day: 'numeric',
            weekday: 'short'
        };
        return date.toLocaleDateString('th-TH', options);
    }

    function formatShortDate(dateStr) {
        const date = new Date(dateStr);
        return date.toLocaleDateString('th-TH', {
            day: 'numeric',
            month: 'short'
        });
    }

    function getTodayStr() {
        const today = new Date();
        return today.toISOString().split('T')[0];
    }

    function getMonthStr() {
        const today = new Date();
        return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`;
    }

    function getMultiplierLabel(multiplier) {
        const labels = {
            1.5: 'วันธรรมดา',
            2: 'วันหยุด',
            3: 'วันหยุดนักขัตฤกษ์'
        };
        return labels[multiplier] || '';
    }

    function getMultiplierClass(multiplier) {
        if (multiplier === 1.5) return 'type-15';
        if (multiplier === 2) return 'type-20';
        if (multiplier === 3) return 'type-30';
        return '';
    }

    // ==========================================
    // ส่วนที่ 3: UI Rendering
    // ==========================================

    function renderDashboard(filterMonth = null) {
        const settings = Storage.getSettings();
        const records = Storage.getRecords();
        const hourlyRate = calculateHourlyRate(settings.salary, settings.dailyHours);

        // กรองตามเดือน
        let filteredRecords = records;
        if (filterMonth) {
            filteredRecords = records.filter(r => r.date.startsWith(filterMonth));
        }

        // เรียงตามวันที่ (ใหม่สุดก่อน)
        filteredRecords.sort((a, b) => new Date(b.date) - new Date(a.date));

        // คำนวณยอดรวม
        const totalAmount = calculateTotalOT(filteredRecords, hourlyRate);
        const totalHours = filteredRecords.reduce((sum, r) => sum + r.hours, 0);
        const uniqueDays = new Set(filteredRecords.map(r => r.date)).size;
        const avgPerDay = uniqueDays > 0 ? totalAmount / uniqueDays : 0;

        // อัปเดต Summary
        document.getElementById('total-amount').textContent = formatCurrency(totalAmount);
        document.getElementById('total-hours').textContent = totalHours.toFixed(1);
        document.getElementById('total-days').textContent = uniqueDays;
        document.getElementById('avg-per-day').textContent = formatCurrency(avgPerDay);

        // อัปเดตช่วงเวลา
        if (filterMonth) {
            const [year, month] = filterMonth.split('-');
            const date = new Date(year, month - 1);
            document.getElementById('summary-period').textContent =
                date.toLocaleDateString('th-TH', { year: 'numeric', month: 'long' });
        } else {
            document.getElementById('summary-period').textContent = 'ทั้งหมด';
        }

        // เรนเดอร์รายการ
        const listEl = document.getElementById('ot-list');
        const emptyEl = document.getElementById('empty-state');

        if (filteredRecords.length === 0) {
            listEl.innerHTML = '';
            listEl.appendChild(emptyEl);
            emptyEl.style.display = 'block';
            return;
        }

        emptyEl.style.display = 'none';
        listEl.innerHTML = '';

        // จัดกลุ่มตามวันที่
        const grouped = groupByDate(filteredRecords);

        Object.keys(grouped).sort((a, b) => new Date(b) - new Date(a)).forEach(date => {
            const dayRecords = grouped[date];
            const dayTotal = calculateTotalOT(dayRecords, hourlyRate);

            // สร้างวันที่ header
            const dateHeader = document.createElement('div');
            dateHeader.className = 'ot-date-header';
            dateHeader.style.cssText = 'padding: 8px 0 4px; font-size: 0.8rem; font-weight: 600; color: var(--text-secondary); display: flex; justify-content: space-between;';
            dateHeader.innerHTML = `
                <span>${formatDate(date)}</span>
                <span style="color: var(--success);">${formatCurrency(dayTotal)}</span>
            `;
            listEl.appendChild(dateHeader);

            // สร้างรายการแต่ละอัน
            dayRecords.forEach(record => {
                const amount = calculateOTAmount(hourlyRate, record.hours, record.multiplier);
                const item = document.createElement('div');
                item.className = 'ot-item';
                item.innerHTML = `
                    <div class="ot-info">
                        <div class="ot-details">
                            <span class="ot-type-badge ${getMultiplierClass(record.multiplier)}">
                                ${record.multiplier}x ${getMultiplierLabel(record.multiplier)}
                            </span>
                            <span class="ot-hours">⏱️ ${record.hours} ชม.</span>
                        </div>
                    </div>
                    <div class="ot-amount">
                        <div class="amount">${formatCurrency(amount)}</div>
                        <button class="delete-btn" data-id="${record.id}" title="ลบรายการ">
                            🗑️ ลบ
                        </button>
                    </div>
                `;
                listEl.appendChild(item);
            });
        });

        // Bind delete events
        listEl.querySelectorAll('.delete-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const id = e.currentTarget.dataset.id;
                showDeleteModal(id);
            });
        });
    }

    function renderSettings() {
        const settings = Storage.getSettings();
        document.getElementById('salary').value = settings.salary || '';
        document.getElementById('daily-hours').value = settings.dailyHours || 8;
        updateRatePreview();
    }

    function updateRatePreview() {
        const salary = parseFloat(document.getElementById('salary').value) || 0;
        const dailyHours = parseFloat(document.getElementById('daily-hours').value) || 8;
        const hourlyRate = calculateHourlyRate(salary, dailyHours);

        document.getElementById('hourly-rate').textContent =
            salary > 0 ? formatCurrency(hourlyRate) : '-';
        document.getElementById('rate-15').textContent =
            salary > 0 ? formatCurrency(hourlyRate * 1.5) : '-';
        document.getElementById('rate-20').textContent =
            salary > 0 ? formatCurrency(hourlyRate * 2) : '-';
        document.getElementById('rate-30').textContent =
            salary > 0 ? formatCurrency(hourlyRate * 3) : '-';
    }

    function updatePreview() {
        const settings = Storage.getSettings();
        const hourlyRate = calculateHourlyRate(settings.salary, settings.dailyHours);
        const hours = parseFloat(document.getElementById('ot-hours').value) || 0;
        const multiplier = parseFloat(document.querySelector('input[name="ot-type"]:checked')?.value || 1.5);

        const amount = calculateOTAmount(hourlyRate, hours, multiplier);
        document.getElementById('preview-amount').textContent = formatCurrency(amount);
    }

    // ==========================================
    // ส่วนที่ 4: Toast & Modal
    // ==========================================

    function showToast(message, icon = '✅') {
        const toast = document.getElementById('toast');
        document.getElementById('toast-icon').textContent = icon;
        document.getElementById('toast-message').textContent = message;
        toast.classList.add('show');
        setTimeout(() => toast.classList.remove('show'), 2500);
    }

    let deleteTargetId = null;

    function showDeleteModal(id) {
        deleteTargetId = id;
        document.getElementById('delete-modal').classList.add('show');
    }

    function hideDeleteModal() {
        deleteTargetId = null;
        document.getElementById('delete-modal').classList.remove('show');
    }

    // ==========================================
    // ส่วนที่ 5: Event Handlers & Init
    // ==========================================

    function initTabs() {
        document.querySelectorAll('.tab-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                // Update buttons
                document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');

                // Update content
                const tabId = btn.dataset.tab;
                document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
                document.getElementById(tabId).classList.add('active');

                // Refresh data
                if (tabId === 'dashboard') {
                    renderDashboard();
                } else if (tabId === 'settings') {
                    renderSettings();
                }
            });
        });
    }

    function initSettingsForm() {
        const form = document.getElementById('settings-form');
        const salaryInput = document.getElementById('salary');
        const hoursInput = document.getElementById('daily-hours');

        // Live preview เมื่อพิมพ์
        salaryInput.addEventListener('input', updateRatePreview);
        hoursInput.addEventListener('input', updateRatePreview);

        form.addEventListener('submit', (e) => {
            e.preventDefault();
            const salary = parseFloat(salaryInput.value) || 0;
            const dailyHours = parseFloat(hoursInput.value) || 8;

            Storage.saveSettings({ salary, dailyHours });
            showToast('บันทึกการตั้งค่าสำเร็จ! ✅');
        });
    }

    function initOTForm() {
        const form = document.getElementById('ot-form');
        const dateInput = document.getElementById('ot-date');
        const hoursInput = document.getElementById('ot-hours');

        // ตั้งค่าวันที่เป็นวันนี้
        dateInput.value = getTodayStr();

        // Live preview
        hoursInput.addEventListener('input', updatePreview);
        document.querySelectorAll('input[name="ot-type"]').forEach(radio => {
            radio.addEventListener('change', updatePreview);
        });

        form.addEventListener('submit', (e) => {
            e.preventDefault();

            const settings = Storage.getSettings();
            if (!settings.salary || settings.salary <= 0) {
                showToast('กรุณาตั้งค่าเงินเดือนก่อน ⚠️', '⚠️');
                // เปลี่ยนไปแท็บตั้งค่า
                document.querySelector('[data-tab="settings"]').click();
                return;
            }

            const record = {
                date: dateInput.value,
                hours: parseFloat(hoursInput.value),
                multiplier: parseFloat(document.querySelector('input[name="ot-type"]:checked').value)
            };

            Storage.addRecord(record);
            showToast('บันทึก OT สำเร็จ! 💾');

            // รีเซ็ตฟอร์ม
            hoursInput.value = '';
            document.getElementById('preview-amount').textContent = '฿0.00';
        });
    }

    function initFilters() {
        const filterInput = document.getElementById('filter-month');
        const clearBtn = document.getElementById('clear-filter');

        // ตั้งค่าเดือนปัจจุบัน
        filterInput.value = getMonthStr();

        filterInput.addEventListener('change', () => {
            const month = filterInput.value;
            renderDashboard(month || null);
        });

        clearBtn.addEventListener('click', () => {
            filterInput.value = '';
            renderDashboard();
        });
    }

    function initDeleteModal() {
        document.getElementById('cancel-delete').addEventListener('click', hideDeleteModal);
        document.getElementById('confirm-delete').addEventListener('click', () => {
            if (deleteTargetId) {
                Storage.deleteRecord(deleteTargetId);
                showToast('ลบรายการแล้ว 🗑️', '🗑️');
                renderDashboard();
            }
            hideDeleteModal();
        });

        // ปิด modal เมื่อคลิกข้างนอก
        document.getElementById('delete-modal').addEventListener('click', (e) => {
            if (e.target.id === 'delete-modal') hideDeleteModal();
        });
    }

    function initClearAll() {
        document.getElementById('clear-all-data').addEventListener('click', () => {
            if (confirm('⚠️ คุณแน่ใจหรือไม่? ข้อมูลทั้งหมดจะถูกลบและไม่สามารถกู้คืนได้!')) {
                Storage.clearAllData();
                showToast('ลบข้อมูลทั้งหมดแล้ว 🗑️', '🗑️');
                renderDashboard();
                renderSettings();
            }
        });
    }

    // ==========================================
    // ส่วนที่ 6: Bootstrap
    // ==========================================

    function init() {
        initTabs();
        initSettingsForm();
        initOTForm();
        initFilters();
        initDeleteModal();
        initClearAll();

        // เรนเดอร์ครั้งแรก
        renderDashboard();
        renderSettings();

        console.log('🚀 OT Calculator initialized!');
    }

    // เริ่มต้นเมื่อ DOM พร้อม
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }

    // Public API (สำหรับ debug ผ่าน console)
    return {
        calculateHourlyRate,
        calculateOTAmount,
        calculateTotalOT
    };
})();
