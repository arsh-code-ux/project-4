/**
 * ==========================================================================
 * FEEDBACKFLOW SYSTEM STATE CONTROLLER & DOM ENGINE (SPA)
 * ==========================================================================
 */

// --- Global Application State ---
const state = {
  token: localStorage.getItem('token') || null,
  user: JSON.parse(localStorage.getItem('user')) || null,
  feedbacks: [],
  stats: null,
  currentView: 'dashboard', // default startup view
  activeFilters: {
    search: '',
    category: '',
    status: '',
    sort: '-createdAt'
  }
};

// --- DOM Cache Elements ---
const DOM = {
  authContainer: document.getElementById('auth-container'),
  appContainer: document.getElementById('app-container'),
  
  // Auth Form Elements
  loginForm: document.getElementById('login-form'),
  registerForm: document.getElementById('register-form'),
  loginCard: document.getElementById('login-card'),
  registerCard: document.getElementById('register-card'),
  toggleRegister: document.getElementById('toggle-register'),
  toggleLogin: document.getElementById('toggle-login'),
  
  // Navigation Hook Elements
  navLinks: document.querySelectorAll('.nav-link'),
  sidebarToggle: document.getElementById('sidebar-toggle'),
  sidebarClose: document.getElementById('sidebar-close'),
  sidebar: document.querySelector('.sidebar'),
  pageTitle: document.getElementById('page-title'),
  dbStatusBadge: document.getElementById('db-status-badge'),
  dbErrorBanner: document.getElementById('db-error-banner'),
  
  // User Profile Badges
  sidebarUserAvatar: document.getElementById('sidebar-user-avatar'),
  sidebarUsername: document.getElementById('sidebar-username'),
  sidebarUserRole: document.getElementById('sidebar-user-role'),
  headerUsername: document.getElementById('header-username'),
  btnLogout: document.getElementById('btn-logout'),
  
  // Metrics DOM Hook
  statTotal: document.getElementById('stat-total'),
  statRating: document.getElementById('stat-rating'),
  statStarsContainer: document.getElementById('stat-stars-container'),
  statReview: document.getElementById('stat-review'),
  statResolved: document.getElementById('stat-resolved'),
  
  // Filters & Board hooks
  boardSearch: document.getElementById('board-search'),
  filterCategory: document.getElementById('filter-category'),
  filterStatus: document.getElementById('filter-status'),
  filterSort: document.getElementById('filter-sort'),
  boardLoading: document.getElementById('board-loading'),
  boardEmpty: document.getElementById('board-empty'),
  feedbackListHook: document.getElementById('feedback-list-hook'),
  
  // Modals Actions Hook
  modalSubmitFeedback: document.getElementById('modal-submit-feedback'),
  modalSubmitClose: document.getElementById('modal-submit-close'),
  modalSubmitCancel: document.getElementById('modal-submit-cancel'),
  feedbackSubmissionForm: document.getElementById('feedback-submission-form'),
  btnSubmitFeedbackList: document.querySelectorAll('.btn-submit-feedback'),
  feedbackModalTitle: document.getElementById('feedback-modal-title'),
  editFeedbackId: document.getElementById('edit-feedback-id'),
  btnSubmitAction: document.getElementById('btn-submit-action'),
  
  // Admin Action Modal Hook
  modalAdminActions: document.getElementById('modal-admin-actions'),
  modalAdminClose: document.getElementById('modal-admin-close'),
  modalAdminCancel: document.getElementById('modal-admin-cancel'),
  adminActionForm: document.getElementById('admin-action-form'),
  adminFeedbackId: document.getElementById('admin-feedback-id'),
  adminResponseText: document.getElementById('admin-response-text'),
  
  // Notification hook
  toastContainer: document.getElementById('toast-container')
};

// ==========================================================================
// CENTRAL TOAST NOTIFICATION MODULE
// ==========================================================================
function showToast(title, message, type = 'success') {
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  
  const iconClass = type === 'success' 
    ? 'fa-solid fa-circle-check' 
    : type === 'error' 
      ? 'fa-solid fa-circle-xmark' 
      : 'fa-solid fa-triangle-exclamation';

  toast.innerHTML = `
    <div class="toast-icon"><i class="${iconClass}"></i></div>
    <div class="toast-body">
      <span class="toast-title">${title}</span>
      <span class="toast-message">${message}</span>
    </div>
  `;

  DOM.toastContainer.appendChild(toast);

  // Auto-remove toast after 4.5 seconds
  setTimeout(() => {
    toast.classList.add('hide');
    setTimeout(() => {
      toast.remove();
    }, 300);
  }, 4500);
}

