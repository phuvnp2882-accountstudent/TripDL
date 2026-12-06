const dayList = document.getElementById("day-list");
const excelInput = document.getElementById("excel-file-input");

function formatDateShort(date) {
    const day = String(date.getDate()).padStart(2, "0");
    const month = String(date.getMonth() + 1).padStart(2, "0");
    return `${day}/${month}`;
}

function toDateStr(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, "0");
    const d = String(date.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
}

function getTripDayList() {
    const list = [];
    const start = new Date(START_DATE + "T12:00:00");
    for (let i = 0; i < TOTAL_DAYS; i++) {
        const d = new Date(start);
        d.setDate(start.getDate() + i);
        list.push({
            index: i + 1,
            dateStr: toDateStr(d),
            shortLabel: formatDateShort(d)
        });
    }
    return list;
}

function renderDays() {
    dayList.innerHTML = "";
    const days = getTripDayList();

    days.forEach((day) => {
        const savedActivities = JSON.parse(localStorage.getItem(`timeline_${day.dateStr}`) || "[]");

        const dayButton = document.createElement("button");
        dayButton.type = "button";
        dayButton.className = "day-card";

        dayButton.innerHTML = `
            <div class="day-number">${day.index}</div>

            <div class="day-content">
                <strong>${day.shortLabel}</strong>
                <small>${savedActivities.length} hoạt động</small>
            </div>

            <div class="day-arrow">›</div>
        `;

        dayButton.addEventListener("click", () => {
            window.location.href =
                `/timeline/day/${day.index}?start=${START_DATE}&end=${END_DATE}`;
        });

        dayList.appendChild(dayButton);
    });
}

/* =========================================================
   NHẬP LỊCH TRÌNH TỪ FILE EXCEL
   ========================================================= */

function triggerExcelImport() {
    if (!excelInput) return;
    excelInput.value = "";
    excelInput.click();
}

// Chuẩn hóa giá trị giờ từ Excel (số thập phân 0.3125 hoặc chuỗi "7:30", "07h30", "07:30:00") -> "HH:MM"
function normalizeExcelTime(val) {
    if (val === null || val === undefined || val === "") return "";

    if (typeof val === "number") {
        const totalMinutes = Math.round((val % 1) * 24 * 60);
        const hh = String(Math.floor(totalMinutes / 60) % 24).padStart(2, "0");
        const mm = String(totalMinutes % 60).padStart(2, "0");
        return `${hh}:${mm}`;
    }

    const str = String(val).trim().replace(/[hH]/g, ":");
    const match = str.match(/^(\d{1,2}):(\d{1,2})/);
    if (!match) return "";

    const hh = Number(match[1]);
    const mm = Number(match[2]);
    if (hh > 23 || mm > 59) return "";

    return `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;
}

// Đọc 1 sheet thành danh sách hoạt động { start, end, location, mapLink }
function parseSheetActivities(worksheet) {
    const rows = XLSX.utils.sheet_to_json(worksheet, { header: 1, defval: "" });
    const activities = [];

    rows.forEach((row, idx) => {
        if (!Array.isArray(row) || row.length < 3) return;

        const start = normalizeExcelTime(row[0]);
        const end = normalizeExcelTime(row[1]);
        const location = String(row[2] || "").trim();
        const rawLink = String(row[3] || "").trim();

        // Bỏ qua dòng tiêu đề ("Bắt đầu", "Kết thúc", "Hoạt động", "Link Map") hoặc dòng trống
        if (idx === 0 && !start && !end) return;
        if (!start || !location) return;

        const mapLink = rawLink
            ? (/^https?:\/\//i.test(rawLink) ? rawLink : `https://${rawLink}`)
            : "";

        activities.push({
            start,
            end: end || start,
            location,
            mapLink
        });
    });

    return activities;
}

// Khớp tên sheet ("Ngày 1", "Day 2", "20/02", "20-02") với ngày trong chuyến đi
function matchSheetToDay(sheetName, days) {
    const clean = sheetName.trim().toLowerCase();

    // Khớp theo DD/MM hoặc DD-MM
    const dateMatch = clean.match(/(\d{1,2})[\/\-](\d{1,2})/);
    if (dateMatch) {
        const label = `${String(dateMatch[1]).padStart(2, "0")}/${String(dateMatch[2]).padStart(2, "0")}`;
        const found = days.find(d => d.shortLabel === label);
        if (found) return found;
    }

    // Khớp theo số thứ tự ngày ("Ngày 1", "Day 1", "1")
    const numMatch = clean.match(/(?:ngày|ngay|day)?\s*(\d+)/);
    if (numMatch) {
        const idx = Number(numMatch[1]);
        const found = days.find(d => d.index === idx);
        if (found) return found;
    }

    return null;
}

function saveImportedActivities(dateStr, newItems, replaceExisting = false) {
    const key = `timeline_${dateStr}`;
    const existing = replaceExisting ? [] : JSON.parse(localStorage.getItem(key) || "[]");
    const merged = [...existing, ...newItems].sort((a, b) => a.start.localeCompare(b.start));
    localStorage.setItem(key, JSON.stringify(merged));
}

