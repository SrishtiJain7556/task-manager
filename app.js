// ─── STATE ───────────────────────────────────────────────────────────────────
let currentUser  = null;
let tasks        = [];
let editingTaskId = null;
let deletingTaskId = null;
let activeFilter = 'all';
let activePriority = 'all';

// ─── STORAGE HELPERS ─────────────────────────────────────────────────────────
function saveUser(u)   { localStorage.setItem('tf_user', JSON.stringify(u)); }
function loadUser()    { return JSON.parse(localStorage.getItem('tf_user') || 'null'); }
function saveTasks()   { localStorage.setItem('tf_tasks_' + currentUser.email, JSON.stringify(tasks)); }
function loadTasks()   { return JSON.parse(localStorage.getItem('tf_tasks_' + currentUser.email) || '[]'); }

// ─── AUTH ─────────────────────────────────────────────────────────────────────
let isSignUp = false;

function toggleAuthMode() {
  isSignUp = !isSignUp;
  document.getElementById('authTitle').textContent     = isSignUp ? 'Create account' : 'Welcome back';
  document.getElementById('authSubtitle').textContent  = isSignUp ? 'Start managing your tasks today' : 'Sign in to continue managing your tasks';
  document.getElementById('authSubmitBtn').textContent = isSignUp ? 'Create Account' : 'Sign In';
  document.getElementById('authToggleText').textContent = isSignUp ? 'Already have an account?' : "Don't have an account?";
  document.getElementById('authToggleBtn').textContent  = isSignUp ? 'Sign in' : 'Create one';
  document.getElementById('nameGroup').style.display    = isSignUp ? 'block' : 'none';
  document.getElementById('authError').classList.add('hidden');
}

function showAuthError(msg) {
  const el = document.getElementById('authError');
  el.textContent = msg;
  el.classList.remove('hidden');
}

function handleAuth() {
  const email    = document.getElementById('emailInput').value.trim();
  const password = document.getElementById('passwordInput').value;
  const name     = document.getElementById('nameInput').value.trim();

  if (!email || !email.includes('@')) return showAuthError('Please enter a valid email.');
  if (password.length < 6) return showAuthError('Password must be at least 6 characters.');
  if (isSignUp && !name)   return showAuthError('Please enter your name.');

  const stored = JSON.parse(localStorage.getItem('tf_account_' + email) || 'null');

  if (isSignUp) {
    if (stored) return showAuthError('Account already exists. Please sign in.');
    const user = { email, name };
    localStorage.setItem('tf_account_' + email, JSON.stringify({ password, name }));
    loginUser(user);
  } else {
    if (!stored) return showAuthError('No account found. Please sign up first.');
    if (stored.password !== password) return showAuthError('Incorrect password.');
    loginUser({ email, name: stored.name });
  }
}

function loginUser(user) {
  currentUser = user;
  saveUser(user);
  tasks = loadTasks();

  // populate UI
  const avatar = (user.name || user.email).charAt(0).toUpperCase();
  document.getElementById('userAvatar').textContent = avatar;
  document.getElementById('userName').textContent   = user.name || user.email.split('@')[0];
  document.getElementById('userEmail').textContent  = user.email;

  document.getElementById('authOverlay').classList.add('hidden');
  document.getElementById('app').classList.remove('hidden');

  updatePageDate();
  renderTasks();
}

function logout() {
  currentUser = null;
  tasks = [];
  localStorage.removeItem('tf_user');
  document.getElementById('app').classList.add('hidden');
  document.getElementById('authOverlay').classList.remove('hidden');
  document.getElementById('emailInput').value = '';
  document.getElementById('passwordInput').value = '';
  document.getElementById('authError').classList.add('hidden');
}

// ─── DATE ─────────────────────────────────────────────────────────────────────
function updatePageDate() {
  const opts = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
  document.getElementById('pageDate').textContent = new Date().toLocaleDateString('en-US', opts);
}

// ─── TASK CRUD ────────────────────────────────────────────────────────────────
function generateId() { return 'task_' + Date.now() + '_' + Math.random().toString(36).substr(2, 6); }