// ==========================================================================
// CORE API GATEWAY AJAX CALLS
// ==========================================================================
async function apiRequest(endpoint, options = {}) {
  const url = `${window.location.origin}${endpoint}`;
  
  // Default headers mapping
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {})
  };

  // Append JWT bearer authorization token if active session is recorded
  if (state.token) {
    headers['Authorization'] = `Bearer ${state.token}`;
  }

  const fetchOptions = {
    ...options,
    headers
  };

  try {
    const response = await fetch(url, fetchOptions);
    const result = await response.json();
    
    // Check if token session has expired or is blocked
    if (response.status === 401 && state.token) {
      showToast('Session Expired', 'Please log in again.', 'warning');
      logout();
      throw new Error('Unauthorized');
    }

    if (!response.ok) {
      throw new Error(result.error || 'Server error occurred');
    }

    return result;
  } catch (error) {
    if (error.message !== 'Unauthorized') {
      console.error('[API Failure URL]:', url, error);
    }
    throw error;
  }
}

// --- Dynamic DB Offline Banner Helper ---
async function verifyDatabaseSync() {
  try {
    const health = await apiRequest('/api/health');
    DOM.dbStatusBadge.innerHTML = `
      <span class="status-dot green"></span>
      <span class="status-text text-muted">DB Synced</span>
    `;
    DOM.dbErrorBanner.classList.add('hidden');
  } catch (error) {
    DOM.dbStatusBadge.innerHTML = `
      <span class="status-dot red"></span>
      <span class="status-text text-muted">Offline Mode</span>
    `;
    DOM.dbErrorBanner.classList.remove('hidden');
  }
}

// ==========================================================================
// USER AUTH FLOW MODULES
// ==========================================================================
async function handleLogin(e) {
  e.preventDefault();
  const email = document.getElementById('login-email').value;
  const password = document.getElementById('login-password').value;

  try {
    const data = await apiRequest('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password })
    });

    state.token = data.token;
    state.user = data.user;
    
    localStorage.setItem('token', data.token);
    localStorage.setItem('user', JSON.stringify(data.user));

    showToast('Success', `Welcome back, ${state.user.username}!`, 'success');
    DOM.loginForm.reset();
    initializeWorkspace();
  } catch (error) {
    showToast('Authentication Failed', error.message, 'error');
  }
}

async function handleRegister(e) {
  e.preventDefault();
  const username = document.getElementById('register-username').value;
  const email = document.getElementById('register-email').value;
  const password = document.getElementById('register-password').value;
  const role = document.querySelector('input[name="role"]:checked').value;

  try {
    const data = await apiRequest('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ username, email, password, role })
    });

    state.token = data.token;
    state.user = data.user;
    
    localStorage.setItem('token', data.token);
    localStorage.setItem('user', JSON.stringify(data.user));

    showToast('Account Created', `Successfully signed up as ${state.user.username}!`, 'success');
    DOM.registerForm.reset();
    initializeWorkspace();
  } catch (error) {
    showToast('Registration Error', error.message, 'error');
  }
}

function logout() {
  state.token = null;
  state.user = null;
  localStorage.removeItem('token');
  localStorage.removeItem('user');

  // Toggle visible containers
  DOM.appContainer.classList.remove('active');
  DOM.authContainer.classList.add('active');
  switchView('dashboard');
}

// Toggle visual auth screens (Login vs Sign-up)
function toggleAuthCards(cardToShow) {
  if (cardToShow === 'register') {
    DOM.loginCard.classList.remove('active');
    setTimeout(() => {
      DOM.loginCard.style.display = 'none';
      DOM.registerCard.style.display = 'block';
      setTimeout(() => DOM.registerCard.classList.add('active'), 50);
    }, 300);
  } else {
    DOM.registerCard.classList.remove('active');
    setTimeout(() => {
      DOM.registerCard.style.display = 'none';
      DOM.loginCard.style.display = 'block';
      setTimeout(() => DOM.loginCard.classList.add('active'), 50);
    }, 300);
  }
}

