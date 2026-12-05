/* =========================================================
   MÀN HÌNH CHI TIÊU
   ========================================================= */

const FIXED_KEY = 'expense_fixed';

let budget = Number(localStorage.getItem('trip_budget') || 0);
let currentTarget = ''; // 'fixed' hoặc 'YYYY-MM-DD'
let editingExpenseIndex = -1;

function formatMoney(n) {
    return Math.round(Number(n || 0)).toLocaleString('vi-VN') + '₫';
}

function parseDate(s) {
    return new Date(s + 'T12:00:00');
}

function formatDateShort(d) {
    return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
}

// Tính tỉ lệ cọc (0 -> 100) tương thích cả dữ liệu cũ
function getDepositPercent(e) {
    const type = e.type || 'flexible';
    if (type !== 'fixed') return 100;
    if (typeof e.depositPercent === 'number') return e.depositPercent;
    const cat = e.category || 'other';
    return (cat === 'hotel' || cat === 'transport') ? 50 : 100;
}

function calcActualExpense(e) {
    const amount = Number(e.amount || 0);
    const pct = getDepositPercent(e);
    return amount * (pct / 100);
}

function getStorageKey(target) {
    return target === 'fixed' ? FIXED_KEY : 'expense_' + target;
}

function getItems(target) {
    const raw = JSON.parse(localStorage.getItem(getStorageKey(target)) || '[]');
    // Sắp xếp theo thời gian thực tế nhập vào (tăng dần)
    return raw.sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
}

function setItems(target, arr) {
    arr.sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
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

// Khởi tạo khi tải trang
window.addEventListener('DOMContentLoaded', () => {
    bindMoneyInput(document.getElementById('flex-amount'));
    bindMoneyInput(document.getElementById('fix-amount'));

    renderBudget();
    renderExpenseTargets();
    const days = getTripDays();
    if (days.length) {
        selectExpenseTarget(days[0]);
    } else {
        selectExpenseTarget('fixed');
    }
});

// 1. Pop-up Đặt Ngân Sách
async function setBudget() {
    const res = await showModal({
        icon: '💰',
        variant: 'info',
        title: 'Đặt ngân sách chuyến đi',
        message: 'Nhập tổng số tiền dự kiến cho toàn bộ chuyến đi:',
        inputMode: true,
        inputValue: budget > 0 ? String(budget) : '',
        inputPlaceholder: 'VD: 5.000.000',
        buttons: [
            { text: 'Hủy', value: false, variant: 'ghost' },
            { text: 'Lưu ngân sách', value: true, variant: 'primary' }
        ]
    });

    if (!res || !res.confirmed) return;

    budget = res.value;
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
        const actual = calcActualExpense(e);
        totalSpent += actual;
        if (amount > actual) {
            totalPending += (amount - actual);
        }
    });

    document.getElementById('budget-total').textContent = formatMoney(budget);
    document.getElementById('budget-spent').textContent = formatMoney(totalSpent);

    const remaining = budget - totalSpent;
    const remEl = document.getElementById('budget-remaining');
    remEl.textContent = formatMoney(remaining);
    remEl.style.color = remaining < 0 ? '#ffb4b4' : 'white';

    const remainingAfterDeposit = remaining - totalPending;
    const remAfterEl = document.getElementById('budget-remaining-after-deposit');
    if (remAfterEl) {
        remAfterEl.textContent = formatMoney(remainingAfterDeposit);
        remAfterEl.style.color = remainingAfterDeposit < 0 ? '#ffb4b4' : 'white';
    }

    const noteEl = document.getElementById('budget-note');
    if (totalPending > 0) {
        noteEl.innerHTML = `* Chưa bao gồm <strong>${formatMoney(totalPending)}</strong> phần còn lại sau cọc.`;
        noteEl.hidden = false;
    } else {
        noteEl.hidden = true;
    }
}

// 2. Danh sách mục cố định & các ngày (không ghi Ngày 1, Ngày 2)
function renderExpenseTargets() {
    const days = getTripDays();
    const list = document.getElementById('expense-day-list');
    list.innerHTML = '';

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
            <small>${fixedItems.length} khoản chi · Đặt trước / Cọc</small>
        </div>
        <div class="day-total">${formatMoney(fixedTotal)}</div>
    `;
    fixedBtn.addEventListener('click', () => selectExpenseTarget('fixed'));
    list.appendChild(fixedBtn);

    days.forEach((ds, i) => {
        const dayExpenses = getItems(ds);
        const total = dayExpenses.reduce((s, e) => s + calcActualExpense(e), 0);
        const dateLabel = formatDateShort(parseDate(ds));

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'day-card';
        btn.dataset.target = ds;
        if (ds === currentTarget) btn.classList.add('active');

        btn.innerHTML = `
            <div class="day-number">${i + 1}</div>
            <div class="day-content">
                <strong>${dateLabel}</strong>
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
            small.textContent = `${items.length} khoản chi · Đặt trước / Cọc`;
        } else {
            small.textContent = `${items.length} khoản chi`;
        }
    }
}

