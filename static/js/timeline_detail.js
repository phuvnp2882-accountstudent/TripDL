const activityList = document.getElementById("activity-list");

const startInput = document.getElementById("start-time");
const endInput = document.getElementById("end-time");
const locationInput = document.getElementById("location");
const mapLinkInput = document.getElementById("map-link");

const saveButton = document.getElementById("save-activity");
const cancelButton = document.getElementById("cancel-edit");
const formTitle = document.getElementById("form-title");

const storageKey = `timeline_${CURRENT_DATE}`;

let activities = JSON.parse(localStorage.getItem(storageKey) || "[]");
let editingIndex = -1;

// Tự động chèn ":" khi gõ số và chuẩn hóa HH:MM (00:00 - 23:59)
function setup24hInput(input) {
    if (!input) return;

    input.addEventListener("input", () => {
        const digits = input.value.replace(/\D/g, "").slice(0, 4);
        if (digits.length >= 3) {
            input.value = `${digits.slice(0, 2)}:${digits.slice(2)}`;
        } else {
            input.value = digits;
        }
    });

    input.addEventListener("blur", () => {
        const normalized = normalizeTime24(input.value);
        if (normalized) {
            input.value = normalized;
        }
    });
}

function normalizeTime24(raw) {
    const val = String(raw || "").trim();
    if (!val) return null;

    let h, m;
    if (val.includes(":")) {
        const parts = val.split(":");
        if (parts.length !== 2 || parts[0] === "" || parts[1] === "") return null;
        h = Number(parts[0]);
        m = Number(parts[1]);
    } else if (/^\d{3,4}$/.test(val)) {
        const padded = val.padStart(4, "0");
        h = Number(padded.slice(0, 2));
        m = Number(padded.slice(2, 4));
    } else {
        return null;
    }

    if (!Number.isInteger(h) || !Number.isInteger(m)) return null;
    if (h < 0 || h > 23 || m < 0 || m > 59) return null;

    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

function normalizeMapUrl(raw) {
    const val = String(raw || "").trim();
    if (!val) return "";
    if (/^https?:\/\//i.test(val)) return val;
    return `https://${val}`;
}

setup24hInput(startInput);
setup24hInput(endInput);

function saveData() {
    localStorage.setItem(storageKey, JSON.stringify(activities));
}

function renderActivities() {
    activityList.innerHTML = "";

    if (activities.length === 0) {
        activityList.innerHTML = `
            <div class="empty-activity">
                <div>📍</div>
                <p>Chưa có hoạt động nào</p>
                <small>Hãy thêm lịch trình cho ngày này</small>
            </div>
        `;
        return;
    }

    activities.forEach((activity, index) => {
        const card = document.createElement("div");
        card.className = "activity-card";

        const time = document.createElement("div");
        time.className = "activity-time";
        time.textContent = `⏰ ${activity.start} – ${activity.end}`;

        const place = document.createElement("div");
        place.className = "activity-location";
        place.textContent = activity.location;

        const actions = document.createElement("div");
        actions.className = "activity-actions";

        // Chỉ hiện nút Mở Map khi hoạt động có lưu link Google Maps
        if (activity.mapLink) {
            const mapButton = document.createElement("a");
            mapButton.href = activity.mapLink;
            mapButton.target = "_blank";
            mapButton.rel = "noopener noreferrer";
            mapButton.className = "btn-map";
            mapButton.textContent = "📍 Mở Map";
            actions.appendChild(mapButton);
        }

        const editButton = document.createElement("button");
        editButton.type = "button";
        editButton.className = "btn-edit";
        editButton.textContent = "✏️ Sửa";
        editButton.addEventListener("click", () => editActivity(index));

        const deleteButton = document.createElement("button");
        deleteButton.type = "button";
        deleteButton.className = "btn-delete";
        deleteButton.textContent = "🗑️ Xóa";
        deleteButton.addEventListener("click", () => deleteActivity(index));

        actions.append(editButton, deleteButton);
        card.append(time, place, actions);

        activityList.appendChild(card);
    });
}

function clearForm() {
    startInput.value = "";
    endInput.value = "";
    locationInput.value = "";
    if (mapLinkInput) mapLinkInput.value = "";

    editingIndex = -1;

    formTitle.textContent = "Thêm hoạt động";
    saveButton.textContent = "➕ Thêm hoạt động";
    cancelButton.hidden = true;
}

function editActivity(index) {
    const activity = activities[index];

    startInput.value = activity.start;
    endInput.value = activity.end;
    locationInput.value = activity.location;
    if (mapLinkInput) mapLinkInput.value = activity.mapLink || "";

    editingIndex = index;

    formTitle.textContent = "Chỉnh sửa hoạt động";
    saveButton.textContent = "💾 Lưu thay đổi";
    cancelButton.hidden = false;

    document.getElementById("activity-form-box").scrollIntoView({
        behavior: "smooth",
        block: "center"
    });
}

async function deleteActivity(index) {
    const targetName = activities[index]?.location || "hoạt động này";
    const confirmed = await showModal({
        icon: "🗑️",
        variant: "danger",
        title: "Xóa hoạt động?",
        message: `Bạn có chắc muốn xóa "${targetName}" khỏi lịch trình không?`,
        buttons: [
            { text: "Hủy", value: false, variant: "ghost" },
            { text: "Xóa", value: true, variant: "danger" }
        ]
    });

    if (!confirmed) return;

    activities.splice(index, 1);
    saveData();
    renderActivities();
    clearForm();
}

saveButton.addEventListener("click", async () => {
    const rawStart = startInput.value.trim();
    const rawEnd = endInput.value.trim();
    const location = locationInput.value.trim();
    const mapLink = mapLinkInput ? normalizeMapUrl(mapLinkInput.value) : "";

    if (!rawStart || !rawEnd || !location) {
        await showModal({
            icon: "⚠️",
            variant: "warning",
            title: "Thiếu thông tin",
            message: "Vui lòng nhập đầy đủ thời gian xuất phát, thời gian kết thúc và địa điểm.",
            buttons: [{ text: "Đã hiểu", value: true, variant: "primary" }]
        });
        return;
    }

    const start = normalizeTime24(rawStart);
    const end = normalizeTime24(rawEnd);

    if (!start || !end) {
        await showModal({
            icon: "⏰",
            variant: "warning",
            title: "Giờ không hợp lệ",
            message: "Vui lòng nhập đúng định dạng giờ từ 00:00 đến 23:59 (VD: 07:30, 14:00).",
            buttons: [{ text: "Đã hiểu", value: true, variant: "primary" }]
        });
        return;
    }

    if (end <= start) {
        await showModal({
            icon: "⏰",
            variant: "warning",
            title: "Sai thứ tự thời gian",
            message: "Thời gian kết thúc phải sau thời gian xuất phát!",
            buttons: [{ text: "Đã hiểu", value: true, variant: "primary" }]
        });
        return;
    }

    const activity = { start, end, location, mapLink };

    if (editingIndex === -1) {
        activities.push(activity);
    } else {
        activities[editingIndex] = activity;
    }

    activities.sort((a, b) => a.start.localeCompare(b.start));

    saveData();
    renderActivities();
    clearForm();
});

cancelButton.addEventListener("click", clearForm);

renderActivities();