// ==========================================================================
// SPA ROUTING VIEW MODULES
// ==========================================================================
function switchView(viewName) {
  state.currentView = viewName;

  // Toggle active styling in navigation menu links
  DOM.navLinks.forEach(link => {
    if (link.getAttribute('data-view') === viewName) {
      link.classList.add('active');
    } else {
      link.classList.remove('active');
    }
  });

  // Switch display elements
  document.querySelectorAll('.app-view').forEach(view => {
    if (view.id === `view-${viewName}`) {
      view.classList.add('active');
    } else {
      view.classList.remove('active');
    }
  });

  // Title overrides
  if (viewName === 'dashboard') {
    DOM.pageTitle.innerText = 'Analytics Dashboard';
    loadDashboardStats();
  } else if (viewName === 'feedboard') {
    DOM.pageTitle.innerText = 'Feedback Pipeline Board';
    loadFeedbacksBoard();
  }

  // Auto close sidebar on mobile
  if (window.innerWidth <= 992) {
    DOM.sidebar.classList.remove('active');
  }
}

// ==========================================================================
// METRICS & DASHBOARD DOM RENDERERS
// ==========================================================================
async function loadDashboardStats() {
  try {
    const res = await apiRequest('/api/feedback/stats');
    const stats = res.data;
    state.stats = stats;

    // Fill counts
    DOM.statTotal.innerText = stats.total;
    DOM.statRating.innerText = stats.averageRating.toFixed(1);
    DOM.statReview.innerText = stats.statuses.under_review + stats.statuses.planned + stats.statuses.in_progress;
    DOM.statResolved.innerText = stats.statuses.resolved;

    // Draw animated stars in widgets
    renderStarsHTML(DOM.statStarsContainer, stats.averageRating);

    // Call Chart.js engine
    if (window.updateCharts) {
      window.updateCharts(stats.categories, stats.statuses);
    }
  } catch (error) {
    console.error('Failed to load stats:', error.message);
  }
}

function renderStarsHTML(container, rating) {
  container.innerHTML = '';
  const roundedRating = Math.round(rating);
  for (let i = 1; i <= 5; i++) {
    const star = document.createElement('i');
    if (i <= roundedRating) {
      star.className = 'fa-solid fa-star';
    } else {
      star.className = 'fa-regular fa-star';
    }
    container.appendChild(star);
  }
}

// ==========================================================================
// FEEDBACKCRUD BOARD DOM BUILDERS
// ==========================================================================
async function loadFeedbacksBoard() {
  DOM.boardLoading.classList.remove('hidden');
  DOM.boardEmpty.classList.add('hidden');
  DOM.feedbackListHook.innerHTML = '';

  const { search, category, status, sort } = state.activeFilters;
  
  // Construct dynamic query string filters
  let queryParams = `?sort=${sort}`;
  if (search) queryParams += `&search=${encodeURIComponent(search)}`;
  if (category) queryParams += `&category=${category}`;
  if (status) queryParams += `&status=${status}`;

  try {
    const res = await apiRequest(`/api/feedback${queryParams}`);
    state.feedbacks = res.data;

    DOM.boardLoading.classList.add('hidden');

    if (state.feedbacks.length === 0) {
      DOM.boardEmpty.classList.remove('hidden');
      return;
    }

    state.feedbacks.forEach(item => {
      const card = buildFeedbackCardDOM(item);
      DOM.feedbackListHook.appendChild(card);
    });
  } catch (error) {
    DOM.boardLoading.classList.add('hidden');
    showToast('Retrieval Error', 'Failed to retrieve feedbacks.', 'error');
  }
}