function resetExpenseFormUI() {
    editingExpenseIndex = -1;
    const isFixed = currentTarget === 'fixed';

    document.getElementById('flex-name').value = '';
    document.getElementById('flex-amount').value = '';
    document.getElementById('flex-submit-btn').textContent = '➕ Thêm chi tiêu';
    document.getElementById('flex-cancel-btn').hidden = true;

    document.getElementById('fix-deposit').value = '50';
    document.getElementById('fix-name').value = '';
    document.getElementById('fix-amount').value = '';
    document.getElementById('fix-submit-btn').textContent = '➕ Thêm chi phí cố định';
    document.getElementById('fix-cancel-btn').hidden = true;

    document.getElementById('form-flexible').hidden = isFixed;
    document.getElementById('form-fixed').hidden = !isFixed;

    document.getElementById('expense-form-title').textContent = isFixed
        ? 'Thêm chi phí cố định'
        : `Thêm chi tiêu · ${formatDateShort(parseDate(currentTarget))}`;
}

function cancelExpenseEdit() {
    resetExpenseFormUI();
}

function selectExpenseTarget(target) {
    currentTarget = target;
    editingExpenseIndex = -1;

    if (target === 'fixed') {
        document.getElementById('expense-day-title').textContent = 'Chi phí cố định';
        document.getElementById('expense-day-subtitle').textContent = 'Áp dụng cho toàn chuyến đi';
    } else {
        const dateLabel = formatDateShort(parseDate(target));
        document.getElementById('expense-day-title').textContent = `Chi tiêu · ${dateLabel}`;
        document.getElementById('expense-day-subtitle').textContent = `Ngày ${dateLabel}`;
    }

    document.querySelectorAll('#expense-day-list .day-card').forEach(c => {
        c.classList.toggle('active', c.dataset.target === target);
    });

    resetExpenseFormUI();
    renderExpenseList();
}

// 3. Chi tiết các khoản chi (xếp theo thứ tự thời gian thực tế, có Sửa + Xóa)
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
        const depositPct = getDepositPercent({ ...e, type });
        const actualPaid = calcActualExpense({ ...e, type });
        const timeTag = e.timeLabel ? `🕒 ${e.timeLabel}` : formatDateShort(parseDate(currentTarget === 'fixed' ? START_DATE : currentTarget));

        let depositHtml = '';
        if (type === 'fixed') {
            if (depositPct === 0) {
                depositHtml = `<div class="deposit-tag">Cọc 0% (Chưa thanh toán)</div>`;
            } else if (depositPct === 100) {
                depositHtml = `<div class="deposit-tag paid">Đã thanh toán 100%</div>`;
            } else {
                depositHtml = `<div class="deposit-tag">Đã cọc ${depositPct}% (${formatMoney(actualPaid)})</div>`;
            }
        }

        const card = document.createElement('div');
        card.className = 'expense-card';

        card.innerHTML = `
            <div class="expense-info">
                <strong class="expense-name"></strong>
                <small>${timeTag}</small>
                ${depositHtml}
            </div>
            <div class="expense-right">
                <span class="expense-amount">${formatMoney(e.amount)}</span>
                <div class="expense-card-actions">
                    <button type="button" class="btn-edit" data-edit>✏️ Sửa</button>
                    <button type="button" class="btn-delete" data-del>🗑️ Xóa</button>
                </div>
            </div>
        `;
        card.querySelector('.expense-name').textContent = e.name;

        card.querySelector('[data-edit]').addEventListener('click', () => startEditExpense(i));

        card.querySelector('[data-del]').addEventListener('click', async () => {
            const confirmed = await showModal({
                icon: '🗑️',
                variant: 'danger',
                title: 'Xóa khoản chi?',
                message: `Bạn có chắc muốn xóa "${e.name}" (${formatMoney(e.amount)}) không?`,
                buttons: [
                    { text: 'Hủy', value: false, variant: 'ghost' },
                    { text: 'Xóa', value: true, variant: 'danger' }
                ]
            });

            if (!confirmed) return;

            const cur = getItems(currentTarget);
            cur.splice(i, 1);
            setItems(currentTarget, cur);
            if (editingExpenseIndex === i) resetExpenseFormUI();
            renderExpenseList();
            renderBudget();
            updateSingleTargetTotal(currentTarget);
        });

        list.appendChild(card);
    });
}

