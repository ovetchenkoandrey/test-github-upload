const API = "http://localhost:5000/api";
let employees = [];
let editingId = null;

// --- Init ---
document.getElementById("hire_date").value = new Date().toISOString().split("T")[0];
document.getElementById("employee-form").addEventListener("submit", handleSubmit);
document.getElementById("search").addEventListener("input", renderTable);

loadEmployees();

// --- API ---
async function loadEmployees() {
  try {
    const res = await fetch(`${API}/employees`);
    employees = await res.json();
    renderTable();
  } catch {
    showToast("Не удалось подключиться к серверу", "error");
    document.getElementById("table-body").innerHTML =
      `<tr><td colspan="6" class="empty-state">Сервер недоступен. Запустите backend.</td></tr>`;
  }
}

async function handleSubmit(e) {
  e.preventDefault();
  const data = getFormData();
  const errorEl = document.getElementById("form-error");
  errorEl.style.display = "none";

  try {
    const url = editingId ? `${API}/employees/${editingId}` : `${API}/employees`;
    const method = editingId ? "PUT" : "POST";
    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });

    const result = await res.json();
    if (!res.ok) {
      errorEl.textContent = result.error || "Ошибка сервера";
      errorEl.style.display = "block";
      return;
    }

    if (editingId) {
      employees = employees.map(emp => emp.id === editingId ? result : emp);
      showToast("Данные обновлены", "success");
      cancelEdit();
    } else {
      employees.unshift(result);
      showToast("Сотрудник добавлен", "success");
      e.target.reset();
      document.getElementById("hire_date").value = new Date().toISOString().split("T")[0];
    }

    renderTable();
  } catch {
    errorEl.textContent = "Ошибка соединения с сервером";
    errorEl.style.display = "block";
  }
}

async function deleteEmployee(id) {
  if (!confirm("Удалить сотрудника?")) return;
  try {
    const res = await fetch(`${API}/employees/${id}`, { method: "DELETE" });
    if (res.ok) {
      employees = employees.filter(e => e.id !== id);
      renderTable();
      showToast("Сотрудник удалён", "success");
    }
  } catch {
    showToast("Ошибка удаления", "error");
  }
}

// --- Form helpers ---
function getFormData() {
  return {
    first_name: document.getElementById("first_name").value.trim(),
    last_name: document.getElementById("last_name").value.trim(),
    position: document.getElementById("position").value.trim(),
    department: document.getElementById("department").value,
    email: document.getElementById("email").value.trim(),
    phone: document.getElementById("phone").value.trim(),
    hire_date: document.getElementById("hire_date").value,
    salary: parseFloat(document.getElementById("salary").value),
  };
}

function startEdit(emp) {
  editingId = emp.id;
  document.getElementById("form-title").textContent = "Редактировать сотрудника";
  document.getElementById("submit-btn").textContent = "Сохранить";
  document.getElementById("cancel-btn").style.display = "block";
  document.getElementById("first_name").value = emp.first_name;
  document.getElementById("last_name").value = emp.last_name;
  document.getElementById("position").value = emp.position;
  document.getElementById("department").value = emp.department;
  document.getElementById("email").value = emp.email;
  document.getElementById("phone").value = emp.phone || "";
  document.getElementById("hire_date").value = emp.hire_date;
  document.getElementById("salary").value = emp.salary;
  document.querySelector(".form-panel").scrollIntoView({ behavior: "smooth" });
}

function cancelEdit() {
  editingId = null;
  document.getElementById("form-title").textContent = "Добавить сотрудника";
  document.getElementById("submit-btn").textContent = "Добавить";
  document.getElementById("cancel-btn").style.display = "none";
  document.getElementById("employee-form").reset();
  document.getElementById("hire_date").value = new Date().toISOString().split("T")[0];
  document.getElementById("form-error").style.display = "none";
}

// --- Render ---
function renderTable() {
  const query = document.getElementById("search").value.toLowerCase();
  const filtered = query
    ? employees.filter(e =>
        `${e.first_name} ${e.last_name} ${e.position} ${e.department}`.toLowerCase().includes(query)
      )
    : employees;

  document.getElementById("counter").textContent =
    `${filtered.length} ${plural(filtered.length, "сотрудник", "сотрудника", "сотрудников")}`;

  if (!filtered.length) {
    document.getElementById("table-body").innerHTML =
      `<tr><td colspan="6" class="empty-state">${query ? "Ничего не найдено" : "Нет сотрудников. Добавьте первого!"}</td></tr>`;
    return;
  }

  document.getElementById("table-body").innerHTML = filtered.map(emp => `
    <tr>
      <td>
        <div class="employee-name">${esc(emp.last_name)} ${esc(emp.first_name)}</div>
        <div class="employee-email">${esc(emp.email)}</div>
      </td>
      <td>
        <div>${esc(emp.position)}</div>
        <span class="badge">${esc(emp.department)}</span>
      </td>
      <td>${emp.phone ? esc(emp.phone) : "<span style='color:#ccc'>—</span>"}</td>
      <td>${formatDate(emp.hire_date)}</td>
      <td class="salary">${formatSalary(emp.salary)}</td>
      <td class="actions">
        <button class="btn-edit" onclick="startEdit(${JSON.stringify(emp).replace(/"/g, '&quot;')})">Изменить</button>
        <button class="btn-danger" onclick="deleteEmployee(${emp.id})">Удалить</button>
      </td>
    </tr>
  `).join("");
}

// --- Helpers ---
function esc(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function formatDate(d) {
  if (!d) return "—";
  const [y, m, day] = d.split("-");
  return `${day}.${m}.${y}`;
}

function formatSalary(n) {
  return Number(n).toLocaleString("ru-RU") + " ₽";
}

function plural(n, one, few, many) {
  const mod10 = n % 10, mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return `${n} ${one}`;
  if ([2,3,4].includes(mod10) && ![12,13,14].includes(mod100)) return `${n} ${few}`;
  return `${n} ${many}`;
}

function showToast(msg, type = "success") {
  const t = document.getElementById("toast");
  t.textContent = msg;
  t.className = `toast ${type} show`;
  setTimeout(() => t.classList.remove("show"), 3000);
}
