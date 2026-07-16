/**
 * Unit tests for the To-Do app.
 *
 * Covers:
 *  - Pure helper functions (filterTodos, escapeHtml, formatCount)
 *  - API client (fetchTodos, createTodo, updateTodo, deleteTodo) with mocked fetch
 *  - DOM rendering via the TodoApp class (jsdom environment)
 */

const {
  filterTodos,
  escapeHtml,
  formatCount,
  resolveApiBaseUrl,
  fetchTodos,
  createTodo,
  updateTodo,
  deleteTodo,
  TodoApp,
} = require('../app.js');

/* -------------------------------------------------------------------------- */
/*  Test fixtures                                                              */
/* -------------------------------------------------------------------------- */

const TODOS = [
  { id: 1, title: 'Learn Go', completed: false, created_at: '2026-01-01T00:00:00Z' },
  { id: 2, title: 'Build frontend', completed: true, created_at: '2026-01-02T00:00:00Z' },
  { id: 3, title: 'Deploy app', completed: false, created_at: '2026-01-03T00:00:00Z' },
];

/* -------------------------------------------------------------------------- */
/*  Pure helpers                                                               */
/* -------------------------------------------------------------------------- */

describe('filterTodos', () => {
  test('returns all todos for "all" filter', () => {
    expect(filterTodos(TODOS, 'all')).toHaveLength(3);
  });

  test('returns only active todos for "active" filter', () => {
    const result = filterTodos(TODOS, 'active');
    expect(result).toHaveLength(2);
    expect(result.every((t) => !t.completed)).toBe(true);
  });

  test('returns only completed todos for "completed" filter', () => {
    const result = filterTodos(TODOS, 'completed');
    expect(result).toHaveLength(1);
    expect(result[0].completed).toBe(true);
  });

  test('defaults to "all" for unknown filter', () => {
    expect(filterTodos(TODOS, 'unknown')).toHaveLength(3);
  });

  test('returns empty array for non-array input', () => {
    expect(filterTodos(null, 'all')).toEqual([]);
  });

  test('does not mutate the original array', () => {
    const copy = [...TODOS];
    filterTodos(TODOS, 'active');
    expect(TODOS).toEqual(copy);
  });
});

describe('escapeHtml', () => {
  test('escapes HTML special characters', () => {
    expect(escapeHtml('<script>alert("x")</script>')).toBe(
      '&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;'
    );
  });

  test('escapes ampersands', () => {
    expect(escapeHtml('a & b')).toBe('a &amp; b');
  });

  test('escapes single quotes', () => {
    expect(escapeHtml("it's")).toBe('it&#39;s');
  });

  test('returns empty string for null/undefined', () => {
    expect(escapeHtml(null)).toBe('');
    expect(escapeHtml(undefined)).toBe('');
  });

  test('converts non-strings to string', () => {
    expect(escapeHtml(42)).toBe('42');
  });
});

describe('formatCount', () => {
  test('singular form for one active item', () => {
    expect(formatCount(1, 0)).toBe('1 item left');
  });

  test('plural form for multiple active items', () => {
    expect(formatCount(3, 0)).toBe('3 items left');
  });

  test('includes completed count when > 0', () => {
    expect(formatCount(2, 5)).toBe('2 items left • 5 completed');
  });

  test('omits completed count when 0', () => {
    expect(formatCount(0, 0)).toBe('0 items left');
  });
});

describe('resolveApiBaseUrl', () => {
  test('uses override when provided', () => {
    expect(resolveApiBaseUrl('https://custom.example.com/api/todos')).toBe(
      'https://custom.example.com/api/todos'
    );
  });

  test('falls back to default when no override and no window value', () => {
    const saved = window.API_BASE_URL;
    delete window.API_BASE_URL;
    expect(resolveApiBaseUrl()).toBe('http://localhost:8080/api/todos');
    window.API_BASE_URL = saved;
  });

  test('uses window.API_BASE_URL when set', () => {
    const saved = window.API_BASE_URL;
    window.API_BASE_URL = 'https://prod.example.com/api/todos';
    expect(resolveApiBaseUrl()).toBe('https://prod.example.com/api/todos');
    window.API_BASE_URL = saved;
  });
});

