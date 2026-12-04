const calendar = document.getElementById("calendar-days");
const calendarCard = document.querySelector(".calendar-card");
const lockBtn = document.getElementById("calendar-lock-btn");
const lockIcon = document.getElementById("lock-icon");
const lockText = document.getElementById("lock-text");

const modalBackdrop = document.getElementById("app-modal-backdrop");
const modalBadge = document.getElementById("modal-badge");
const modalTitle = document.getElementById("modal-title");
const modalMessage = document.getElementById("modal-message");
const modalActions = document.getElementById("modal-actions");

let startDate = localStorage.getItem("startDate") || "";
let endDate = localStorage.getItem("endDate") || "";
let calendarLocked = localStorage.getItem("calendarLocked") === "true";

if (startDate && endDate && localStorage.getItem("calendarLocked") === null) {
    calendarLocked = true;
    localStorage.setItem("calendarLocked", "true");
}

function showModal({
    icon = "⚠️",
    variant = "warning", // "warning" | "info" | "danger"
    title = "Thông báo",
    message = "",
    buttons = [{ text: "Đã hiểu", value: true, variant: "primary" }]
}) {
    return new Promise((resolve) => {
        if (!modalBackdrop || !modalTitle || !modalMessage || !modalActions) {
            resolve(true);
            return;
        }

        modalBadge.textContent = icon;
        modalBadge.className = `modal-badge ${variant === "warning" ? "" : variant}`;
        modalTitle.textContent = title;
        modalMessage.textContent = message;
        modalActions.innerHTML = "";

        let closed = false;
        const finish = (val) => {
            if (closed) return;
            closed = true;
            modalBackdrop.hidden = true;
            document.removeEventListener("keydown", onKeyDown);
            resolve(val);
        };

        buttons.forEach((btnCfg) => {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = `modal-btn modal-btn--${btnCfg.variant || "primary"}`;
            btn.textContent = btnCfg.text;
            btn.addEventListener("click", () => finish(btnCfg.value));
            modalActions.appendChild(btn);
        });

        const onKeyDown = (e) => {
            if (e.key === "Escape") {
                const cancelBtn = buttons.find((b) => b.value === false);
                finish(cancelBtn ? false : true);
            }
        };

        modalBackdrop.onclick = (e) => {
            if (e.target === modalBackdrop) {
                const cancelBtn = buttons.find((b) => b.value === false);
                finish(cancelBtn ? false : true);
            }
        };

        document.addEventListener("keydown", onKeyDown);
        modalBackdrop.hidden = false;
    });
}

function formatDate(date) {
    const day = String(date.getDate()).padStart(2, "0");
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const year = date.getFullYear();

    return `${day}/${month}/${year}`;
}

function toDateString(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
}

function hasSavedTripData() {
    for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (!key) continue;
        if (key.startsWith("timeline_") || key.startsWith("expense_")) {
            try {
                const parsed = JSON.parse(localStorage.getItem(key) || "[]");
                if (Array.isArray(parsed) && parsed.length > 0) {
                    return true;
                }
            } catch (_) {
                // bỏ qua dữ liệu không phải mảng
            }
        }
    }
    return false;
}

function clearSavedTripData() {
    const keysToRemove = [];
    for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (
            key &&
            (key.startsWith("timeline_") || key.startsWith("expense_") || key === "trip_budget")
        ) {
            keysToRemove.push(key);
        }
    }
    keysToRemove.forEach((k) => localStorage.removeItem(k));
}

async function confirmUnlockCalendar() {
    const hasData = hasSavedTripData();
    const message = hasData
        ? "Lịch đang khóa để tránh trượt tay bấm nhầm.\nNếu bạn mở khóa và đổi ngày, dữ liệu lịch trình và chi tiêu đã nhập có thể bị lệch hoặc mất khớp ngày.\n\nBạn có chắc muốn mở khóa không?"
        : "Lịch đang khóa để tránh trượt tay bấm nhầm.\nBạn có chắc muốn mở khóa để chọn lại ngày đi / ngày về không?";

    return showModal({
        icon: "🔓",
        variant: "warning",
        title: "Mở khóa lịch trình?",
        message,
        buttons: [
            { text: "Giữ khóa", value: false, variant: "ghost" },
            { text: "Mở khóa", value: true, variant: "danger" }
        ]
    });
}

function updateLockUI() {
    if (!lockBtn || !lockIcon || !lockText) return;

    lockBtn.classList.toggle("locked", calendarLocked);
    lockBtn.setAttribute("aria-pressed", String(calendarLocked));

    if (calendarCard) {
        calendarCard.classList.toggle("is-locked", calendarLocked);
    }

    if (calendarLocked) {
        lockIcon.textContent = "🔒";
        lockText.textContent = "Đã khóa";
        lockBtn.title = "Bấm để mở khóa chỉnh sửa lịch";
    } else {
        lockIcon.textContent = "🔓";
        lockText.textContent = "Đang mở";
        lockBtn.title = "Bấm để khóa lịch lại";
    }
}

