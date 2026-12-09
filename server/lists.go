package main

import (
	"crypto/rand"
	"database/sql"
	"encoding/hex"

	_ "modernc.org/sqlite"
)

type Item struct {
	ID   string `json:"id"`
	Text string `json:"text"`
	Done bool   `json:"done"`
}

var lists = map[string]bool{"shopping": true, "todos": true}

func openDB(path string) (*sql.DB, error) {
	db, err := sql.Open("sqlite", path+"?_pragma=journal_mode(WAL)&_pragma=busy_timeout(5000)")
	if err != nil {
		return nil, err
	}
	db.SetMaxOpenConns(1) // SQLite has a single writer; avoids SQLITE_BUSY
	_, err = db.Exec(`CREATE TABLE IF NOT EXISTS items (
		id TEXT PRIMARY KEY, list TEXT NOT NULL, text TEXT NOT NULL,
		done INTEGER NOT NULL DEFAULT 0, created INTEGER NOT NULL DEFAULT (unixepoch()));
	CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
	CREATE TABLE IF NOT EXISTS sessions (hash TEXT PRIMARY KEY, user_agent TEXT NOT NULL DEFAULT '',
		created INTEGER NOT NULL DEFAULT (unixepoch()))`)
	return db, err
}

func readLists(db *sql.DB) (map[string][]Item, error) {
	out := map[string][]Item{"shopping": {}, "todos": {}}
	rows, err := db.Query(`SELECT id, list, text, done FROM items ORDER BY created, rowid`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	for rows.Next() {
		var it Item
		var list string
		if err := rows.Scan(&it.ID, &list, &it.Text, &it.Done); err != nil {
			return nil, err
		}
		out[list] = append(out[list], it)
	}
	return out, rows.Err()
}

func addItem(db *sql.DB, list, text string) error {
	b := make([]byte, 8)
	rand.Read(b)
	_, err := db.Exec(`INSERT INTO items (id, list, text) VALUES (?, ?, ?)`, hex.EncodeToString(b), list, text)
	return err
}

func toggleItem(db *sql.DB, list, id string) error {
	_, err := db.Exec(`UPDATE items SET done = 1 - done WHERE list = ? AND id = ?`, list, id)
	return err
}

func clearDone(db *sql.DB, list string) error {
	_, err := db.Exec(`DELETE FROM items WHERE list = ? AND done = 1`, list)
	return err
}

func deleteItem(db *sql.DB, list, id string) error {
	_, err := db.Exec(`DELETE FROM items WHERE list = ? AND id = ?`, list, id)
	return err
}