/* -------------------------------------------------------------------------- */
/*  API client (mocked fetch)                                                  */
/* -------------------------------------------------------------------------- */

describe('API client', () => {
  const TEST_URL = 'http://test.local/api/todos';

  beforeEach(() => {
    jest.resetAllMocks();
  });

  describe('fetchTodos', () => {
    test('GETs all todos from the base URL', async () => {
      global.fetch = jest.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => TODOS,
      });

      const result = await fetchTodos(TEST_URL);
      expect(fetch).toHaveBeenCalledWith(
        TEST_URL,
        expect.objectContaining({ method: 'GET' })
      );
      expect(result).toEqual(TODOS);
    });
  });

  describe('createTodo', () => {
    test('POSTs a new todo with the given title', async () => {
      const created = { id: 10, title: 'New task', completed: false };
      global.fetch = jest.fn().mockResolvedValue({
        ok: true,
        status: 201,
        json: async () => created,
      });

      const result = await createTodo('New task', TEST_URL);
      expect(fetch).toHaveBeenCalledWith(
        TEST_URL,
        expect.objectContaining({
          method: 'POST',
          body: JSON.stringify({ title: 'New task' }),
        })
      );
      expect(result).toEqual(created);
    });
  });

  describe('updateTodo', () => {
    test('PUTs update to /{id} endpoint', async () => {
      const updated = { ...TODOS[0], completed: true };
      global.fetch = jest.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => updated,
      });

      const result = await updateTodo(1, { completed: true }, TEST_URL);
      expect(fetch).toHaveBeenCalledWith(
        `${TEST_URL}/1`,
        expect.objectContaining({
          method: 'PUT',
          body: JSON.stringify({ completed: true }),
        })
      );
      expect(result).toEqual(updated);
    });
  });

  describe('deleteTodo', () => {
    test('DELETEs the todo at /{id} endpoint', async () => {
      global.fetch = jest.fn().mockResolvedValue({
        ok: true,
        status: 204,
        json: async () => null,
      });

      const result = await deleteTodo(2, TEST_URL);
      expect(fetch).toHaveBeenCalledWith(
        `${TEST_URL}/2`,
        expect.objectContaining({ method: 'DELETE' })
      );
      expect(result).toBeNull();
    });

    test('throws on non-ok response', async () => {
      global.fetch = jest.fn().mockResolvedValue({
        ok: false,
        status: 404,
        statusText: 'Not Found',
        json: async () => ({ error: 'todo not found' }),
      });

      await expect(deleteTodo(999, TEST_URL)).rejects.toThrow(
        'todo not found'
      );
    });

    test('throws with status text when no JSON error body', async () => {
      global.fetch = jest.fn().mockResolvedValue({
        ok: false,
        status: 500,
        statusText: 'Internal Server Error',
        json: async () => {
          throw new Error('no json');
        },
      });

      await expect(deleteTodo(1, TEST_URL)).rejects.toThrow(
        '500 Internal Server Error'
      );
    });
  });
});

/* -------------------------------------------------------------------------- */
/*  DOM rendering (jsdom)                                                      */
/* -------------------------------------------------------------------------- */

