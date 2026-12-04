const calendar = document.getElementById("calendar-days");
const calendarCard = document.querySelector(".calendar-card");
const lockBtn = document.getElementById("calendar-lock-btn");
const lockIcon = document.getElementById("lock-icon");
const lockText = document.getElementById("lock-text");

let startDate = localStorage.getItem("startDate") || "";
let endDate = localStorage.getItem("endDate") || "";
let calendarLocked = localStorage.getItem("calendarLocked") === "true";

if (startDate && endDate && localStorage.getItem("calendarLocked") === null) {
    calendarLocked = true;
    localStorage.setItem("calendarLocked", "true");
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

async function confirmUnlockCalendar() {
    return showModal({
        icon: "🔓",
        variant: "warning",
        title: "Mở khóa lịch trình?",
        message: "Lịch đang khóa để tránh trượt tay bấm nhầm.\nBạn có chắc muốn mở khóa để chọn lại ngày đi / ngày về không? (Dữ liệu đã nhập theo từng ngày vẫn được tự động giữ nguyên).",
        buttons: [
            { text: "Giữ khóa", value: false, variant: "ghost" },
            { text: "Mở khóa", value: true, variant: "primary" }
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
    const emptyDays = (firstDay.getDay() + 6) % 7;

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

        if (dateString === startDate) button.classList.add("selected-start");
        if (dateString === endDate) button.classList.add("selected-end");
        if (startDate && endDate && dateString > startDate && dateString < endDate) {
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
            selectDate(dateString);
        });

        calendar.appendChild(button);
    }
}

function selectDate(date) {
    if (!startDate || endDate || date < startDate) {
        startDate = date;
        endDate = "";
    } else {
        endDate = date;
    }

    localStorage.setItem("startDate", startDate);
    localStorage.setItem("endDate", endDate);

    // Chọn xong khoảng ngày mới thì tự động khóa lại và giữ nguyên dữ liệu cũ
    if (startDate && endDate) {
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

    document.getElementById("total-days").textContent = totalDays + " ngày";
}

renderCalendar();
updateTripInfo();
updateLockUI();