/**
 * To-Do App - Application Logic
 * Vanilla JavaScript (no frameworks).
 *
 * Core logic (API client + helpers) is exported so it can be unit-tested with
 * Jest. The DOM bootstrap at the bottom only runs in a browser environment.
 */

/* -------------------------------------------------------------------------- */
/*  Config                                                                     */
/* -------------------------------------------------------------------------- */

const DEFAULT_API_BASE_URL = 'http://localhost:8080/api/todos';

/**
 * Resolve the API base URL. Can be overridden at runtime by setting
 * `window.API_BASE_URL` (e.g. injected via a config file in production).
 */
export function resolveApiBaseUrl(override) {
  if (override) return override;
  if (typeof window !== 'undefined' && window.API_BASE_URL) {
    return window.API_BASE_URL;
  }
  return DEFAULT_API_BASE_URL;
}

/* -------------------------------------------------------------------------- */
/*  API Client                                                                 */
/* -------------------------------------------------------------------------- */

/**
 * Centralized fetch wrapper with JSON handling and error normalization.
 * @returns {Promise<object>} parsed JSON response
 */
async function request(url, options = {}) {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });

  if (!res.ok) {
    let detail = `${res.status} ${res.statusText}`;
    try {
      const body = await res.json();
      if (body && body.error) detail = body.error;
    } catch (_) {
      /* response had no JSON body - keep default detail */
    }
    throw new Error(`Request failed: ${detail}`);
  }

  // 204 No Content (e.g. successful DELETE) has no body.
  if (res.status === 204) return null;
  return res.json();
}

/** Fetch all todos from the backend. */
export async function fetchTodos(baseUrl) {
  const url = resolveApiBaseUrl(baseUrl);
  return request(url, { method: 'GET' });
}

/** Create a new todo. */
export async function createTodo(title, baseUrl) {
  const url = resolveApiBaseUrl(baseUrl);
  return request(url, {
    method: 'POST',
    body: JSON.stringify({ title }),
  });
}

/** Update an existing todo (title and/or completed status). */
export async function updateTodo(id, data, baseUrl) {
  const base = resolveApiBaseUrl(baseUrl);
  return request(`${base}/${id}`, {
    method: 'PUT',
    body: JSON.stringify(data),
  });
}

/** Delete a todo by id. */
export async function deleteTodo(id, baseUrl) {
  const base = resolveApiBaseUrl(baseUrl);
  return request(`${base}/${id}`, { method: 'DELETE' });
}

/* -------------------------------------------------------------------------- */
/*  Pure Helpers (unit-testable)                                               */
/* -------------------------------------------------------------------------- */

/**
 * Filter a list of todos by status.
 * @param {Array} todos
 * @param {'all'|'active'|'completed'} filter
 * @returns {Array}
 */
export function filterTodos(todos, filter) {
  if (!Array.isArray(todos)) return [];
  switch (filter) {
    case 'active':
      return todos.filter((t) => !t.completed);
    case 'completed':
      return todos.filter((t) => t.completed);
    case 'all':
    default:
      return todos.slice();
  }
}