function openTaskModal(taskId = null) {
  editingTaskId = taskId;
  const modal = document.getElementById('taskModal');
  document.getElementById('modalTitle').textContent = taskId ? 'Edit Task' : 'New Task';

  if (taskId) {
    const t = tasks.find(x => x.id === taskId);
    document.getElementById('taskTitle').value    = t.title;
    document.getElementById('taskDesc').value     = t.desc || '';
    document.getElementById('taskPriority').value = t.priority;
    document.getElementById('taskStatus').value   = t.status;
    document.getElementById('taskDue').value      = t.due || '';
  } else {
    document.getElementById('taskTitle').value    = '';
    document.getElementById('taskDesc').value     = '';
    document.getElementById('taskPriority').value = 'medium';
    document.getElementById('taskStatus').value   = 'pending';
    document.getElementById('taskDue').value      = '';
  }

  modal.classList.remove('hidden');
  setTimeout(() => document.getElementById('taskTitle').focus(), 50);
}

function closeTaskModal() {
  document.getElementById('taskModal').classList.add('hidden');
  editingTaskId = null;
}

function saveTask() {
  const title = document.getElementById('taskTitle').value.trim();
  if (!title) { showToast('Please enter a task title.'); return; }

  const data = {
    title,
    desc:     document.getElementById('taskDesc').value.trim(),
    priority: document.getElementById('taskPriority').value,
    status:   document.getElementById('taskStatus').value,
    due:      document.getElementById('taskDue').value,
  };

  if (editingTaskId) {
    const idx = tasks.findIndex(x => x.id === editingTaskId);
    tasks[idx] = { ...tasks[idx], ...data, updatedAt: Date.now() };
    showToast('Task updated ✓');
  } else {
    tasks.unshift({ ...data, id: generateId(), createdAt: Date.now() });
    showToast('Task created ✓');
  }

  saveTasks();
  closeTaskModal();
  renderTasks();
}

function promptDelete(taskId) {
  deletingTaskId = taskId;
  document.getElementById('deleteConfirm').classList.remove('hidden');
}

function cancelDelete() {
  deletingTaskId = null;
  document.getElementById('deleteConfirm').classList.add('hidden');
}

function doDelete() {
  tasks = tasks.filter(t => t.id !== deletingTaskId);
  saveTasks();
  cancelDelete();
  renderTasks();
  showToast('Task deleted');
}

function cycleStatus(taskId) {
  const t = tasks.find(x => x.id === taskId);
  const cycle = ['pending', 'in-progress', 'done'];
  const next = cycle[(cycle.indexOf(t.status) + 1) % cycle.length];
  t.status = next; t.updatedAt = Date.now();
  saveTasks(); renderTasks();
  showToast('Status → ' + next.replace('-', ' '));
}

// ─── RENDER ───────────────────────────────────────────────────────────────────
function getFilteredTasks() {
  const q = document.getElementById('searchInput').value.toLowerCase();
  return tasks.filter(t => {
    const statusOk   = activeFilter === 'all' || t.status === activeFilter;
    const priorityOk = activePriority === 'all' || t.priority === activePriority;
    const searchOk   = !q || t.title.toLowerCase().includes(q) || (t.desc || '').toLowerCase().includes(q);
    return statusOk && priorityOk && searchOk;
  });
}

function formatDue(due) {
  if (!due) return '';
  const d = new Date(due + 'T00:00:00');
  const today = new Date(); today.setHours(0,0,0,0);
  const diff = Math.round((d - today) / 86400000);
  if (diff < 0) return { text: `${Math.abs(diff)}d overdue`, overdue: true };
  if (diff === 0) return { text: 'Due today', overdue: false };
  if (diff === 1) return { text: 'Tomorrow', overdue: false };
  return { text: d.toLocaleDateString('en-US', { month:'short', day:'numeric' }), overdue: false };
}