// Pop-up chọn ngày khi file Excel chỉ có 1 sheet chung
function askTargetDay(days, itemCount) {
    return new Promise((resolve) => {
        const backdrop = document.createElement("div");
        backdrop.className = "modal-backdrop";

        const optionsHtml = days
            .map(d => `<option value="${d.dateStr}">Ngày ${d.index} (${d.shortLabel})</option>`)
            .join("");

        backdrop.innerHTML = `
            <div class="modal-card">
                <div class="modal-badge info">📥</div>
                <h3 class="modal-title">Chọn ngày nhập lịch trình</h3>
                <p class="modal-message">Đã đọc được <strong>${itemCount}</strong> hoạt động từ file Excel. Bạn muốn thêm vào ngày nào?</p>
                <div style="margin-bottom: 14px; text-align: left;">
                    <select id="import-day-select" class="form-select">${optionsHtml}</select>
                </div>
                <label style="display:flex; align-items:center; justify-content:center; gap:8px; font-size:13px; color:#5c6b62; margin-bottom:18px; cursor:pointer;">
                    <input type="checkbox" id="import-replace-chk"> Ghi đè lịch trình cũ của ngày này
                </label>
                <div class="modal-actions">
                    <button type="button" class="modal-btn modal-btn--ghost" id="imp-cancel">Hủy</button>
                    <button type="button" class="modal-btn modal-btn--primary" id="imp-ok">Nhập lịch trình</button>
                </div>
            </div>
        `;

        document.body.appendChild(backdrop);

        backdrop.querySelector("#imp-cancel").addEventListener("click", () => {
            backdrop.remove();
            resolve(null);
        });

        backdrop.querySelector("#imp-ok").addEventListener("click", () => {
            const dateStr = backdrop.querySelector("#import-day-select").value;
            const replace = backdrop.querySelector("#import-replace-chk").checked;
            backdrop.remove();
            resolve({ dateStr, replace });
        });
    });
}

if (excelInput) {
    excelInput.addEventListener("change", async (e) => {
        const file = e.target.files[0];
        if (!file) return;

        try {
            if (typeof XLSX === "undefined") {
                alert("Thư viện đọc Excel đang tải hoặc chưa có mạng, vui lòng thử lại.");
                return;
            }

            const buffer = await file.arrayBuffer();
            const workbook = XLSX.read(buffer, { type: "array" });
            const days = getTripDayList();

            if (!days.length) {
                alert("Vui lòng chọn ngày đi và ngày về trên trang Lịch trước.");
                return;
            }

            // Trường hợp 1: File Excel có nhiều sheet khớp theo tên từng ngày (VD: "Ngày 1", "20/02"...)
            let matchedSheets = 0;
            let totalImported = 0;

            if (workbook.SheetNames.length > 1) {
                workbook.SheetNames.forEach((name) => {
                    const targetDay = matchSheetToDay(name, days);
                    if (!targetDay) return;
                    const items = parseSheetActivities(workbook.Sheets[name]);
                    if (items.length > 0) {
                        saveImportedActivities(targetDay.dateStr, items, false);
                        matchedSheets++;
                        totalImported += items.length;
                    }
                });
            }

            if (matchedSheets > 0) {
                renderDays();
                if (typeof showModal === "function") {
                    await showModal({
                        icon: "✅",
                        variant: "info",
                        title: "Nhập Excel thành công",
                        message: `Đã thêm ${totalImported} hoạt động vào ${matchedSheets} ngày tương ứng.`,
                        buttons: [{ text: "Tuyệt vời", value: true, variant: "primary" }]
                    });
                } else {
                    alert(`Đã thêm ${totalImported} hoạt động vào ${matchedSheets} ngày.`);
                }
                return;
            }

            // Trường hợp 2: Đọc sheet đầu tiên và hỏi người dùng muốn đổ vào ngày nào
            const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
            const activities = parseSheetActivities(firstSheet);

            if (activities.length === 0) {
                if (typeof showModal === "function") {
                    await showModal({
                        icon: "⚠️",
                        variant: "warning",
                        title: "Không tìm thấy dữ liệu hợp lệ",
                        message: "File Excel cần có 3 cột theo thứ tự:\nCột A: Bắt đầu (VD: 07:30)\nCột B: Kết thúc (VD: 09:00)\nCột C: Hoạt động",
                        buttons: [{ text: "Đã hiểu", value: true, variant: "primary" }]
                    });
                } else {
                    alert("Không đọc được hoạt động nào. Kiểm tra lại 3 cột: Bắt đầu | Kết thúc | Hoạt động.");
                }
                return;
            }

            const choice = await askTargetDay(days, activities.length);
            if (!choice) return;

            saveImportedActivities(choice.dateStr, activities, choice.replace);
            renderDays();

            if (typeof showModal === "function") {
                await showModal({
                    icon: "✅",
                    variant: "info",
                    title: "Nhập Excel thành công",
                    message: `Đã thêm ${activities.length} hoạt động vào lịch trình!`,
                    buttons: [{ text: "Xem ngay", value: true, variant: "primary" }]
                });
            }
        } catch (err) {
            console.error(err);
            alert("Có lỗi khi đọc file Excel. Vui lòng kiểm tra lại định dạng file (.xlsx, .xls, .csv).");
        }
    });
}

renderDays();