/** Escape a string for safe insertion into HTML attributes/text. */
export function escapeHtml(str) {
  if (str == null) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** Format a count summary for the footer. */
export function formatCount(active, completed) {
  const parts = [];
  parts.push(`${active} item${active === 1 ? '' : 's'} left`);
  if (completed > 0) {
    parts.push(`${completed} completed`);
  }
  return parts.join(' • ');
}

/* -------------------------------------------------------------------------- */
/*  DOM Application                                                            */
/* -------------------------------------------------------------------------- */

// Default API implementation - uses the exported client functions.
// Injectable for testing (dependency injection).
const defaultApi = { fetchTodos, createTodo, updateTodo, deleteTodo };

class TodoApp {
  constructor(root = document, api = defaultApi) {
    this.root = root;
    this.api = api;
    this.todos = [];
    this.filter = 'all';
    this.loading = false;

    // Cache DOM nodes.
    this.form = root.getElementById('todo-form');
    this.input = root.getElementById('todo-input');
    this.list = root.getElementById('todo-list');
    this.message = root.getElementById('message');
    this.loadingEl = root.getElementById('loading');
    this.emptyState = root.getElementById('empty-state');
    this.footer = root.getElementById('todo-footer');
    this.countEl = root.getElementById('todo-count');
    this.clearBtn = root.getElementById('clear-completed');
    this.filterBtns = root.querySelectorAll('.filters__btn');
  }

  init() {
    this.bindEvents();
    this.loadTodos();
  }

  bindEvents() {
    this.form.addEventListener('submit', (e) => {
      e.preventDefault();
      this.handleAdd();
    });

    this.filterBtns.forEach((btn) => {
      btn.addEventListener('click', () => this.setFilter(btn.dataset.filter));
    });

    this.clearBtn.addEventListener('click', () => this.handleClearCompleted());
  }

  /* ----- API interactions ----- */

  async loadTodos() {
    this.setLoading(true);
    try {
      this.todos = await this.api.fetchTodos();
      this.render();
    } catch (err) {
      this.showMessage(err.message, 'error');
    } finally {
      this.setLoading(false);
    }
  }

  async handleAdd() {
    const title = this.input.value.trim();
    if (!title) return;

    this.form.querySelector('button[type="submit"]').disabled = true;
    try {
      const created = await this.api.createTodo(title);
      this.todos.push(created);
      this.input.value = '';
      this.render();
    } catch (err) {
      this.showMessage(err.message, 'error');
    } finally {
      this.form.querySelector('button[type="submit"]').disabled = false;
    }
  }

  async handleToggle(id, completed) {
    try {
      const updated = await this.api.updateTodo(id, { completed });
      const idx = this.todos.findIndex((t) => t.id === id);
      if (idx !== -1) this.todos[idx] = updated;
      this.render();
    } catch (err) {
      this.showMessage(err.message, 'error');
      this.render();
    }
  }

  async handleDelete(id) {
    try {
      await this.api.deleteTodo(id);
      this.todos = this.todos.filter((t) => t.id !== id);
      this.render();
    } catch (err) {
      this.showMessage(err.message, 'error');
    }
  }

  async handleSave(id, newTitle) {
    const title = newTitle.trim();
    if (!title) return;
    try {
      const updated = await this.api.updateTodo(id, { title });
      const idx = this.todos.findIndex((t) => t.id === id);
      if (idx !== -1) this.todos[idx] = updated;
      this.render();
    } catch (err) {
      this.showMessage(err.message, 'error');
      this.render();
    }
  }

  async handleClearCompleted() {
    const completed = this.todos.filter((t) => t.completed);
    if (completed.length === 0) return;
    try {
      await Promise.all(completed.map((t) => this.api.deleteTodo(t.id)));
      this.todos = this.todos.filter((t) => !t.completed);
      this.render();
      this.showMessage(`Cleared ${completed.length} completed item${completed.length === 1 ? '' : 's'}.`, 'success');
    } catch (err) {
      this.showMessage(err.message, 'error');
    }
  }

  /* ----- UI helpers ----- */

  setFilter(filter) {
    this.filter = filter;
    this.filterBtns.forEach((btn) => {
      btn.classList.toggle('filters__btn--active', btn.dataset.filter === filter);
    });
    this.render();
  }

  setLoading(loading) {
    this.loading = loading;
    this.loadingEl.hidden = !loading;
    if (loading) this.hideMessage();
  }

  showMessage(text, type = 'error') {
    this.message.textContent = text;
    this.message.className = `message message--${type}`;
    this.message.hidden = false;
  }

  hideMessage() {
    this.message.hidden = true;
    this.message.textContent = '';
  }

  startEdit(id) {
    // Find the list item by data-id without constructing a CSS selector
    // (avoids dependency on CSS.escape, which is unavailable in some envs).
    const itemEl = Array.from(this.list.children).find(
      (el) => el.dataset && el.dataset.id === String(id)
    );
    if (!itemEl) return;
    const titleEl = itemEl.querySelector('.todo-item__title');
    const actionsEl = itemEl.querySelector('.todo-item__actions');
    const currentTitle = titleEl.textContent;

    const input = document.createElement('input');
    input.type = 'text';
    input.className = 'todo-item__edit-input';
    input.value = currentTitle;
    input.maxLength = 200;

    titleEl.replaceWith(input);
    input.focus();
    input.setSelectionRange(input.value.length, input.value.length);

    // Replace edit/delete buttons with save/cancel.
    actionsEl.innerHTML = '';
    const saveBtn = document.createElement('button');
    saveBtn.type = 'button';
    saveBtn.className = 'todo-item__btn todo-item__btn--save';
    saveBtn.textContent = 'Save';
    const cancelBtn = document.createElement('button');
    cancelBtn.type = 'button';
    cancelBtn.className = 'todo-item__btn todo-item__btn--delete';
    cancelBtn.textContent = 'Cancel';

    actionsEl.append(saveBtn, cancelBtn);

    const commit = () => this.handleSave(id, input.value);
    saveBtn.addEventListener('click', commit);
    cancelBtn.addEventListener('click', () => this.render());
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') commit();
      if (e.key === 'Escape') this.render();
    });
  }

  /* ----- Rendering ----- */

  render() {
    const visible = filterTodos(this.todos, this.filter);
    this.list.innerHTML = '';

    if (visible.length === 0) {
      this.emptyState.hidden = false;
      this.footer.hidden = true;
    } else {
      this.emptyState.hidden = true;
      visible.forEach((todo) => this.list.appendChild(this.createItemElement(todo)));
      this.renderFooter();
    }
  }

  renderFooter() {
    const active = this.todos.filter((t) => !t.completed).length;
    const completed = this.todos.filter((t) => t.completed).length;
    this.countEl.textContent = formatCount(active, completed);
    this.clearBtn.disabled = completed === 0;
    this.footer.hidden = false;
  }

  /**
   * Build a todo list item using the DOM API (no innerHTML for user data)
   * to prevent XSS.
   */
  createItemElement(todo) {
    const li = document.createElement('li');
    li.className = 'todo-item';
    if (todo.completed) li.classList.add('todo-item--completed');
    li.dataset.id = todo.id;

    // Checkbox.
    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.className = 'todo-item__checkbox';
    checkbox.checked = !!todo.completed;
    checkbox.setAttribute('aria-label', 'Mark as completed');
    checkbox.addEventListener('change', () =>
      this.handleToggle(todo.id, checkbox.checked)
    );

    // Title (safe text assignment).
    const title = document.createElement('span');
    title.className = 'todo-item__title';
    title.textContent = todo.title || '';

    // Action buttons.
    const actions = document.createElement('div');
    actions.className = 'todo-item__actions';

    const editBtn = document.createElement('button');
    editBtn.type = 'button';
    editBtn.className = 'todo-item__btn todo-item__btn--edit';
    editBtn.textContent = 'Edit';
    editBtn.addEventListener('click', () => this.startEdit(todo.id));

    const deleteBtn = document.createElement('button');
    deleteBtn.type = 'button';
    deleteBtn.className = 'todo-item__btn todo-item__btn--delete';
    deleteBtn.textContent = 'Delete';
    deleteBtn.setAttribute('aria-label', 'Delete todo');
    deleteBtn.addEventListener('click', () => this.handleDelete(todo.id));

    actions.append(editBtn, deleteBtn);
    li.append(checkbox, title, actions);
    return li;
  }
}

/* -------------------------------------------------------------------------- */
/*  Browser bootstrap                                                          */
/* -------------------------------------------------------------------------- */

if (typeof document !== 'undefined') {
  document.addEventListener('DOMContentLoaded', () => {
    const app = new TodoApp(document);
    app.init();
    // Expose for debugging / manual testing in the console.
    window.__todoApp = app;
  });
}

export { TodoApp };