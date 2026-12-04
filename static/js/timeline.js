const dayList = document.getElementById("day-list");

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

function renderDays() {
    dayList.innerHTML = "";
    const start = new Date(START_DATE + "T12:00:00");

    for (let i = 0; i < TOTAL_DAYS; i++) {
        const currentDate = new Date(start);
        currentDate.setDate(start.getDate() + i);
        const ds = toDateStr(currentDate);
        const savedActivities = JSON.parse(localStorage.getItem(`timeline_${ds}`) || "[]");

        const dayButton = document.createElement("button");
        dayButton.type = "button";
        dayButton.className = "day-card";

        dayButton.innerHTML = `
            <div class="day-number">${i + 1}</div>

            <div class="day-content">
                <strong>${formatDateShort(currentDate)}</strong>
                <small>${savedActivities.length} hoạt động</small>
            </div>

            <div class="day-arrow">›</div>
        `;

        dayButton.addEventListener("click", () => {
            window.location.href =
                `/timeline/day/${i + 1}?start=${START_DATE}&end=${END_DATE}`;
        });

        dayList.appendChild(dayButton);
    }
}

renderDays();