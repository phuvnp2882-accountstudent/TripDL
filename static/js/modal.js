/* =========================================================
   DÙNG CHUNG: MODAL POP-UP, ĐỊNH DẠNG TIỀN & BOTTOM NAV
   ========================================================= */

function formatNumberDots(raw) {
    const digits = String(raw || "").replace(/\D/g, "");
    if (!digits) return "";
    return digits.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

function parseNumberDots(formatted) {
    const digits = String(formatted || "").replace(/\D/g, "");
    return digits ? Number(digits) : 0;
}

function bindMoneyInput(inputEl) {
    if (!inputEl) return;
    inputEl.addEventListener("input", () => {
        const rawDigits = inputEl.value.replace(/\D/g, "");
        inputEl.value = formatNumberDots(rawDigits);
    });
}

function getCurrentTimestamp() {
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, "0");
    const mm = String(now.getMinutes()).padStart(2, "0");
    const dd = String(now.getDate()).padStart(2, "0");
    const mo = String(now.getMonth() + 1).padStart(2, "0");
    return {
        ts: now.getTime(),
        label: `${hh}:${mm} · ${dd}/${mo}`
    };
}

function showModal({
    icon = "⚠️",
    variant = "warning", // "warning" | "info" | "danger"
    title = "Thông báo",
    message = "",
    inputMode = false,
    inputValue = "",
    inputPlaceholder = "0",
    buttons = [{ text: "Đã hiểu", value: true, variant: "primary" }]
}) {
    return new Promise((resolve) => {
        const backdrop = document.getElementById("global-modal-backdrop");
        const badge = document.getElementById("global-modal-badge");
        const titleEl = document.getElementById("global-modal-title");
        const messageEl = document.getElementById("global-modal-message");
        const inputWrap = document.getElementById("global-modal-input-wrap");
        const inputEl = document.getElementById("global-modal-input");
        const actionsEl = document.getElementById("global-modal-actions");

        if (!backdrop || !titleEl || !messageEl || !actionsEl) {
            resolve(true);
            return;
        }

        badge.textContent = icon;
        badge.className = `modal-badge ${variant === "warning" ? "" : variant}`;
        titleEl.textContent = title;
        messageEl.textContent = message;
        messageEl.hidden = !message;

        if (inputMode && inputWrap && inputEl) {
            inputWrap.hidden = false;
            inputEl.placeholder = inputPlaceholder;
            inputEl.value = inputValue ? formatNumberDots(inputValue) : "";
        } else if (inputWrap) {
            inputWrap.hidden = true;
        }

        actionsEl.innerHTML = "";

        let closed = false;
        const finish = (val) => {
            if (closed) return;
            closed = true;
            backdrop.hidden = true;
            document.removeEventListener("keydown", onKeyDown);
            resolve(val);
        };

        buttons.forEach((btnCfg) => {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = `modal-btn modal-btn--${btnCfg.variant || "primary"}`;
            btn.textContent = btnCfg.text;
            btn.addEventListener("click", () => {
                if (inputMode && btnCfg.value === true) {
                    finish({ confirmed: true, value: parseNumberDots(inputEl.value) });
                } else if (inputMode) {
                    finish({ confirmed: false, value: 0 });
                } else {
                    finish(btnCfg.value);
                }
            });
            actionsEl.appendChild(btn);
        });

        const onKeyDown = (e) => {
            if (e.key === "Escape") {
                const cancelBtn = buttons.find((b) => b.value === false);
                if (inputMode) {
                    finish({ confirmed: false, value: 0 });
                } else {
                    finish(cancelBtn ? false : true);
                }
            } else if (e.key === "Enter" && inputMode) {
                e.preventDefault();
                finish({ confirmed: true, value: parseNumberDots(inputEl.value) });
            }
        };

        backdrop.onclick = (e) => {
            if (e.target === backdrop) {
                const cancelBtn = buttons.find((b) => b.value === false);
                if (inputMode) {
                    finish({ confirmed: false, value: 0 });
                } else {
                    finish(cancelBtn ? false : true);
                }
            }
        };

        document.addEventListener("keydown", onKeyDown);
        backdrop.hidden = false;

        if (inputMode && inputEl) {
            setTimeout(() => inputEl.focus(), 50);
        }
    });
}

// Khởi tạo format tiền cho input trong modal ngay khi load
document.addEventListener("DOMContentLoaded", () => {
    const modalInput = document.getElementById("global-modal-input");
    bindMoneyInput(modalInput);
    highlightBottomNav();
});

// Điều hướng Footer Bottom Bar
function highlightBottomNav() {
    const path = window.location.pathname;
    let activeKey = "dashboard";
    if (path.startsWith("/expense")) activeKey = "expense";
    else if (path.startsWith("/timeline")) activeKey = "timeline";

    document.querySelectorAll(".bottom-nav-item").forEach((btn) => {
        btn.classList.toggle("active", btn.dataset.nav === activeKey);
    });
}

async function goNav(target) {
    if (target === "dashboard") {
        window.location.href = "/";
        return;
    }

    const start = window.START_DATE || localStorage.getItem("startDate") || "";
    const end = window.END_DATE || localStorage.getItem("endDate") || "";

    if (!start || !end) {
        await showModal({
            icon: "🗓️",
            variant: "info",
            title: "Chưa chọn chuyến đi",
            message: "Vui lòng chọn ngày đi và ngày về trên lịch trước nhé.",
            buttons: [{ text: "Đã hiểu", value: true, variant: "primary" }]
        });
        if (window.location.pathname !== "/") {
            window.location.href = "/";
        }
        return;
    }

    if (target === "expense") {
        window.location.href = `/expense?start=${start}&end=${end}`;
    } else if (target === "timeline") {
        window.location.href = `/timeline?start=${start}&end=${end}`;
    }
}

// =========================================================
// KHÓA ZOOM TRIỆT ĐỂ TRÊN MOBILE (iOS Safari & Android)
// =========================================================
document.addEventListener("gesturestart", (e) => e.preventDefault());
document.addEventListener("gesturechange", (e) => e.preventDefault());
document.addEventListener("gestureend", (e) => e.preventDefault());

let lastTouchEnd = 0;
document.addEventListener("touchend", (e) => {
    const now = Date.now();
    if (now - lastTouchEnd <= 300) {
        e.preventDefault();
    }
    lastTouchEnd = now;
}, { passive: false });