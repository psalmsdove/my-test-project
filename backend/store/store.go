package store

import (
	"sync"
	"time"

	"my-test-project/backend/model"
)

// Store is a thread-safe in-memory data store for todos.
type Store struct {
	mu     sync.RWMutex
	todos  map[int]model.Todo
	nextID int
}

// New creates a new in-memory Store.
func New() *Store {
	return &Store{
		todos:  make(map[int]model.Todo),
		nextID: 1,
	}
}

// List returns all todos.
func (s *Store) List() []model.Todo {
	s.mu.RLock()
	defer s.mu.RUnlock()

	todos := make([]model.Todo, 0, len(s.todos))
	for _, t := range s.todos {
		todos = append(todos, t)
	}
	return todos
}

// Get returns a todo by ID.
func (s *Store) Get(id int) (model.Todo, bool) {
	s.mu.RLock()
	defer s.mu.RUnlock()
	t, ok := s.todos[id]
	return t, ok
}

// Create adds a new todo and returns it.
func (s *Store) Create(title string) model.Todo {
	s.mu.Lock()
	defer s.mu.Unlock()

	todo := model.Todo{
		ID:        s.nextID,
		Title:     title,
		Completed: false,
		CreatedAt: time.Now(),
	}
	s.todos[s.nextID] = todo
	s.nextID++
	return todo
}

// Update modifies an existing todo. Returns the updated todo and whether it existed.
func (s *Store) Update(id int, title string, completed bool) (model.Todo, bool) {
	s.mu.Lock()
	defer s.mu.Unlock()

	existing, ok := s.todos[id]
	if !ok {
		return model.Todo{}, false
	}
	existing.Title = title
	existing.Completed = completed
	s.todos[id] = existing
	return existing, true
}

// Delete removes a todo by ID. Returns whether it existed.
func (s *Store) Delete(id int) bool {
	s.mu.Lock()
	defer s.mu.Unlock()

	if _, ok := s.todos[id]; !ok {
		return false
	}
	delete(s.todos, id)
	return true
}