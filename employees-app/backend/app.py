from flask import Flask, request, jsonify, send_from_directory
from flask_cors import CORS
import sqlite3
import os

app = Flask(__name__)
CORS(app)

DB_PATH = os.path.join(os.path.dirname(__file__), "employees.db")
FRONTEND_PATH = os.path.join(os.path.dirname(__file__), "..", "frontend")


def get_db():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def init_db():
    with get_db() as conn:
        conn.execute("""
            CREATE TABLE IF NOT EXISTS employees (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                first_name TEXT NOT NULL,
                last_name TEXT NOT NULL,
                position TEXT NOT NULL,
                department TEXT NOT NULL,
                email TEXT NOT NULL UNIQUE,
                phone TEXT,
                hire_date TEXT NOT NULL,
                salary REAL NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        """)
        conn.commit()


# Serve frontend
@app.route("/")
def index():
    return send_from_directory(FRONTEND_PATH, "index.html")


@app.route("/<path:filename>")
def static_files(filename):
    return send_from_directory(FRONTEND_PATH, filename)


# API: получить всех сотрудников
@app.get("/api/employees")
def get_employees():
    with get_db() as conn:
        rows = conn.execute("SELECT * FROM employees ORDER BY id DESC").fetchall()
    return jsonify([dict(r) for r in rows])


# API: добавить сотрудника
@app.post("/api/employees")
def create_employee():
    data = request.json
    required = ["first_name", "last_name", "position", "department", "email", "hire_date", "salary"]
    missing = [f for f in required if not data.get(f)]
    if missing:
        return jsonify({"error": f"Обязательные поля: {', '.join(missing)}"}), 400

    try:
        with get_db() as conn:
            cursor = conn.execute("""
                INSERT INTO employees (first_name, last_name, position, department, email, phone, hire_date, salary)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """, (
                data["first_name"], data["last_name"], data["position"],
                data["department"], data["email"], data.get("phone", ""),
                data["hire_date"], data["salary"]
            ))
            conn.commit()
            employee_id = cursor.lastrowid
        row = conn.execute("SELECT * FROM employees WHERE id = ?", (employee_id,)).fetchone()
        return jsonify(dict(row)), 201
    except sqlite3.IntegrityError:
        return jsonify({"error": "Сотрудник с таким email уже существует"}), 409


# API: удалить сотрудника
@app.delete("/api/employees/<int:employee_id>")
def delete_employee(employee_id):
    with get_db() as conn:
        result = conn.execute("DELETE FROM employees WHERE id = ?", (employee_id,))
        conn.commit()
    if result.rowcount == 0:
        return jsonify({"error": "Сотрудник не найден"}), 404
    return jsonify({"message": "Сотрудник удалён"}), 200


# API: обновить сотрудника
@app.put("/api/employees/<int:employee_id>")
def update_employee(employee_id):
    data = request.json
    with get_db() as conn:
        result = conn.execute("""
            UPDATE employees SET first_name=?, last_name=?, position=?, department=?,
            email=?, phone=?, hire_date=?, salary=? WHERE id=?
        """, (
            data["first_name"], data["last_name"], data["position"],
            data["department"], data["email"], data.get("phone", ""),
            data["hire_date"], data["salary"], employee_id
        ))
        conn.commit()
    if result.rowcount == 0:
        return jsonify({"error": "Сотрудник не найден"}), 404
    row = conn.execute("SELECT * FROM employees WHERE id = ?", (employee_id,)).fetchone()
    return jsonify(dict(row))


if __name__ == "__main__":
    init_db()
    print("Сервер запущен: http://localhost:5000")
    app.run(debug=True, port=5000)