describe('TodoApp rendering', () => {
  let app;
  let document;

  beforeEach(() => {
    jest.resetAllMocks();
    // jsdom provides a fresh DOM via the test environment.
    document = window.document;
    document.body.innerHTML = `
      <form id="todo-form"><input id="todo-input" /><button type="submit">Add</button></form>
      <div class="filters">
        <button class="filters__btn filters__btn--active" data-filter="all">All</button>
        <button class="filters__btn" data-filter="active">Active</button>
        <button class="filters__btn" data-filter="completed">Completed</button>
      </div>
      <div id="message" hidden></div>
      <div id="loading" hidden></div>
      <ul id="todo-list"></ul>
      <div id="empty-state" hidden></div>
      <footer id="todo-footer" hidden>
        <span id="todo-count"></span>
        <button id="clear-completed"></button>
      </footer>
    `;
    app = new TodoApp(document);
    app.todos = TODOS.map((t) => ({ ...t }));
  });

  test('renders all todos by default', () => {
    app.render();
    const items = document.querySelectorAll('.todo-item');
    expect(items).toHaveLength(3);
  });

  test('renders only active todos when filter is "active"', () => {
    app.filter = 'active';
    app.render();
    const items = document.querySelectorAll('.todo-item');
    expect(items).toHaveLength(2);
  });

  test('renders only completed todos when filter is "completed"', () => {
    app.filter = 'completed';
    app.render();
    const items = document.querySelectorAll('.todo-item');
    expect(items).toHaveLength(1);
  });

  test('marks completed todo with completed class and checked checkbox', () => {
    app.render();
    const completedItem = document.querySelector('.todo-item--completed');
    expect(completedItem).not.toBeNull();
    const checkbox = completedItem.querySelector('.todo-item__checkbox');
    expect(checkbox.checked).toBe(true);
  });

  test('renders todo titles as text (no HTML injection / XSS-safe)', () => {
    app.todos = [{ id: 1, title: '<img src=x onerror=alert(1)>', completed: false }];
    app.render();
    const titleEl = document.querySelector('.todo-item__title');
    expect(titleEl.textContent).toBe('<img src=x onerror=alert(1)>');
    // No img element should have been created.
    expect(document.querySelector('img')).toBeNull();
  });

  test('shows empty state when no visible todos', () => {
    app.todos = [];
    app.render();
    expect(document.getElementById('empty-state').hidden).toBe(false);
    expect(document.getElementById('todo-footer').hidden).toBe(true);
  });

  test('shows footer with count when todos exist', () => {
    app.render();
    expect(document.getElementById('todo-footer').hidden).toBe(false);
    expect(document.getElementById('todo-count').textContent).toContain('items left');
  });

  test('disables clear-completed when no completed todos', () => {
    app.todos = [{ id: 1, title: 'Only active', completed: false }];
    app.render();
    expect(document.getElementById('clear-completed').disabled).toBe(true);
  });

  test('setFilter updates active filter button', () => {
    app.setFilter('active');
    const activeBtn = document.querySelector('[data-filter="active"]');
    const allBtn = document.querySelector('[data-filter="all"]');
    expect(activeBtn.classList.contains('filters__btn--active')).toBe(true);
    expect(allBtn.classList.contains('filters__btn--active')).toBe(false);
  });

  test('showMessage displays error text', () => {
    app.showMessage('Something broke', 'error');
    const msg = document.getElementById('message');
    expect(msg.hidden).toBe(false);
    expect(msg.textContent).toBe('Something broke');
    expect(msg.className).toContain('message--error');
  });
});

/* -------------------------------------------------------------------------- */
/*  TodoApp interactions (with mocked API)                                     */
/* -------------------------------------------------------------------------- */

function setupDom() {
  window.document.body.innerHTML = `
    <form id="todo-form"><input id="todo-input" /><button type="submit">Add</button></form>
    <div class="filters">
      <button class="filters__btn filters__btn--active" data-filter="all">All</button>
      <button class="filters__btn" data-filter="active">Active</button>
      <button class="filters__btn" data-filter="completed">Completed</button>
    </div>
    <div id="message" hidden></div>
    <div id="loading" hidden><span class="loading__spinner"></span><span>Loading...</span></div>
    <ul id="todo-list"></ul>
    <div id="empty-state" hidden></div>
    <footer id="todo-footer" hidden>
      <span id="todo-count"></span>
      <button id="clear-completed"></button>
    </footer>
  `;
}