function renderTasks() {
  const filtered = getFilteredTasks();
  const grid = document.getElementById('taskGrid');
  const empty = document.getElementById('emptyState');

  // update badges
  const counts = { all: tasks.length, pending: 0, 'in-progress': 0, done: 0 };
  tasks.forEach(t => counts[t.status]++);
  Object.keys(counts).forEach(k => {
    const el = document.getElementById('badge-' + k);
    if (el) el.textContent = counts[k];
  });

  // update progress bar
  const done = counts['done'], total = tasks.length;
  const pct  = total ? Math.round((done / total) * 100) : 0;
  document.getElementById('progressFill').style.width = pct + '%';
  document.getElementById('statDone').textContent  = done;
  document.getElementById('statTotal').textContent = total;

  if (filtered.length === 0) {
    grid.innerHTML = '';
    empty.classList.remove('hidden');
    return;
  }
  empty.classList.add('hidden');

  grid.innerHTML = filtered.map(t => {
    const due = t.due ? formatDue(t.due) : null;
    const statusLabel = { pending: 'Pending', 'in-progress': 'In Progress', done: 'Done' }[t.status];
    return `
      <div class="task-card priority-${t.priority} status-${t.status}"
           onclick="cycleStatus('${t.id}')"
           style="animation-delay:${Math.random()*0.1}s">
        <div class="task-card-top">
          <div class="task-title">${escHtml(t.title)}</div>
          <div class="task-actions" onclick="event.stopPropagation()">
            <button class="task-action-btn" onclick="openTaskModal('${t.id}')" title="Edit">✏️</button>
            <button class="task-action-btn delete" onclick="promptDelete('${t.id}')" title="Delete">🗑️</button>
          </div>
        </div>
        ${t.desc ? `<div class="task-desc">${escHtml(t.desc)}</div>` : ''}
        <div class="task-meta">
          <span class="task-status-badge">${statusLabel}</span>
          ${due ? `<span class="task-due${due.overdue ? ' overdue' : ''}">${due.text}</span>` : ''}
        </div>
      </div>`;
  }).join('');
}

function escHtml(str) {
  return str.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

// ─── TOAST ────────────────────────────────────────────────────────────────────
let toastTimer = null;
function showToast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.add('hidden'), 2500);
}

// ─── PAGE TITLE SYNC ─────────────────────────────────────────────────────────
const filterTitles = { all: 'All Tasks', pending: 'Pending', 'in-progress': 'In Progress', done: 'Done' };

// ─── EVENT LISTENERS ──────────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {

  // Auth
  document.getElementById('authSubmitBtn').addEventListener('click', handleAuth);
  document.getElementById('authToggleBtn').addEventListener('click', toggleAuthMode);
  document.getElementById('logoutBtn').addEventListener('click', logout);

  // Enter key in auth inputs
  ['emailInput','passwordInput','nameInput'].forEach(id => {
    document.getElementById(id).addEventListener('keydown', e => { if (e.key === 'Enter') handleAuth(); });
  });

  // New task
  document.getElementById('addTaskBtn').addEventListener('click', () => openTaskModal());
  document.getElementById('closeModal').addEventListener('click', closeTaskModal);
  document.getElementById('cancelModal').addEventListener('click', closeTaskModal);
  document.getElementById('saveTask').addEventListener('click', saveTask);

  // Save on Enter in title field
  document.getElementById('taskTitle').addEventListener('keydown', e => { if (e.key === 'Enter') saveTask(); });

  // Delete confirm
  document.getElementById('cancelDelete').addEventListener('click', cancelDelete);
  document.getElementById('confirmDelete').addEventListener('click', doDelete);

  // Close modals on overlay click
  document.getElementById('taskModal').addEventListener('click', e => { if (e.target === document.getElementById('taskModal')) closeTaskModal(); });
  document.getElementById('deleteConfirm').addEventListener('click', e => { if (e.target === document.getElementById('deleteConfirm')) cancelDelete(); });

  // Sidebar filter nav
  document.querySelectorAll('.nav-item').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.nav-item').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      activeFilter = btn.dataset.filter;
      document.getElementById('pageTitle').textContent = filterTitles[activeFilter] || 'Tasks';
      // close sidebar on mobile
      document.querySelector('.sidebar').classList.remove('open');
      renderTasks();
    });
  });

  // Priority chips
  document.querySelectorAll('.chip').forEach(chip => {
    chip.addEventListener('click', () => {
      document.querySelectorAll('.chip').forEach(c => c.classList.remove('active'));
      chip.classList.add('active');
      activePriority = chip.dataset.priority;
      renderTasks();
    });
  });

  // Search
  document.getElementById('searchInput').addEventListener('input', renderTasks);

  // Mobile menu
  document.getElementById('mobileMenuBtn').addEventListener('click', () => {
    document.querySelector('.sidebar').classList.toggle('open');
  });

  // Close sidebar when clicking outside on mobile
  document.querySelector('.main-content').addEventListener('click', () => {
    document.querySelector('.sidebar').classList.remove('open');
  });

  // Auto-login if session exists
  const saved = loadUser();
  if (saved) {
    loginUser(saved);
  }
});