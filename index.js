
// نظام جرد مستشفى الرازي - Vanilla JS Core
// تطوير Alzoz OS

// --- قاعدة البيانات (IndexedDB) ---
const DB_NAME = 'AlRaziHospitalDB_v2';
const DB_VERSION = 1;
let db;

function initDB() {
    return new Promise((resolve, reject) => {
        const request = indexedDB.open(DB_NAME, DB_VERSION);
        request.onupgradeneeded = (e) => {
            const db = e.target.result;
            if (!db.objectStoreNames.contains('items')) db.createObjectStore('items', { keyPath: 'id' });
            if (!db.objectStoreNames.contains('transactions')) db.createObjectStore('transactions', { keyPath: 'id' });
            if (!db.objectStoreNames.contains('users')) db.createObjectStore('users', { keyPath: 'id' });
        };
        request.onsuccess = (e) => {
            db = e.target.result;
            seedAdmin();
            resolve();
        };
        request.onerror = () => reject('فشل فتح قاعدة البيانات');
    });
}

async function seedAdmin() {
    const admin = await getData('users', 'admin');
    if (!admin) {
        await saveData('users', { id: 'admin', username: 'admin', password: '0000', displayName: 'مدير النظام', role: 'ADMIN' });
    }
}

// دالة عامة لحفظ البيانات
function saveData(storeName, data) {
    return new Promise((resolve) => {
        const tx = db.transaction(storeName, 'readwrite');
        tx.objectStore(storeName).put(data);
        tx.oncomplete = () => resolve();
    });
}

// دالة عامة لجلب البيانات
function getData(storeName, id) {
    return new Promise((resolve) => {
        const tx = db.transaction(storeName, 'readonly');
        const req = tx.objectStore(storeName).get(id);
        req.onsuccess = () => resolve(req.result);
    });
}

// دالة جلب كل البيانات
function getAllData(storeName) {
    return new Promise((resolve) => {
        const tx = db.transaction(storeName, 'readonly');
        const req = tx.objectStore(storeName).getAll();
        req.onsuccess = () => resolve(req.result);
    });
}

// --- إدارة الحالة (State) ---
let currentUser = null;

// --- واجهة المستخدم (UI Controls) ---
function switchTab(tabId) {
    document.querySelectorAll('.tab-content').forEach(el => el.classList.add('hidden-tab'));
    document.getElementById(`tab-${tabId}`).classList.remove('hidden-tab');
    
    document.querySelectorAll('.nav-item').forEach(el => {
        el.classList.remove('active', 'bg-medical-blue', 'text-white', 'shadow-lg');
        el.classList.add('text-slate-500');
    });
    
    const activeBtn = document.querySelector(`[data-tab="${tabId}"]`);
    activeBtn.classList.add('active', 'bg-medical-blue', 'text-white', 'shadow-lg');
    activeBtn.classList.remove('text-slate-500');

    renderTab(tabId);
}

// --- ريندر الجداول والبيانات ---
async function renderTab(tabId) {
    if (tabId === 'dashboard') {
        const items = await getAllData('items');
        const txs = await getAllData('transactions');
        const today = new Date().toISOString().split('T')[0];
        const todayTxs = txs.filter(t => t.timestamp.startsWith(today));

        document.getElementById('stat-total-items').textContent = items.length;
        document.getElementById('stat-today-in').textContent = todayTxs.filter(t => t.type === 'INBOUND').length;
        document.getElementById('stat-today-out').textContent = todayTxs.filter(t => t.type === 'OUTBOUND').length;
        
        const lowStock = items.filter(i => i.currentQuantity < 10);
        document.getElementById('stat-low-stock').textContent = lowStock.length;

        const table = document.getElementById('low-stock-table');
        table.innerHTML = lowStock.map(i => `
            <tr>
                <td class="p-4 font-mono text-xs text-slate-400">${i.code}</td>
                <td class="p-4 font-bold text-slate-700">${i.name}</td>
                <td class="p-4 text-center font-black text-red-500">${i.currentQuantity}</td>
                <td class="p-4"><span class="px-2 py-0.5 bg-red-50 text-red-500 rounded-full text-[10px] font-black">حرج</span></td>
            </tr>
        `).join('');
    }

    if (tabId === 'inventory') {
        const items = await getAllData('items');
        const table = document.getElementById('inventory-table');
        table.innerHTML = items.map(i => `
            <tr>
                <td class="p-4 font-mono text-xs">${i.code}</td>
                <td class="p-4 font-bold text-slate-800">${i.name}</td>
                <td class="p-4"><span class="bg-slate-100 px-2 py-0.5 rounded text-[10px] font-bold">${i.category}</span></td>
                <td class="p-4 text-center font-black text-medical-darkBlue">${i.currentQuantity}</td>
                <td class="p-4 text-xs text-slate-400">${i.unit}</td>
                <td class="p-4"><button class="text-slate-300 hover:text-medical-blue transition-colors">تعديل</button></td>
            </tr>
        `).join('');
    }

    if (tabId === 'transactions') {
        const items = await getAllData('items');
        const select = document.getElementById('tx-item-select');
        select.innerHTML = '<option value="">-- اختر صنف طبي --</option>' + 
            items.map(i => `<option value="${i.id}">${i.name} (${i.currentQuantity} ${i.unit})</option>`).join('');
    }

    if (tabId === 'history') {
        const txs = await getAllData('transactions');
        const table = document.getElementById('history-table');
        txs.sort((a,b) => new Date(b.timestamp) - new Date(a.timestamp));
        table.innerHTML = txs.map(t => `
            <tr>
                <td class="p-4"><span class="px-2 py-1 rounded-full text-[10px] font-black ${t.type === 'INBOUND' ? 'bg-green-50 text-green-600' : 'bg-orange-50 text-orange-600'}">${t.type === 'INBOUND' ? 'وارد' : 'منصرف'}</span></td>
                <td class="p-4 font-bold text-slate-700">${t.itemName}</td>
                <td class="p-4 font-black">${t.quantity}</td>
                <td class="p-4 text-xs font-bold text-slate-400">${new Date(t.timestamp).toLocaleDateString('ar-EG')}</td>
                <td class="p-4 text-xs font-black text-medical-darkBlue">${new Date(t.timestamp).toLocaleTimeString('ar-EG', {hour12: true})}</td>
                <td class="p-4 text-xs font-bold text-slate-500">${t.username}</td>
            </tr>
        `).join('');
    }

    if (tabId === 'reports') {
        const items = await getAllData('items');
        const table = document.getElementById('report-table');
        document.getElementById('report-date').textContent = 'تاريخ الاستخراج: ' + new Date().toLocaleString('ar-EG', {hour12: true});
        table.innerHTML = items.map(i => `
            <tr>
                <td class="p-4 font-mono font-bold text-slate-400">${i.code}</td>
                <td class="p-4 font-black text-slate-800">${i.name}</td>
                <td class="p-4 font-bold text-slate-500 text-sm">${i.category}</td>
                <td class="p-4 text-center font-black text-xl text-medical-darkBlue">${i.currentQuantity}</td>
                <td class="p-4 text-xs font-bold text-slate-300">${i.unit}</td>
            </tr>
        `).join('');
    }

    if (tabId === 'settings') {
        document.getElementById('set-username').value = currentUser.username;
    }
}