function buildFeedbackCardDOM(item) {
  const card = document.createElement('div');
  card.className = 'feedback-card glass-card';
  card.id = `feedback-card-${item._id}`;

  const ratingStars = Array.from({ length: 5 }, (_, i) => 
    `<i class="${i < item.rating ? 'fa-solid fa-star' : 'fa-regular fa-star'}"></i>`
  ).join('');

  const readableDate = new Date(item.createdAt).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  });

  // Role authorization logic: Show CRUD buttons contextually
  const isOwner = state.user && item.user && (item.user._id === state.user.id || item.user === state.user.id);
  const isAdmin = state.user && state.user.role === 'admin';
  const isPending = item.status === 'pending';

  let actionButtonsHTML = '';
  
  if (isAdmin) {
    // Admins can execute review cycles & delete
    actionButtonsHTML = `
      <button class="btn-admin" onclick="openAdminActionModal('${item._id}')">
        <i class="fa-solid fa-sliders"></i> Review Entry
      </button>
      <button class="btn-icon delete-btn" onclick="deleteFeedback('${item._id}')" title="Delete Feedback">
        <i class="fa-solid fa-trash-can"></i>
      </button>
    `;
  } else if (isOwner) {
    // Users can edit (only if pending) and delete
    actionButtonsHTML = `
      ${isPending ? `
        <button class="btn-icon edit-btn" onclick="openEditFeedbackModal('${item._id}')" title="Edit Feedback">
          <i class="fa-solid fa-pen-to-square"></i>
        </button>
      ` : ''}
      <button class="btn-icon delete-btn" onclick="deleteFeedback('${item._id}')" title="Delete Feedback">
        <i class="fa-solid fa-trash-can"></i>
      </button>
    `;
  }

  // Map category code to elegant string
  const categoryLabelMap = {
    bug: 'Bug Report',
    feature_request: 'Feature Request',
    improvement: 'Product Improvement',
    other: 'Other Suggestion'
  };

  // Check if admin response is populated
  const adminResponseHTML = item.adminResponse ? `
    <div class="admin-response-block">
      <div class="resp-header">
        <i class="fa-solid fa-reply-all"></i>
        <span>Official response from Engineering team:</span>
      </div>
      <div class="resp-body">${item.adminResponse}</div>
    </div>
  ` : '';

  const authorInit = item.user && item.user.username 
    ? item.user.username.charAt(0).toUpperCase() 
    : 'U';
  const authorName = item.user && item.user.username 
    ? item.user.username 
    : 'Anonymous';

  card.innerHTML = `
    <div class="feedback-card-top">
      <div class="feedback-meta-badges">
        <span class="badge-cat ${item.category}">${categoryLabelMap[item.category] || item.category}</span>
        <span class="badge-status ${item.status}">${item.status.replace('_', ' ')}</span>
      </div>
      <div class="feedback-stars">${ratingStars}</div>
    </div>
    <h2>${escapeHTML(item.title)}</h2>
    <p class="feedback-desc-p">${escapeHTML(item.description)}</p>
    
    ${adminResponseHTML}

    <div class="feedback-card-footer">
      <div class="post-author">
        <div class="author-dot">${authorInit}</div>
        <span>Submitted by <strong class="text-white">${escapeHTML(authorName)}</strong></span>
      </div>
      <div class="feedback-actions">
        <span class="post-date"><i class="fa-regular fa-clock"></i> ${readableDate}</span>
        ${actionButtonsHTML}
      </div>
    </div>
  `;

  return card;
}

// XSS Sanitization Helper
function escapeHTML(str) {
  if (!str) return '';
  return str.replace(/[&<>'"]/g, 
    tag => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      "'": '&#39;',
      '"': '&quot;'
    }[tag] || tag)
  );
}

// ==========================================================================
// FEEDBACKACTIONS INTERACTIVITY (CREATION / EDITS / DELETIONS)
// ==========================================================================

// --- Form submission action controller (Create/Edit Suggestion) ---
async function handleFeedbackSubmit(e) {
  e.preventDefault();
  
  const id = DOM.editFeedbackId.value;
  const title = document.getElementById('feedback-title').value;
  const category = document.getElementById('feedback-category').value;
  const rating = document.querySelector('input[name="stars"]:checked').value;
  const description = document.getElementById('feedback-desc').value;

  const payload = { title, category, rating: Number(rating), description };
  const isEditing = id !== '';

  try {
    const url = isEditing ? `/api/feedback/${id}` : '/api/feedback';
    const method = isEditing ? 'PUT' : 'POST';

    await apiRequest(url, {
      method,
      body: JSON.stringify(payload)
    });

    showToast(
      isEditing ? 'Feedback Updated' : 'Feedback Submitted',
      isEditing ? 'Your suggestion has been modified.' : 'Thank you for sharing your feedback!',
      'success'
    );

    closeModal('submit');
    if (state.currentView === 'feedboard') {
      loadFeedbacksBoard();
    } else {
      switchView('feedboard');
    }
  } catch (error) {
    showToast('Submission Error', error.message, 'error');
  }
}

