package handler

import (
	"bytes"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"

	"my-test-project/backend/store"
)

// setupTestHandler creates a handler backed by a fresh in-memory store.
func setupTestHandler() http.Handler {
	mux := http.NewServeMux()
	h := New(store.New())
	h.RegisterRoutes(mux)
	return mux
}

func TestListTodos_Empty(t *testing.T) {
	req := httptest.NewRequest(http.MethodGet, "/api/todos", nil)
	rec := httptest.NewRecorder()
	setupTestHandler().ServeHTTP(rec, req)

	if rec.Code != http.StatusOK {
		t.Fatalf("expected 200, got %d", rec.Code)
	}
	var todos []interface{}
	if err := json.NewDecoder(rec.Body).Decode(&todos); err != nil {
		t.Fatalf("decode error: %v", err)
	}
	if len(todos) != 0 {
		t.Fatalf("expected empty list, got %d items", len(todos))
	}
}

func TestCreateTodo_Success(t *testing.T) {
	body := bytes.NewBufferString(`{"title":"Buy groceries"}`)
	req := httptest.NewRequest(http.MethodPost, "/api/todos", body)
	req.Header.Set("Content-Type", "application/json")
	rec := httptest.NewRecorder()
	setupTestHandler().ServeHTTP(rec, req)

	if rec.Code != http.StatusCreated {
		t.Fatalf("expected 201, got %d", rec.Code)
	}
	var resp map[string]interface{}
	if err := json.NewDecoder(rec.Body).Decode(&resp); err != nil {
		t.Fatalf("decode error: %v", err)
	}
	if resp["title"] != "Buy groceries" {
		t.Fatalf("unexpected title: %v", resp["title"])
	}
	if resp["completed"] != false {
		t.Fatalf("expected completed=false, got %v", resp["completed"])
	}
	if resp["id"] == nil {
		t.Fatal("expected non-nil id")
	}
}

func TestCreateTodo_MissingTitle(t *testing.T) {
	body := bytes.NewBufferString(`{}`)
	req := httptest.NewRequest(http.MethodPost, "/api/todos", body)
	req.Header.Set("Content-Type", "application/json")
	rec := httptest.NewRecorder()
	setupTestHandler().ServeHTTP(rec, req)

	if rec.Code != http.StatusBadRequest {
		t.Fatalf("expected 400, got %d", rec.Code)
	}
}

func TestCreateTodo_InvalidBody(t *testing.T) {
	body := bytes.NewBufferString(`{invalid json}`)
	req := httptest.NewRequest(http.MethodPost, "/api/todos", body)
	req.Header.Set("Content-Type", "application/json")
	rec := httptest.NewRecorder()
	setupTestHandler().ServeHTTP(rec, req)

	if rec.Code != http.StatusBadRequest {
		t.Fatalf("expected 400, got %d", rec.Code)
	}
}

func TestGetTodo_Success(t *testing.T) {
	h := setupTestHandler()

	body := bytes.NewBufferString(`{"title":"Test todo"}`)
	createReq := httptest.NewRequest(http.MethodPost, "/api/todos", body)
	createReq.Header.Set("Content-Type", "application/json")
	createRec := httptest.NewRecorder()
	h.ServeHTTP(createRec, createReq)

	var created map[string]interface{}
	if err := json.NewDecoder(createRec.Body).Decode(&created); err != nil {
		t.Fatalf("decode error: %v", err)
	}
	expectedID := int(created["id"].(float64))

	req := httptest.NewRequest(http.MethodGet, "/api/todos/1", nil)
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, req)

	if rec.Code != http.StatusOK {
		t.Fatalf("expected 200, got %d", rec.Code)
	}
	var resp map[string]interface{}
	if err := json.NewDecoder(rec.Body).Decode(&resp); err != nil {
		t.Fatalf("decode error: %v", err)
	}
	if resp["title"] != "Test todo" {
		t.Fatalf("unexpected title: %v", resp["title"])
	}
	if expectedID != 1 {
		t.Fatalf("expected id 1, got %d", expectedID)
	}
}

func TestGetTodo_NotFound(t *testing.T) {
	req := httptest.NewRequest(http.MethodGet, "/api/todos/999", nil)
	rec := httptest.NewRecorder()
	setupTestHandler().ServeHTTP(rec, req)

	if rec.Code != http.StatusNotFound {
		t.Fatalf("expected 404, got %d", rec.Code)
	}
}

