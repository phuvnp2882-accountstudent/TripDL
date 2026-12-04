
const dayList = document.getElementById("day-list");

function formatDate(date) {
    const day = String(date.getDate()).padStart(2, "0");
    const month = String(date.getMonth() + 1).padStart(2, "0");

    return `${day}/${month}`;
}

function renderDays() {
    dayList.innerHTML = "";

    const start = new Date(START_DATE + "T12:00:00");

    for (let i = 0; i < TOTAL_DAYS; i++) {
        const currentDate = new Date(start);

        currentDate.setDate(start.getDate() + i);

        const dayButton = document.createElement("button");

        dayButton.className = "day-card";

        dayButton.innerHTML = `
            <div class="day-number">${i + 1}</div>

            <div class="day-content">
                <strong>Ngày ${i + 1}</strong>
                <small>${formatDate(currentDate)}</small>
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
