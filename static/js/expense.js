/* =========================================================
   MÀN HÌNH CHI TIÊU
   ========================================================= */

const FIXED_KEY = 'expense_fixed';

let budget = Number(localStorage.getItem('trip_budget') || 0);
let currentTarget = ''; // 'fixed' hoặc 'YYYY-MM-DD'

function formatMoney(n) { return Number(n).toLocaleString('vi-VN') + '₫'; }
function parseDate(s) { return new Date(s + 'T12:00:00'); }
function formatDateShort(d) { return `${String(d.getDate()).padStart(2,'0')}/${String(d.getMonth()+1).padStart(2,'0')}`; }

function isDepositItem(e) {
    const type = e.type || 'flexible';
    const category = e.category || 'other';
    return type === 'fixed' && (category === 'hotel' || category === 'transport');
}

function calcActualExpense(e) {
    const amount = Number(e.amount || 0);
    return isDepositItem(e) ? amount * 0.5 : amount;
}

function getStorageKey(target) {
    return target === 'fixed' ? FIXED_KEY : 'expense_' + target;
}

function getItems(target) {
    return JSON.parse(localStorage.getItem(getStorageKey(target)) || '[]');
}

function setItems(target, arr) {
    localStorage.setItem(getStorageKey(target), JSON.stringify(arr));
}

function getTripDays() {
    if (!START_DATE || !END_DATE) return [];
    const days = [];
    const cur = parseDate(START_DATE);
    const end = parseDate(END_DATE);
    while (cur <= end) {
        const y = cur.getFullYear();
        const m = String(cur.getMonth() + 1).padStart(2, '0');
        const d = String(cur.getDate()).padStart(2, '0');
        days.push(`${y}-${m}-${d}`);
        cur.setDate(cur.getDate() + 1);
    }
    return days;
}

function getCategoryName(cat) {
    if (cat === 'hotel') return 'Khách sạn';
    if (cat === 'transport') return 'Di chuyển';
    return 'Khác';
}

// Khởi tạo khi tải trang
window.addEventListener('DOMContentLoaded', () => {
    renderBudget();
    renderExpenseTargets();
    const days = getTripDays();
    if (days.length) {
        selectExpenseTarget(days[0]);
    } else {
        selectExpenseTarget('fixed');
    }
});

// 1. Quản lý Ngân sách
function setBudget() {
    const input = prompt('Nhập ngân sách chuyến đi (₫):', budget || '');
    if (input === null) return;

    const val = Number(String(input).replace(/[^\d]/g, ''));
    if (isNaN(val) || val < 0) { alert('Số tiền không hợp lệ'); return; }

    budget = val;
    localStorage.setItem('trip_budget', String(budget));
    renderBudget();
}

function renderBudget() {
    const days = getTripDays();
    let totalSpent = 0;
    let totalPending = 0;

    const allLists = [
        ...getItems('fixed'),
        ...days.flatMap(ds => getItems(ds))
    ];

    allLists.forEach(e => {
        const amount = Number(e.amount || 0);
        if (isDepositItem(e)) {
            totalSpent += amount * 0.5;
            totalPending += amount * 0.5;
        } else {
            totalSpent += amount;
        }
    });

    document.getElementById('budget-total').textContent = formatMoney(budget);
    document.getElementById('budget-spent').textContent = formatMoney(totalSpent);

    const remaining = budget - totalSpent;
    const remEl = document.getElementById('budget-remaining');
    remEl.textContent = formatMoney(remaining);
    remEl.style.color = remaining < 0 ? '#ffb4b4' : 'white';

    const noteEl = document.getElementById('budget-note');
    if (totalPending > 0) {
        noteEl.innerHTML = `* Chưa bao gồm <strong>${formatMoney(totalPending)}</strong> tiền sau cọc.`;
        noteEl.hidden = false;
    } else {
        noteEl.hidden = true;
    }
}