func TestGetTodo_InvalidID(t *testing.T) {
	req := httptest.NewRequest(http.MethodGet, "/api/todos/abc", nil)
	rec := httptest.NewRecorder()
	setupTestHandler().ServeHTTP(rec, req)

	if rec.Code != http.StatusBadRequest {
		t.Fatalf("expected 400, got %d", rec.Code)
	}
}

func TestUpdateTodo_Success(t *testing.T) {
	h := setupTestHandler()

	body := bytes.NewBufferString(`{"title":"Original"}`)
	createReq := httptest.NewRequest(http.MethodPost, "/api/todos", body)
	createReq.Header.Set("Content-Type", "application/json")
	h.ServeHTTP(httptest.NewRecorder(), createReq)

	updateBody := bytes.NewBufferString(`{"title":"Updated","completed":true}`)
	req := httptest.NewRequest(http.MethodPut, "/api/todos/1", updateBody)
	req.Header.Set("Content-Type", "application/json")
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, req)

	if rec.Code != http.StatusOK {
		t.Fatalf("expected 200, got %d", rec.Code)
	}
	var resp map[string]interface{}
	if err := json.NewDecoder(rec.Body).Decode(&resp); err != nil {
		t.Fatalf("decode error: %v", err)
	}
	if resp["title"] != "Updated" {
		t.Fatalf("unexpected title: %v", resp["title"])
	}
	if resp["completed"] != true {
		t.Fatalf("expected completed=true, got %v", resp["completed"])
	}
}

func TestUpdateTodo_NotFound(t *testing.T) {
	body := bytes.NewBufferString(`{"title":"Updated","completed":true}`)
	req := httptest.NewRequest(http.MethodPut, "/api/todos/999", body)
	req.Header.Set("Content-Type", "application/json")
	rec := httptest.NewRecorder()
	setupTestHandler().ServeHTTP(rec, req)

	if rec.Code != http.StatusNotFound {
		t.Fatalf("expected 404, got %d", rec.Code)
	}
}

func TestDeleteTodo_Success(t *testing.T) {
	h := setupTestHandler()

	body := bytes.NewBufferString(`{"title":"To delete"}`)
	createReq := httptest.NewRequest(http.MethodPost, "/api/todos", body)
	createReq.Header.Set("Content-Type", "application/json")
	h.ServeHTTP(httptest.NewRecorder(), createReq)

	req := httptest.NewRequest(http.MethodDelete, "/api/todos/1", nil)
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, req)

	if rec.Code != http.StatusNoContent {
		t.Fatalf("expected 204, got %d", rec.Code)
	}

	getReq := httptest.NewRequest(http.MethodGet, "/api/todos/1", nil)
	getRec := httptest.NewRecorder()
	h.ServeHTTP(getRec, getReq)

	if getRec.Code != http.StatusNotFound {
		t.Fatalf("expected 404 after delete, got %d", getRec.Code)
	}
}

func TestDeleteTodo_NotFound(t *testing.T) {
	req := httptest.NewRequest(http.MethodDelete, "/api/todos/999", nil)
	rec := httptest.NewRecorder()
	setupTestHandler().ServeHTTP(rec, req)

	if rec.Code != http.StatusNotFound {
		t.Fatalf("expected 404, got %d", rec.Code)
	}
}

func TestListTodos_AfterCreate(t *testing.T) {
	h := setupTestHandler()

	body := bytes.NewBufferString(`{"title":"First"}`)
	createReq := httptest.NewRequest(http.MethodPost, "/api/todos", body)
	createReq.Header.Set("Content-Type", "application/json")
	h.ServeHTTP(httptest.NewRecorder(), createReq)

	body2 := bytes.NewBufferString(`{"title":"Second"}`)
	createReq2 := httptest.NewRequest(http.MethodPost, "/api/todos", body2)
	createReq2.Header.Set("Content-Type", "application/json")
	h.ServeHTTP(httptest.NewRecorder(), createReq2)

	req := httptest.NewRequest(http.MethodGet, "/api/todos", nil)
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, req)

	if rec.Code != http.StatusOK {
		t.Fatalf("expected 200, got %d", rec.Code)
	}
	var todos []map[string]interface{}
	if err := json.NewDecoder(rec.Body).Decode(&todos); err != nil {
		t.Fatalf("decode error: %v", err)
	}
	if len(todos) != 2 {
		t.Fatalf("expected 2 todos, got %d", len(todos))
	}
}