// --- Admin status & response update controller ---
async function handleAdminActionSubmit(e) {
  e.preventDefault();
  const id = DOM.adminFeedbackId.value;
  const status = document.querySelector('input[name="admin-status"]:checked').value;
  const adminResponse = DOM.adminResponseText.value;

  try {
    await apiRequest(`/api/feedback/${id}`, {
      method: 'PUT',
      body: JSON.stringify({ status, adminResponse })
    });

    showToast('Settings Saved', 'Feedback ticket updated successfully.', 'success');
    closeModal('admin');
    loadFeedbacksBoard();
  } catch (error) {
    showToast('Admin Error', error.message, 'error');
  }
}

// --- Delete ticket controller ---
async function deleteFeedback(id) {
  if (!confirm('Are you absolutely sure you want to delete this feedback ticket? This cannot be undone.')) {
    return;
  }

  try {
    await apiRequest(`/api/feedback/${id}`, {
      method: 'DELETE'
    });

    showToast('Ticket Removed', 'Feedback entry was successfully deleted.', 'success');
    
    // Quick DOM animation removal
    const card = document.getElementById(`feedback-card-${id}`);
    if (card) {
      card.style.opacity = '0';
      card.style.transform = 'translateY(15px)';
      setTimeout(() => {
        card.remove();
        if (DOM.feedbackListHook.children.length === 0) {
          DOM.boardEmpty.classList.remove('hidden');
        }
      }, 300);
    }
  } catch (error) {
    showToast('Deletion Failed', error.message, 'error');
  }
}

// ==========================================================================
// MODAL CONTROLS MODULE
// ==========================================================================
function openSubmitFeedbackModal() {
  DOM.feedbackSubmissionForm.reset();
  DOM.editFeedbackId.value = '';
  DOM.feedbackModalTitle.innerText = 'Submit Feedback';
  DOM.btnSubmitAction.innerText = 'Submit Suggestion';
  
  // Uncheck stars
  document.querySelectorAll('input[name="stars"]').forEach(inp => inp.checked = false);
  
  DOM.modalSubmitFeedback.classList.add('active');
}

async function openEditFeedbackModal(id) {
  DOM.feedbackSubmissionForm.reset();
  DOM.editFeedbackId.value = id;
  DOM.feedbackModalTitle.innerText = 'Modify Your Suggestion';
  DOM.btnSubmitAction.innerText = 'Save Changes';

  try {
    const data = await apiRequest(`/api/feedback/${id}`);
    const item = data.data;

    document.getElementById('feedback-title').value = item.title;
    document.getElementById('feedback-category').value = item.category;
    document.getElementById('feedback-desc').value = item.description;

    const starInput = document.getElementById(`star${item.rating}`);
    if (starInput) starInput.checked = true;

    DOM.modalSubmitFeedback.classList.add('active');
  } catch (error) {
    showToast('Load Error', 'Failed to retrieve ticket info.', 'error');
  }
}

async function openAdminActionModal(id) {
  DOM.adminActionForm.reset();
  DOM.adminFeedbackId.value = id;

  try {
    const data = await apiRequest(`/api/feedback/${id}`);
    const item = data.data;

    const statusRadio = document.querySelector(`input[name="admin-status"][value="${item.status}"]`);
    if (statusRadio) statusRadio.checked = true;

    DOM.adminResponseText.value = item.adminResponse || '';

    DOM.modalAdminActions.classList.add('active');
  } catch (error) {
    showToast('Load Error', 'Failed to retrieve management context.', 'error');
  }
}

function closeModal(modalType) {
  if (modalType === 'submit') {
    DOM.modalSubmitFeedback.classList.remove('active');
  } else if (modalType === 'admin') {
    DOM.modalAdminActions.classList.remove('active');
  }
}