// 2. Danh sách mục cố định & các ngày
function renderExpenseTargets() {
    const days = getTripDays();
    const list = document.getElementById('expense-day-list');
    list.innerHTML = '';

    // Mục cố định ngang hàng với Ngày 1, Ngày 2...
    const fixedItems = getItems('fixed');
    const fixedTotal = fixedItems.reduce((s, e) => s + calcActualExpense(e), 0);

    const fixedBtn = document.createElement('button');
    fixedBtn.type = 'button';
    fixedBtn.className = 'day-card';
    fixedBtn.dataset.target = 'fixed';
    if (currentTarget === 'fixed') fixedBtn.classList.add('active');

    fixedBtn.innerHTML = `
        <div class="day-number">📌</div>
        <div class="day-content">
            <strong>Chi phí cố định</strong>
            <small>${fixedItems.length} khoản chi · Khách sạn, di chuyển</small>
        </div>
        <div class="day-total">${formatMoney(fixedTotal)}</div>
    `;
    fixedBtn.addEventListener('click', () => selectExpenseTarget('fixed'));
    list.appendChild(fixedBtn);

    // Các ngày trong chuyến đi
    days.forEach((ds, i) => {
        const dayExpenses = getItems(ds);
        const total = dayExpenses.reduce((s, e) => s + calcActualExpense(e), 0);

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'day-card';
        btn.dataset.target = ds;
        if (ds === currentTarget) btn.classList.add('active');

        btn.innerHTML = `
            <div class="day-number">${i + 1}</div>
            <div class="day-content">
                <strong>Ngày ${i + 1} · ${formatDateShort(parseDate(ds))}</strong>
                <small>${dayExpenses.length} khoản chi</small>
            </div>
            <div class="day-total">${formatMoney(total)}</div>
        `;
        btn.addEventListener('click', () => selectExpenseTarget(ds));
        list.appendChild(btn);
    });
}

function updateSingleTargetTotal(target) {
    const items = getItems(target);
    const total = items.reduce((s, e) => s + calcActualExpense(e), 0);
    const card = document.querySelector(`#expense-day-list .day-card[data-target="${target}"]`);
    if (card) {
        card.querySelector('.day-total').textContent = formatMoney(total);
        const small = card.querySelector('.day-content small');
        if (target === 'fixed') {
            small.textContent = `${items.length} khoản chi · Khách sạn, di chuyển`;
        } else {
            small.textContent = `${items.length} khoản chi`;
        }
    }
}

function syncFormWithTarget(target) {
    const isFixed = target === 'fixed';
    document.getElementById('form-flexible').hidden = isFixed;
    document.getElementById('form-fixed').hidden = !isFixed;

    const days = getTripDays();
    const idx = days.indexOf(target);
    document.getElementById('expense-form-title').textContent = isFixed
        ? 'Thêm chi phí cố định'
        : `Thêm chi tiêu · Ngày ${idx + 1}`;
}

function selectExpenseTarget(target) {
    currentTarget = target;
    const days = getTripDays();

    if (target === 'fixed') {
        document.getElementById('expense-day-title').textContent = 'Chi phí cố định';
        document.getElementById('expense-day-subtitle').textContent = 'Áp dụng cho toàn chuyến đi';
    } else {
        const idx = days.indexOf(target);
        document.getElementById('expense-day-title').textContent = `Chi tiêu ngày ${idx + 1}`;
        document.getElementById('expense-day-subtitle').textContent = formatDateShort(parseDate(target));
    }

    document.querySelectorAll('#expense-day-list .day-card').forEach(c => {
        c.classList.toggle('active', c.dataset.target === target);
    });

    syncFormWithTarget(target);
    renderExpenseList();
}

