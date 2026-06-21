/**
 * OT Calculator - Main Application Logic v2.0
 * ฟังก์ชันคำนวณ + จัดการ UI + Charts + Export + Dark Mode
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

    /**
     * จัดกลุ่มรายการ OT ตามเดือน
     */
    function groupByMonth(records) {
        const grouped = {};
        records.forEach(record => {
            const month = record.date.substring(0, 7); // YYYY-MM
            if (!grouped[month]) {
                grouped[month] = [];
            }
            grouped[month].push(record);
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

    function formatMonth(monthStr) {
        const [year, month] = monthStr.split('-');
        const date = new Date(year, month - 1);
        return date.toLocaleDateString('th-TH', { year: 'numeric', month: 'long' });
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
    // ส่วนที่ 3: Charts
    // ==========================================

    let barChart = null;
    let doughnutChart = null;
    let lineChart = null;

    function renderCharts() {
        const settings = Storage.getSettings();
        const records = Storage.getRecords();
        const hourlyRate = calculateHourlyRate(settings.salary, settings.dailyHours);

        // ทำลายกราฟเก่า
        if (barChart) barChart.destroy();
        if (doughnutChart) doughnutChart.destroy();
        if (lineChart) lineChart.destroy();

        // --- Bar Chart: เงิน OT รายเดือน ---
        const monthlyGrouped = groupByMonth(records);
        const sortedMonths = Object.keys(monthlyGrouped).sort();
        const last6Months = sortedMonths.slice(-6);

        const barLabels = last6Months.map(m => formatMonth(m).replace(' ', ' '));
        const barData = last6Months.map(month => {
            return calculateTotalOT(monthlyGrouped[month], hourlyRate);
        });

        const barCtx = document.getElementById('barChart');
        if (barCtx) {
            barChart = new Chart(barCtx, {
                type: 'bar',
                data: {
                    labels: barLabels.length ? barLabels : ['ไม่มีข้อมูล'],
                    datasets: [{
                        label: 'เงิน OT (บาท)',
                        data: barData.length ? barData : [0],
                        backgroundColor: 'rgba(99, 102, 241, 0.7)',
                        borderColor: 'rgba(99, 102, 241, 1)',
                        borderWidth: 1,
                        borderRadius: 8
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                        legend: { display: false }
                    },
                    scales: {
                        y: {
                            beginAtZero: true,
                            ticks: {
                                callback: value => '฿' + value.toLocaleString()
                            }
                        }
                    }
                }
            });
        }

        // --- Doughnut Chart: สัดส่วนประเภท OT ---
        const type15 = records.filter(r => r.multiplier === 1.5);
        const type20 = records.filter(r => r.multiplier === 2);
        const type30 = records.filter(r => r.multiplier === 3);

        const doughnutCtx = document.getElementById('doughnutChart');
        if (doughnutCtx) {
            doughnutChart = new Chart(doughnutCtx, {
                type: 'doughnut',
                data: {
                    labels: ['1.5x วันธรรมดา', '2x วันหยุด', '3x วันหยุดนักขัตฤกษ์'],
                    datasets: [{
                        data: [
                            type15.reduce((s, r) => s + r.hours, 0),
                            type20.reduce((s, r) => s + r.hours, 0),
                            type30.reduce((s, r) => s + r.hours, 0)
                        ],
                        backgroundColor: [
                            'rgba(59, 130, 246, 0.8)',
                            'rgba(245, 158, 11, 0.8)',
                            'rgba(219, 39, 119, 0.8)'
                        ],
                        borderWidth: 0
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                        legend: {
                            position: 'bottom',
                            labels: { padding: 15 }
                        }
                    }
                }
            });
        }

        // --- Line Chart: ชั่วโมง OT รายเดือน ---
        const lineData = last6Months.map(month => {
            return monthlyGrouped[month].reduce((sum, r) => sum + r.hours, 0);
        });

        const lineCtx = document.getElementById('lineChart');
        if (lineCtx) {
            lineChart = new Chart(lineCtx, {
                type: 'line',
                data: {
                    labels: barLabels.length ? barLabels : ['ไม่มีข้อมูล'],
                    datasets: [{
                        label: 'ชั่วโมง OT',
                        data: lineData.length ? lineData : [0],
                        borderColor: 'rgba(16, 185, 129, 1)',
                        backgroundColor: 'rgba(16, 185, 129, 0.1)',
                        fill: true,
                        tension: 0.4,
                        pointRadius: 5,
                        pointBackgroundColor: 'rgba(16, 185, 129, 1)'
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                        legend: { display: false }
                    },
                    scales: {
                        y: {
                            beginAtZero: true,
                            ticks: {
                                callback: value => value + ' ชม.'
                            }
                        }
                    }
                }
            });
        }
    }

    // ==========================================
    // ส่วนที่ 4: Export Functions
    // ==========================================

    /**
     * Export เป็นไฟล์ Excel (.xlsx) โดยใช้ SheetJS
     */
    function exportExcel() {
        const settings = Storage.getSettings();
        const records = Storage.getRecords();
        const hourlyRate = calculateHourlyRate(settings.salary, settings.dailyHours);

        if (records.length === 0) {
            showToast('ไม่มีข้อมูลให้ Export ⚠️', '⚠️');
            return;
        }

        // สร้างข้อมูลสำหรับ Excel
        const excelData = [];

        // Header
        excelData.push(['รายงานค่าล่วงเวลา (OT)']);
        excelData.push(['วันที่ออกรายงาน:', formatDate(getTodayStr())]);
        excelData.push(['เงินเดือน:', settings.salary]);
        excelData.push([]);

        // Table Header
        excelData.push(['วันที่', 'ประเภท', 'ตัวคูณ', 'ชั่วโมง', 'หมายเหตุ', 'เงิน OT (บาท)']);

        // Data
        records.sort((a, b) => new Date(a.date) - new Date(b.date)).forEach(r => {
            const amount = calculateOTAmount(hourlyRate, r.hours, r.multiplier);
            excelData.push([
                formatDate(r.date),
                getMultiplierLabel(r.multiplier),
                r.multiplier,
                r.hours,
                r.note || '',
                amount
            ]);
        });

        // Summary
        const totalOT = calculateTotalOT(records, hourlyRate);
        const totalHours = records.reduce((s, r) => s + r.hours, 0);
        excelData.push([]);
        excelData.push(['รวม OT', '', '', totalHours, '', totalOT]);
        excelData.push(['เงินเดือน', '', '', '', '', settings.salary]);
        excelData.push(['รวมทั้งหมด', '', '', '', '', settings.salary + totalOT]);

        // สร้างไฟล์ Excel (ใช้ CSV format ที่เปิดได้ใน Excel)
        let csv = '﻿'; // BOM for UTF-8
        excelData.forEach(row => {
            csv += row.map(cell => {
                const str = String(cell);
                if (str.includes(',') || str.includes('"') || str.includes('\n')) {
                    return '"' + str.replace(/"/g, '""') + '"';
                }
                return str;
            }).join(',') + '\n';
        });

        const blob = new Blob([csv], { type: 'application/vnd.ms-excel;charset=utf-8;' });
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = `OT_Report_${getTodayStr()}.xls`;
        link.click();

        showToast('Export Excel สำเร็จ! 📗', '📗');
    }

    /**
     * Export ไป Google Sheets ผ่าน Google Apps Script
     */
    async function exportToGoogleSheets() {
        const settings = Storage.getSettings();
        const records = Storage.getRecords();
        const hourlyRate = calculateHourlyRate(settings.salary, settings.dailyHours);

        if (records.length === 0) {
            showToast('ไม่มีข้อมูลให้ Export ⚠️', '⚠️');
            return;
        }

        const sheetsUrl = localStorage.getItem('ot_sheets_url');
        if (!sheetsUrl) {
            showToast('กรุณาตั้งค่า Google Apps Script URL ก่อน ⚠️', '⚠️');
            // เลื่อนไปที่ input
            document.getElementById('sheets-url').focus();
            return;
        }

        // เตรียมข้อมูล
        const data = {
            records: records.map(r => ({
                date: r.date,
                type: getMultiplierLabel(r.multiplier),
                multiplier: r.multiplier,
                hours: r.hours,
                note: r.note || '',
                amount: calculateOTAmount(hourlyRate, r.hours, r.multiplier)
            }))
        };

        try {
            showToast('กำลังส่งข้อมูล... ⏳', '⏳');

            const response = await fetch(sheetsUrl, {
                method: 'POST',
                mode: 'no-cors',
                headers: { 'Content-Type': 'text/plain' },
                body: JSON.stringify(data)
            });

            showToast(`ส่งข้อมูล ${records.length} รายการไป Google Sheets แล้ว! 📊`, '📊');

        } catch (error) {
            console.error('Export error:', error);
            showToast('เกิดข้อผิดพลาด กรุณาตรวจสอบ URL ⚠️', '⚠️');
        }
    }

    function exportCSV() {
        const settings = Storage.getSettings();
        const records = Storage.getRecords();
        const hourlyRate = calculateHourlyRate(settings.salary, settings.dailyHours);

        if (records.length === 0) {
            showToast('ไม่มีข้อมูลให้ Export ⚠️', '⚠️');
            return;
        }

        let csv = '﻿'; // BOM for UTF-8
        csv += 'วันที่,ประเภท,ตัวคูณ,ชั่วโมง,หมายเหตุ,เงิน OT (บาท)\n';

        records.sort((a, b) => new Date(a.date) - new Date(b.date)).forEach(r => {
            const amount = calculateOTAmount(hourlyRate, r.hours, r.multiplier);
            csv += `${r.date},${getMultiplierLabel(r.multiplier)},${r.multiplier},${r.hours},"${r.note || ''}",${amount.toFixed(2)}\n`;
        });

        const total = calculateTotalOT(records, hourlyRate);
        csv += `\nรวมทั้งหมด,,,,,${total.toFixed(2)}\n`;

        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = `OT_Report_${getTodayStr()}.csv`;
        link.click();

        showToast('Export CSV สำเร็จ! 📄', '📄');
    }

    function exportPDF() {
        const settings = Storage.getSettings();
        const records = Storage.getRecords();
        const hourlyRate = calculateHourlyRate(settings.salary, settings.dailyHours);

        if (records.length === 0) {
            showToast('ไม่มีข้อมูลให้ Export ⚠️', '⚠️');
            return;
        }

        const totalOT = calculateTotalOT(records, hourlyRate);
        const grandTotal = settings.salary + totalOT;

        let html = `
        <!DOCTYPE html>
        <html><head><meta charset="utf-8">
        <title>รายงาน OT</title>
        <style>
            body { font-family: 'Sarabun', sans-serif; padding: 20px; }
            h1 { text-align: center; }
            table { width: 100%; border-collapse: collapse; margin: 20px 0; }
            th, td { border: 1px solid #ddd; padding: 8px; text-align: left; }
            th { background: #6366f1; color: white; }
            .total { font-weight: bold; background: #f0fdf4; }
            .summary { margin-top: 20px; padding: 15px; background: #f8fafc; border-radius: 8px; }
        </style></head><body>
        <h1>📊 รายงานค่าล่วงเวลา (OT)</h1>
        <p>วันที่ออกรายงาน: ${formatDate(getTodayStr())}</p>
        <table>
            <tr><th>วันที่</th><th>ประเภท</th><th>ชั่วโมง</th><th>หมายเหตุ</th><th>เงิน OT</th></tr>`;

        records.sort((a, b) => new Date(a.date) - new Date(b.date)).forEach(r => {
            const amount = calculateOTAmount(hourlyRate, r.hours, r.multiplier);
            html += `<tr>
                <td>${formatDate(r.date)}</td>
                <td>${getMultiplierLabel(r.multiplier)} (${r.multiplier}x)</td>
                <td>${r.hours}</td>
                <td>${r.note || '-'}</td>
                <td>฿${amount.toFixed(2)}</td>
            </tr>`;
        });

        html += `
            <tr class="total"><td colspan="4">รวม OT</td><td>฿${totalOT.toFixed(2)}</td></tr>
        </table>
        <div class="summary">
            <p><strong>เงินเดือน:</strong> ฿${settings.salary.toLocaleString()}</p>
            <p><strong>ค่า OT รวม:</strong> ฿${totalOT.toFixed(2)}</p>
            <p><strong>รวมทั้งหมด:</strong> ฿${grandTotal.toFixed(2)}</p>
        </div>
        </body></html>`;

        const printWindow = window.open('', '_blank');
        printWindow.document.write(html);
        printWindow.document.close();
        setTimeout(() => printWindow.print(), 500);

        showToast('เปิดหน้า Print แล้ว 📑', '📑');
    }

    function copySummary() {
        const settings = Storage.getSettings();
        const records = Storage.getRecords();
        const hourlyRate = calculateHourlyRate(settings.salary, settings.dailyHours);

        if (records.length === 0) {
            showToast('ไม่มีข้อมูลให้คัดลอก ⚠️', '⚠️');
            return;
        }

        const totalOT = calculateTotalOT(records, hourlyRate);
        const totalHours = records.reduce((s, r) => s + r.hours, 0);
        const grandTotal = settings.salary + totalOT;

        const text = `📊 สรุปค่า OT
💰 เงินเดือน: ฿${settings.salary.toLocaleString()}
📈 ค่า OT รวม: ฿${totalOT.toFixed(2)}
⏱️ ชั่วโมง OT: ${totalHours} ชม.
💰 รวมทั้งหมด: ฿${grandTotal.toFixed(2)}
📅 จำนวนรายการ: ${records.length} รายการ`;

        navigator.clipboard.writeText(text).then(() => {
            showToast('คัดลอกสำเร็จ! 📋', '📋');
        }).catch(() => {
            showToast('ไม่สามารถคัดลอกได้ ⚠️', '⚠️');
        });
    }

    // ==========================================
    // ส่วนที่ 5: UI Rendering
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

        // อัปเดต Salary Summary
        document.getElementById('summary-salary').textContent = formatCurrency(settings.salary);
        document.getElementById('summary-ot').textContent = formatCurrency(totalAmount);
        document.getElementById('summary-grand-total').textContent = formatCurrency(settings.salary + totalAmount);

        // อัปเดตช่วงเวลา
        if (filterMonth) {
            document.getElementById('summary-period').textContent = formatMonth(filterMonth);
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
                        ${record.note ? `<div class="ot-note">📝 ${record.note}</div>` : ''}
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
    // ส่วนที่ 6: Dark Mode
    // ==========================================

    function initTheme() {
        const theme = Storage.getTheme();
        document.documentElement.setAttribute('data-theme', theme);
        updateThemeIcon(theme);
    }

    function toggleTheme() {
        const current = Storage.getTheme();
        const next = current === 'light' ? 'dark' : 'light';
        document.documentElement.setAttribute('data-theme', next);
        Storage.saveTheme(next);
        updateThemeIcon(next);
    }

    function updateThemeIcon(theme) {
        const btn = document.getElementById('theme-toggle');
        if (btn) {
            btn.textContent = theme === 'light' ? '🌙' : '☀️';
        }
    }

    // ==========================================
    // ส่วนที่ 7: Toast & Modal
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
    // ส่วนที่ 8: PWA
    // ==========================================

    let deferredPrompt = null;

    function initPWA() {
        window.addEventListener('beforeinstallprompt', (e) => {
            e.preventDefault();
            deferredPrompt = true;
            const banner = document.getElementById('pwa-banner');
            if (banner) banner.classList.add('show');
        });

        document.getElementById('pwa-install-btn')?.addEventListener('click', () => {
            if (deferredPrompt) {
                deferredPrompt.prompt();
                deferredPrompt = false;
            }
            document.getElementById('pwa-banner')?.classList.remove('show');
        });

        document.getElementById('pwa-close-btn')?.addEventListener('click', () => {
            document.getElementById('pwa-banner')?.classList.remove('show');
        });
    }

    // ==========================================
    // ส่วนที่ 9: Event Handlers & Init
    // ==========================================

    function initTabs() {
        document.querySelectorAll('.tab-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');

                const tabId = btn.dataset.tab;
                document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
                document.getElementById(tabId).classList.add('active');

                if (tabId === 'dashboard') {
                    renderDashboard();
                } else if (tabId === 'charts') {
                    renderCharts();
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

        dateInput.value = getTodayStr();

        hoursInput.addEventListener('input', updatePreview);
        document.querySelectorAll('input[name="ot-type"]').forEach(radio => {
            radio.addEventListener('change', updatePreview);
        });

        form.addEventListener('submit', (e) => {
            e.preventDefault();

            const settings = Storage.getSettings();
            if (!settings.salary || settings.salary <= 0) {
                showToast('กรุณาตั้งค่าเงินเดือนก่อน ⚠️', '⚠️');
                document.querySelector('[data-tab="settings"]').click();
                return;
            }

            const record = {
                date: dateInput.value,
                hours: parseFloat(hoursInput.value),
                multiplier: parseFloat(document.querySelector('input[name="ot-type"]:checked').value),
                note: document.getElementById('ot-note').value.trim()
            };

            Storage.addRecord(record);
            showToast('บันทึก OT สำเร็จ! 💾');

            hoursInput.value = '';
            document.getElementById('ot-note').value = '';
            document.getElementById('preview-amount').textContent = '฿0.00';
        });
    }

    function initFilters() {
        const filterInput = document.getElementById('filter-month');
        const clearBtn = document.getElementById('clear-filter');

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

    function initExport() {
        document.getElementById('export-csv').addEventListener('click', exportCSV);
        document.getElementById('export-excel').addEventListener('click', exportExcel);
        document.getElementById('export-pdf').addEventListener('click', exportPDF);
        document.getElementById('copy-summary').addEventListener('click', copySummary);

        // Google Sheets
        document.getElementById('export-sheets').addEventListener('click', exportToGoogleSheets);
        document.getElementById('save-sheets-url').addEventListener('click', () => {
            const url = document.getElementById('sheets-url').value.trim();
            if (url) {
                localStorage.setItem('ot_sheets_url', url);
                showToast('บันทึก URL สำเร็จ! ✅');
            }
        });

        // โหลด URL ที่เคยบันทึกไว้
        const savedUrl = localStorage.getItem('ot_sheets_url');
        if (savedUrl) {
            document.getElementById('sheets-url').value = savedUrl;
        }
    }

    // ==========================================
    // ส่วนที่ 10: Bootstrap
    // ==========================================

    function init() {
        initTheme();
        initTabs();
        initSettingsForm();
        initOTForm();
        initFilters();
        initDeleteModal();
        initClearAll();
        initExport();
        initPWA();

        renderDashboard();
        renderSettings();

        console.log('🚀 OT Calculator v2.0 initialized!');
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }

    return {
        calculateHourlyRate,
        calculateOTAmount,
        calculateTotalOT
    };
})();