// Make modal openers globally visible for raw HTML onclick declarations
window.openEditFeedbackModal = openEditFeedbackModal;
window.openAdminActionModal = openAdminActionModal;
window.deleteFeedback = deleteFeedback;

// ==========================================================================
// WORKSPACE LAUNCH & STATE SYNC
// ==========================================================================
async function initializeWorkspace() {
  // Toggle visible containers
  DOM.authContainer.classList.remove('active');
  DOM.appContainer.classList.add('active');

  // Load user profile meta
  DOM.sidebarUsername.innerText = state.user.username;
  DOM.sidebarUserRole.innerText = state.user.role;
  DOM.sidebarUserAvatar.innerText = state.user.username.charAt(0).toUpperCase();
  DOM.headerUsername.innerText = state.user.username;

  // Toggle sidebar items contextually based on user role
  const isStaff = state.user.role === 'admin';
  if (isStaff) {
    DOM.sidebarUserRole.className = 'role-badge staff-admin-badge';
  } else {
    DOM.sidebarUserRole.className = 'role-badge';
  }

  // Load database validation indicator
  verifyDatabaseSync();

  // Load start view
  switchView('dashboard');
}

// --- App Bootstrap ---
document.addEventListener('DOMContentLoaded', () => {
  // 1. Check Session State
  if (state.token && state.user) {
    initializeWorkspace();
  } else {
    DOM.authContainer.classList.add('active');
    DOM.appContainer.classList.remove('active');
  }

  // 2. Bind Auth Forms Listeners
  DOM.loginForm.addEventListener('submit', handleLogin);
  DOM.registerForm.addEventListener('submit', handleRegister);
  
  DOM.toggleRegister.addEventListener('click', (e) => {
    e.preventDefault();
    toggleAuthCards('register');
  });
  DOM.toggleLogin.addEventListener('click', (e) => {
    e.preventDefault();
    toggleAuthCards('login');
  });

  // 3. Bind Sidebar Navigation Actions
  DOM.navLinks.forEach(link => {
    link.addEventListener('click', (e) => {
      e.preventDefault();
      const view = link.getAttribute('data-view');
      switchView(view);
    });
  });

  // 4. Bind Sidebar Responsive Triggers
  DOM.sidebarToggle.addEventListener('click', () => {
    DOM.sidebar.classList.add('active');
  });
  DOM.sidebarClose.addEventListener('click', () => {
    DOM.sidebar.classList.remove('active');
  });
  DOM.btnLogout.addEventListener('click', logout);

  // 5. Bind CRUD Actions & Modals Trigger
  DOM.btnSubmitFeedbackList.forEach(btn => {
    btn.addEventListener('click', openSubmitFeedbackModal);
  });
  DOM.modalSubmitClose.addEventListener('click', () => closeModal('submit'));
  DOM.modalSubmitCancel.addEventListener('click', () => closeModal('submit'));
  DOM.feedbackSubmissionForm.addEventListener('submit', handleFeedbackSubmit);

  // 6. Bind Admin Action Forms Modals
  DOM.modalAdminClose.addEventListener('click', () => closeModal('admin'));
  DOM.modalAdminCancel.addEventListener('click', () => closeModal('admin'));
  DOM.adminActionForm.addEventListener('submit', handleAdminActionSubmit);

  // 7. Bind Board Search & Filters Controllers
  DOM.boardSearch.addEventListener('input', debounce((e) => {
    state.activeFilters.search = e.target.value;
    loadFeedbacksBoard();
  }, 350));

  DOM.filterCategory.addEventListener('change', (e) => {
    state.activeFilters.category = e.target.value;
    loadFeedbacksBoard();
  });

  DOM.filterStatus.addEventListener('change', (e) => {
    state.activeFilters.status = e.target.value;
    loadFeedbacksBoard();
  });

  DOM.filterSort.addEventListener('change', (e) => {
    state.activeFilters.sort = e.target.value;
    loadFeedbacksBoard();
  });

  // Debouncing helper function to throttle rapid keystrokes in search bar
  function debounce(func, delay) {
    let timeout;
    return function (...args) {
      clearTimeout(timeout);
      timeout = setTimeout(() => func.apply(this, args), delay);
    };
  }
});