// --- إدارة الوقت الحي ---
function startClock() {
    const timeEl = document.getElementById('live-time');
    const dateEl = document.getElementById('live-date');
    setInterval(() => {
        const now = new Date();
        timeEl.textContent = now.toLocaleTimeString('ar-EG', { hour12: true, hour: '2-digit', minute: '2-digit', second: '2-digit' });
        dateEl.textContent = now.toLocaleDateString('ar-EG', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
    }, 1000);
}

// --- المستمعات (Event Listeners) ---
document.getElementById('login-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const user = await getData('users', document.getElementById('username').value);
    const pass = document.getElementById('password').value;
    
    if (user && user.password === pass) {
        currentUser = user;
        document.getElementById('login-screen').classList.add('hidden');
        document.getElementById('main-app').classList.remove('hidden');
        document.getElementById('user-display-name').textContent = user.displayName;
        document.getElementById('user-role').textContent = user.role === 'ADMIN' ? 'مدير النظام' : 'مستخدم';
        startClock();
        switchTab('dashboard');
    } else {
        const err = document.getElementById('login-error');
        err.textContent = 'خطأ في بيانات الدخول، يرجى المحاولة مرة أخرى';
        err.classList.remove('hidden');
    }
});

document.getElementById('logout-btn').addEventListener('click', () => {
    location.reload();
});

document.querySelectorAll('.nav-item').forEach(btn => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
});

document.getElementById('item-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const item = {
        id: crypto.randomUUID(),
        name: document.getElementById('item-name').value,
        code: document.getElementById('item-code').value,
        category: document.getElementById('item-cat').value,
        unit: document.getElementById('item-unit').value,
        currentQuantity: parseInt(document.getElementById('item-qty').value) || 0,
        addedAt: new Date().toISOString()
    };
    await saveData('items', item);
    closeModal('item-modal');
    renderTab('inventory');
});

document.getElementById('transaction-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const itemId = document.getElementById('tx-item-select').value;
    const qty = parseInt(document.getElementById('tx-qty').value);
    const type = document.querySelector('input[name="tx-type"]:checked').value;

    const item = await getData('items', itemId);
    if (type === 'OUTBOUND' && item.currentQuantity < qty) {
        alert('الكمية المطلوبة أكبر من المتوفر!');
        return;
    }

    if (type === 'INBOUND') item.currentQuantity += qty;
    else item.currentQuantity -= qty;

    await saveData('items', item);
    await saveData('transactions', {
        id: crypto.randomUUID(),
        itemId,
        itemName: item.name,
        type,
        quantity: qty,
        timestamp: new Date().toISOString(),
        userId: currentUser.id,
        username: currentUser.displayName
    });

    alert('تم تسجيل العملية بنجاح');
    switchTab('dashboard');
});

document.getElementById('settings-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const newUsername = document.getElementById('set-username').value;
    const newPass = document.getElementById('set-password').value;

    const updatedUser = { ...currentUser, username: newUsername };
    if (newPass) updatedUser.password = newPass;

    if (newUsername !== currentUser.username) {
        // في IndexedDB نستخدم المعرف كمفتاح، إذا تغير نحتاج حذف القديم
        // هنا id هو نفسه username للتبسيط
        const tx = db.transaction('users', 'readwrite');
        tx.objectStore('users').delete(currentUser.id);
        updatedUser.id = newUsername;
    }

    await saveData('users', updatedUser);
    alert('تم تحديث البيانات. يرجى تسجيل الدخول مجدداً بالبيانات الجديدة.');
    location.reload();
});

// --- وظائف المودال المساعدة ---
window.openModal = (id) => document.getElementById(id).classList.remove('hidden');
window.closeModal = (id) => document.getElementById(id).classList.add('hidden');

// البدء
initDB();