async function toggleCalendarLock() {
    if (calendarLocked) {
        const ok = await confirmUnlockCalendar();
        if (!ok) return;
        calendarLocked = false;
        localStorage.setItem("calendarLocked", "false");
        updateLockUI();
        return;
    }

    if (!startDate || !endDate) {
        await showModal({
            icon: "📅",
            variant: "info",
            title: "Chưa đủ ngày",
            message: "Vui lòng chọn đầy đủ ngày đi và ngày về trước khi khóa lịch.",
            buttons: [{ text: "Đã hiểu", value: true, variant: "primary" }]
        });
        return;
    }

    calendarLocked = true;
    localStorage.setItem("calendarLocked", "true");
    updateLockUI();
}

function renderCalendar() {
    calendar.innerHTML = "";

    const year = 2027;
    const month = 0;

    const firstDay = new Date(year, month, 1);
    const totalDays = new Date(year, month + 1, 0).getDate();

    let emptyDays = (firstDay.getDay() + 6) % 7;

    for (let i = 0; i < emptyDays; i++) {
        const empty = document.createElement("div");
        empty.className = "calendar-day empty";
        calendar.appendChild(empty);
    }

    for (let day = 1; day <= totalDays; day++) {
        const date = new Date(year, month, day);
        const dateString = toDateString(date);

        const button = document.createElement("button");
        button.type = "button";
        button.className = "calendar-day";
        button.textContent = day;

        if (dateString === startDate) {
            button.classList.add("selected-start");
        }

        if (dateString === endDate) {
            button.classList.add("selected-end");
        }

        if (
            startDate &&
            endDate &&
            dateString > startDate &&
            dateString < endDate
        ) {
            button.classList.add("in-range");
        }

        button.addEventListener("click", async () => {
            if (calendarLocked) {
                const ok = await confirmUnlockCalendar();
                if (!ok) return;
                calendarLocked = false;
                localStorage.setItem("calendarLocked", "false");
                updateLockUI();
            }
            await selectDate(dateString);
        });

        calendar.appendChild(button);
    }
}

async function selectDate(date) {
    const hadOldData = hasSavedTripData();

    if (!startDate || endDate || date < startDate) {
        startDate = date;
        endDate = "";
    } else {
        endDate = date;
    }

    localStorage.setItem("startDate", startDate);
    localStorage.setItem("endDate", endDate);

    if (startDate && endDate) {
        if (hadOldData) {
            const shouldClear = await showModal({
                icon: "🗑️",
                variant: "danger",
                title: "Làm sạch dữ liệu cũ?",
                message: "Bạn đã chọn khoảng ngày mới. Bạn có muốn xóa dữ liệu lịch trình và chi tiêu cũ để tránh bị lệch ngày không?",
                buttons: [
                    { text: "Giữ lại", value: false, variant: "ghost" },
                    { text: "Xóa dữ liệu cũ", value: true, variant: "danger" }
                ]
            });

            if (shouldClear) {
                clearSavedTripData();
            }
        }

        calendarLocked = true;
        localStorage.setItem("calendarLocked", "true");
    }

    updateTripInfo();
    updateLockUI();
    renderCalendar();
}

function updateTripInfo() {
    document.getElementById("start-date").textContent =
        startDate ? formatDate(new Date(startDate + "T12:00:00")) : "Chưa chọn";

    document.getElementById("end-date").textContent =
        endDate ? formatDate(new Date(endDate + "T12:00:00")) : "Chưa chọn";

    let totalDays = 0;

    if (startDate && endDate) {
        const start = new Date(startDate + "T12:00:00");
        const end = new Date(endDate + "T12:00:00");

        totalDays = Math.round((end - start) / 86400000) + 1;
    }

    document.getElementById("total-days").textContent =
        totalDays + " ngày";
}

async function openTimeline() {
    if (!startDate || !endDate) {
        await showModal({
            icon: "🗓️",
            variant: "info",
            title: "Chưa chọn chuyến đi",
            message: "Vui lòng chọn ngày đi và ngày về trên lịch trước nhé.",
            buttons: [{ text: "Đã hiểu", value: true, variant: "primary" }]
        });
        return;
    }

    window.location.href =
        `/timeline?start=${startDate}&end=${endDate}`;
}

async function openExpense() {
    if (!startDate || !endDate) {
        await showModal({
            icon: "💰",
            variant: "info",
            title: "Chưa chọn chuyến đi",
            message: "Vui lòng chọn ngày đi và ngày về trên lịch trước nhé.",
            buttons: [{ text: "Đã hiểu", value: true, variant: "primary" }]
        });
        return;
    }

    window.location.href =
        `/expense?start=${startDate}&end=${endDate}`;
}

renderCalendar();
updateTripInfo();
updateLockUI();