function makeMockApi(overrides = {}) {
  return {
    fetchTodos: jest.fn().mockResolvedValue([]),
    createTodo: jest.fn(),
    updateTodo: jest.fn(),
    deleteTodo: jest.fn().mockResolvedValue(null),
    ...overrides,
  };
}

describe('TodoApp interactions', () => {
  let app;
  let api;

  beforeEach(() => {
    jest.resetAllMocks();
    setupDom();
    api = makeMockApi();
    app = new TodoApp(window.document, api);
    app.todos = TODOS.map((t) => ({ ...t }));
  });

  describe('loadTodos', () => {
    test('loads and renders todos on success', async () => {
      api.fetchTodos.mockResolvedValue(TODOS);
      await app.loadTodos();
      expect(api.fetchTodos).toHaveBeenCalled();
      expect(window.document.querySelectorAll('.todo-item')).toHaveLength(3);
      expect(app.loading).toBe(false);
    });

    test('shows error message on failure', async () => {
      api.fetchTodos.mockRejectedValue(new Error('Network down'));
      await app.loadTodos();
      const msg = window.document.getElementById('message');
      expect(msg.hidden).toBe(false);
      expect(msg.textContent).toBe('Network down');
    });

    test('toggles loading state', async () => {
      api.fetchTodos.mockResolvedValue([]);
      const promise = app.loadTodos();
      expect(app.loading).toBe(true);
      expect(window.document.getElementById('loading').hidden).toBe(false);
      await promise;
      expect(app.loading).toBe(false);
      expect(window.document.getElementById('loading').hidden).toBe(true);
    });
  });

  describe('handleAdd', () => {
    test('does nothing when input is empty', async () => {
      app.input.value = '   ';
      await app.handleAdd();
      expect(api.createTodo).not.toHaveBeenCalled();
    });

    test('creates todo, clears input, and re-renders', async () => {
      const created = { id: 99, title: 'New', completed: false };
      api.createTodo.mockResolvedValue(created);
      app.input.value = 'New';
      await app.handleAdd();
      expect(api.createTodo).toHaveBeenCalledWith('New');
      expect(app.todos).toContainEqual(created);
      expect(app.input.value).toBe('');
    });

    test('shows error on failure', async () => {
      api.createTodo.mockRejectedValue(new Error('Create failed'));
      app.input.value = 'New';
      await app.handleAdd();
      expect(window.document.getElementById('message').textContent).toBe('Create failed');
    });

    test('re-enables submit button after failure', async () => {
      api.createTodo.mockRejectedValue(new Error('fail'));
      app.input.value = 'New';
      const btn = app.form.querySelector('button[type="submit"]');
      await app.handleAdd();
      expect(btn.disabled).toBe(false);
    });
  });

  describe('handleToggle', () => {
    test('updates todo completed state via API', async () => {
      const updated = { ...TODOS[0], completed: true };
      api.updateTodo.mockResolvedValue(updated);
      await app.handleToggle(1, true);
      expect(api.updateTodo).toHaveBeenCalledWith(1, { completed: true });
      expect(app.todos[0].completed).toBe(true);
    });

    test('shows error and re-renders on failure', async () => {
      api.updateTodo.mockRejectedValue(new Error('Toggle failed'));
      await app.handleToggle(1, true);
      expect(window.document.getElementById('message').textContent).toBe('Toggle failed');
    });
  });

  describe('handleDelete', () => {
    test('removes todo from list on success', async () => {
      await app.handleDelete(2);
      expect(api.deleteTodo).toHaveBeenCalledWith(2);
      expect(app.todos.find((t) => t.id === 2)).toBeUndefined();
    });

    test('shows error on failure', async () => {
      api.deleteTodo.mockRejectedValue(new Error('Delete failed'));
      await app.handleDelete(1);
      expect(window.document.getElementById('message').textContent).toBe('Delete failed');
    });
  });

  describe('handleSave', () => {
    test('does nothing when title is empty', async () => {
      await app.handleSave(1, '   ');
      expect(api.updateTodo).not.toHaveBeenCalled();
    });

    test('updates todo title via API', async () => {
      const updated = { ...TODOS[0], title: 'Updated' };
      api.updateTodo.mockResolvedValue(updated);
      await app.handleSave(1, 'Updated');
      expect(api.updateTodo).toHaveBeenCalledWith(1, { title: 'Updated' });
      expect(app.todos[0].title).toBe('Updated');
    });

    test('shows error on failure', async () => {
      api.updateTodo.mockRejectedValue(new Error('Save failed'));
      await app.handleSave(1, 'Updated');
      expect(window.document.getElementById('message').textContent).toBe('Save failed');
    });
  });

  describe('handleClearCompleted', () => {
    test('does nothing when no completed todos', async () => {
      app.todos = [{ id: 1, title: 'Active', completed: false }];
      await app.handleClearCompleted();
      expect(api.deleteTodo).not.toHaveBeenCalled();
    });

    test('deletes all completed and shows success message', async () => {
      await app.handleClearCompleted();
      expect(api.deleteTodo).toHaveBeenCalledWith(2);
      expect(app.todos.find((t) => t.completed)).toBeUndefined();
      const msg = window.document.getElementById('message');
      expect(msg.textContent).toContain('Cleared 1 completed item');
      expect(msg.className).toContain('message--success');
    });

    test('pluralizes message for multiple items', async () => {
      app.todos = [
        { id: 1, title: 'a', completed: true },
        { id: 2, title: 'b', completed: true },
      ];
      await app.handleClearCompleted();
      expect(window.document.getElementById('message').textContent).toContain('items');
    });

    test('shows error on failure', async () => {
      api.deleteTodo.mockRejectedValue(new Error('Clear failed'));
      await app.handleClearCompleted();
      expect(window.document.getElementById('message').textContent).toBe('Clear failed');
    });
  });

  describe('startEdit', () => {
    test('replaces title with edit input and shows save/cancel', () => {
      app.render();
      app.startEdit(1);
      const editInput = window.document.querySelector('.todo-item__edit-input');
      expect(editInput).not.toBeNull();
      expect(editInput.value).toBe('Learn Go');
      const editedItem = window.document.querySelector('.todo-item[data-id="1"]');
      const buttons = editedItem.querySelectorAll('.todo-item__actions button');
      expect(buttons).toHaveLength(2);
      expect(buttons[0].textContent).toBe('Save');
      expect(buttons[1].textContent).toBe('Cancel');
    });

    test('does nothing when item element not found', () => {
      expect(() => app.startEdit(9999)).not.toThrow();
    });

    test('save button triggers handleSave', async () => {
      const updated = { ...TODOS[0], title: 'Edited' };
      api.updateTodo.mockResolvedValue(updated);
      app.render();
      app.startEdit(1);
      const editInput = window.document.querySelector('.todo-item__edit-input');
      editInput.value = 'Edited';
      const saveBtn = window.document.querySelector('.todo-item__btn--save');
      saveBtn.click();
      await new Promise((r) => setTimeout(r, 0));
      expect(api.updateTodo).toHaveBeenCalledWith(1, { title: 'Edited' });
    });

    test('cancel button re-renders without saving', async () => {
      app.render();
      app.startEdit(1);
      const cancelBtn = window.document.querySelector('.todo-item__actions button:last-child');
      cancelBtn.click();
      expect(api.updateTodo).not.toHaveBeenCalled();
      // Title should be back to a span (not an input).
      expect(window.document.querySelector('.todo-item__edit-input')).toBeNull();
    });

    test('Enter key commits the edit', async () => {
      const updated = { ...TODOS[0], title: 'Via Enter' };
      api.updateTodo.mockResolvedValue(updated);
      app.render();
      app.startEdit(1);
      const editInput = window.document.querySelector('.todo-item__edit-input');
      editInput.value = 'Via Enter';
      editInput.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Enter' }));
      await new Promise((r) => setTimeout(r, 0));
      expect(api.updateTodo).toHaveBeenCalledWith(1, { title: 'Via Enter' });
    });

    test('Escape key cancels the edit', () => {
      app.render();
      app.startEdit(1);
      const editInput = window.document.querySelector('.todo-item__edit-input');
      editInput.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape' }));
      expect(api.updateTodo).not.toHaveBeenCalled();
      expect(window.document.querySelector('.todo-item__edit-input')).toBeNull();
    });
  });

  describe('UI state helpers', () => {
    test('setLoading hides message when loading', () => {
      app.showMessage('old message', 'error');
      app.setLoading(true);
      expect(window.document.getElementById('message').hidden).toBe(true);
      expect(window.document.getElementById('loading').hidden).toBe(false);
    });

    test('setLoading hides loading indicator when done', () => {
      app.setLoading(false);
      expect(window.document.getElementById('loading').hidden).toBe(true);
    });

    test('hideMessage clears message content', () => {
      app.showMessage('hello', 'error');
      app.hideMessage();
      expect(window.document.getElementById('message').hidden).toBe(true);
      expect(window.document.getElementById('message').textContent).toBe('');
    });

    test('showMessage supports success type', () => {
      app.showMessage('Done', 'success');
      expect(window.document.getElementById('message').className).toContain('message--success');
    });
  });

  describe('createItemElement event wiring', () => {
    test('checkbox change triggers handleToggle', async () => {
      const updated = { ...TODOS[0], completed: true };
      api.updateTodo.mockResolvedValue(updated);
      app.render();
      const checkbox = window.document.querySelector('.todo-item__checkbox');
      checkbox.checked = true;
      checkbox.dispatchEvent(new window.Event('change'));
      await new Promise((r) => setTimeout(r, 0));
      expect(api.updateTodo).toHaveBeenCalledWith(1, { completed: true });
    });

    test('delete button click triggers handleDelete', async () => {
      app.render();
      const deleteBtn = window.document.querySelector('.todo-item__btn--delete');
      deleteBtn.click();
      await new Promise((r) => setTimeout(r, 0));
      expect(api.deleteTodo).toHaveBeenCalled();
    });

    test('edit button click triggers startEdit', () => {
      app.render();
      const editBtn = window.document.querySelector('.todo-item__btn--edit');
      editBtn.click();
      expect(window.document.querySelector('.todo-item__edit-input')).not.toBeNull();
    });
  });

  describe('bindEvents', () => {
    test('form submit triggers handleAdd', async () => {
      const created = { id: 5, title: 'x', completed: false };
      api.createTodo.mockResolvedValue(created);
      app.bindEvents();
      app.input.value = 'x';
      app.form.dispatchEvent(new window.Event('submit'));
      await new Promise((r) => setTimeout(r, 0));
      expect(api.createTodo).toHaveBeenCalledWith('x');
    });

    test('filter button click changes filter', () => {
      app.bindEvents();
      const activeBtn = window.document.querySelector('[data-filter="active"]');
      activeBtn.click();
      expect(app.filter).toBe('active');
      expect(activeBtn.classList.contains('filters__btn--active')).toBe(true);
    });

    test('clear-completed button click triggers handleClearCompleted', async () => {
      app.bindEvents();
      app.render();
      const clearBtn = window.document.getElementById('clear-completed');
      clearBtn.click();
      await new Promise((r) => setTimeout(r, 0));
      expect(api.deleteTodo).toHaveBeenCalled();
    });
  });

  describe('init', () => {
    test('binds events and loads todos', async () => {
      api.fetchTodos.mockResolvedValue(TODOS);
      app.init();
      await new Promise((r) => setTimeout(r, 0));
      expect(api.fetchTodos).toHaveBeenCalled();
      expect(window.document.querySelectorAll('.todo-item')).toHaveLength(3);
    });
  });
});