// 3. Chi tiết các khoản chi của mục đang chọn
function renderExpenseList() {
    const list = document.getElementById('expense-list');
    list.innerHTML = '';
    const arr = getItems(currentTarget);

    if (arr.length === 0) {
        list.innerHTML = `
            <div class="empty-activity">
                <div>💸</div>
                <p>Chưa có chi tiêu</p>
                <small>Bấm "Thêm chi tiêu" để nhập khoản chi đầu tiên</small>
            </div>
        `;
        return;
    }

    arr.forEach((e, i) => {
        const type = e.type || (currentTarget === 'fixed' ? 'fixed' : 'flexible');
        const category = e.category || 'other';
        const deposit = isDepositItem({ ...e, type, category });

        let subText = currentTarget === 'fixed'
            ? `Toàn chuyến đi • ${getCategoryName(category)}`
            : formatDateShort(parseDate(currentTarget));

        let depositHtml = '';
        if (deposit) {
            depositHtml = `<div style="font-size: 11px; color: #b97a1c; margin-top: 4px;">
                Đã cọc 50% (${formatMoney(e.amount * 0.5)})
            </div>`;
        }

        const badgeClass = type === 'fixed' ? 'fixed' : 'flex';
        const badgeText = type === 'fixed' ? 'Cố định' : 'Linh động';

        const card = document.createElement('div');
        card.className = 'expense-card';

        card.innerHTML = `
            <div class="expense-info">
                <strong>
                    <span class="expense-name"></span>
                    <span class="badge ${badgeClass}">${badgeText}</span>
                </strong>
                <small>${subText}</small>
                ${depositHtml}
            </div>
            <div style="display:flex; align-items:center; gap:10px;">
                <span class="expense-amount">${formatMoney(e.amount)}</span>
                <button type="button" data-del style="border:none; background:#fbeaea; color:#b94c4c; padding:6px 12px; border-radius:8px; cursor:pointer; font-family:inherit; font-size:12px;">Xóa</button>
            </div>
        `;
        card.querySelector('.expense-name').textContent = e.name;

        card.querySelector('[data-del]').addEventListener('click', () => {
            if (!confirm('Xóa khoản chi này?')) return;
            const cur = getItems(currentTarget);
            cur.splice(i, 1);
            setItems(currentTarget, cur);
            renderExpenseList();
            renderBudget();
            updateSingleTargetTotal(currentTarget);
        });

        list.appendChild(card);
    });
}

// 4. Cuộn & focus đúng form theo mục đang chọn
function focusExpenseForm() {
    const formSection = document.getElementById('expense-form-section');
    formSection.scrollIntoView({ behavior: 'smooth', block: 'center' });

    const focusId = currentTarget === 'fixed' ? 'fix-name' : 'flex-name';

    setTimeout(() => {
        const input = document.getElementById(focusId);
        if (input) input.focus({ preventScroll: true });
    }, 300);
}

// 5. Thêm chi tiêu
function addFlexible() {
    const days = getTripDays();
    const targetDay = (currentTarget && currentTarget !== 'fixed') ? currentTarget : days[0];
    if (!targetDay) { alert('Không có ngày hợp lệ để thêm chi tiêu'); return; }

    const name = document.getElementById('flex-name').value.trim();
    const amount = Number(document.getElementById('flex-amount').value);

    if (!name) { alert('Vui lòng nhập nội dung chi tiêu'); return; }
    if (!amount || amount <= 0) { alert('Số tiền phải lớn hơn 0'); return; }

    const arr = getItems(targetDay);
    arr.push({ name, amount, type: 'flexible', category: 'other' });
    setItems(targetDay, arr);

    document.getElementById('flex-name').value = '';
    document.getElementById('flex-amount').value = '';

    if (currentTarget !== targetDay) {
        selectExpenseTarget(targetDay);
    } else {
        renderExpenseList();
    }
    renderBudget();
    updateSingleTargetTotal(targetDay);
}

function addFixed() {
    const category = document.getElementById('fix-category').value;
    const name = document.getElementById('fix-name').value.trim();
    const amount = Number(document.getElementById('fix-amount').value);

    if (!name) { alert('Vui lòng nhập nội dung chi tiêu'); return; }
    if (!amount || amount <= 0) { alert('Số tiền phải lớn hơn 0'); return; }

    const arr = getItems('fixed');
    arr.push({ name, amount, type: 'fixed', category });
    setItems('fixed', arr);

    document.getElementById('fix-name').value = '';
    document.getElementById('fix-amount').value = '';

    if (currentTarget !== 'fixed') {
        selectExpenseTarget('fixed');
    } else {
        renderExpenseList();
    }
    renderBudget();
    updateSingleTargetTotal('fixed');
}