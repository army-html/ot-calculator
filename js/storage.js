/**
 * OT Calculator - Storage Module
 * จัดการการบันทึก/อ่านข้อมูลจาก LocalStorage
 */

const Storage = (() => {
    const KEYS = {
        SETTINGS: 'ot_calculator_settings',
        RECORDS: 'ot_calculator_records'
    };

    // --- Settings ---
    function getSettings() {
        const defaults = {
            salary: 0,
            dailyHours: 8
        };
        try {
            const stored = localStorage.getItem(KEYS.SETTINGS);
            return stored ? { ...defaults, ...JSON.parse(stored) } : defaults;
        } catch {
            return defaults;
        }
    }

    function saveSettings(settings) {
        localStorage.setItem(KEYS.SETTINGS, JSON.stringify(settings));
    }

    // --- OT Records ---
    function getRecords() {
        try {
            const stored = localStorage.getItem(KEYS.RECORDS);
            return stored ? JSON.parse(stored) : [];
        } catch {
            return [];
        }
    }

    function saveRecords(records) {
        localStorage.setItem(KEYS.RECORDS, JSON.stringify(records));
    }

    function addRecord(record) {
        const records = getRecords();
        records.push({
            id: Date.now().toString(36) + Math.random().toString(36).substr(2, 5),
            ...record,
            createdAt: new Date().toISOString()
        });
        saveRecords(records);
        return records;
    }

    function deleteRecord(id) {
        let records = getRecords();
        records = records.filter(r => r.id !== id);
        saveRecords(records);
        return records;
    }

    function clearAllData() {
        localStorage.removeItem(KEYS.SETTINGS);
        localStorage.removeItem(KEYS.RECORDS);
    }

    // Public API
    return {
        getSettings,
        saveSettings,
        getRecords,
        addRecord,
        deleteRecord,
        clearAllData
    };
})();