function startEditExpense(index) {
    const arr = getItems(currentTarget);
    const item = arr[index];
    if (!item) return;

    editingExpenseIndex = index;

    if (currentTarget === 'fixed') {
        document.getElementById('expense-form-title').textContent = 'Chỉnh sửa chi phí cố định';
        document.getElementById('fix-deposit').value = String(getDepositPercent(item));
        document.getElementById('fix-name').value = item.name;
        document.getElementById('fix-amount').value = formatNumberDots(item.amount);
        document.getElementById('fix-submit-btn').textContent = '💾 Lưu thay đổi';
        document.getElementById('fix-cancel-btn').hidden = false;
    } else {
        document.getElementById('expense-form-title').textContent = `Chỉnh sửa chi tiêu · ${formatDateShort(parseDate(currentTarget))}`;
        document.getElementById('flex-name').value = item.name;
        document.getElementById('flex-amount').value = formatNumberDots(item.amount);
        document.getElementById('flex-submit-btn').textContent = '💾 Lưu thay đổi';
        document.getElementById('flex-cancel-btn').hidden = false;
    }

    focusExpenseForm();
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

// 5. Thêm hoặc Lưu sửa chi tiêu
async function submitFlexible() {
    const days = getTripDays();
    const targetDay = (currentTarget && currentTarget !== 'fixed') ? currentTarget : days[0];
    if (!targetDay) {
        await showModal({
            icon: '⚠️',
            variant: 'warning',
            title: 'Chưa có ngày hợp lệ',
            message: 'Vui lòng chọn ngày đi và ngày về trên lịch trước khi thêm chi tiêu.',
            buttons: [{ text: 'Đã hiểu', value: true, variant: 'primary' }]
        });
        return;
    }

    const name = document.getElementById('flex-name').value.trim();
    const amount = parseNumberDots(document.getElementById('flex-amount').value);

    if (!name || amount <= 0) {
        await showModal({
            icon: '⚠️',
            variant: 'warning',
            title: 'Thiếu thông tin',
            message: 'Vui lòng nhập đầy đủ nội dung chi tiêu và số tiền lớn hơn 0₫.',
            buttons: [{ text: 'Đã hiểu', value: true, variant: 'primary' }]
        });
        return;
    }

    const arr = getItems(targetDay);
    if (editingExpenseIndex >= 0 && arr[editingExpenseIndex]) {
        arr[editingExpenseIndex] = {
            ...arr[editingExpenseIndex],
            name,
            amount,
            type: 'flexible'
        };
    } else {
        const stamp = getCurrentTimestamp();
        arr.push({
            name,
            amount,
            type: 'flexible',
            createdAt: stamp.ts,
            timeLabel: stamp.label
        });
    }

    setItems(targetDay, arr);
    resetExpenseFormUI();

    if (currentTarget !== targetDay) {
        selectExpenseTarget(targetDay);
    } else {
        renderExpenseList();
    }
    renderBudget();
    updateSingleTargetTotal(targetDay);
}

async function submitFixed() {
    const depositPercent = Number(document.getElementById('fix-deposit').value);
    const name = document.getElementById('fix-name').value.trim();
    const amount = parseNumberDots(document.getElementById('fix-amount').value);

    if (!name || amount <= 0) {
        await showModal({
            icon: '⚠️',
            variant: 'warning',
            title: 'Thiếu thông tin',
            message: 'Vui lòng nhập đầy đủ nội dung và tổng số tiền lớn hơn 0₫.',
            buttons: [{ text: 'Đã hiểu', value: true, variant: 'primary' }]
        });
        return;
    }

    const arr = getItems('fixed');
    if (editingExpenseIndex >= 0 && arr[editingExpenseIndex]) {
        arr[editingExpenseIndex] = {
            ...arr[editingExpenseIndex],
            name,
            amount,
            type: 'fixed',
            depositPercent
        };
    } else {
        const stamp = getCurrentTimestamp();
        arr.push({
            name,
            amount,
            type: 'fixed',
            depositPercent,
            createdAt: stamp.ts,
            timeLabel: stamp.label
        });
    }

    setItems('fixed', arr);
    resetExpenseFormUI();

    if (currentTarget !== 'fixed') {
        selectExpenseTarget('fixed');
    } else {
        renderExpenseList();
    }
    renderBudget();
    updateSingleTargetTotal('fixed');
}