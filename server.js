const express = require("express");
const fs = require("fs");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;
const DATA_DIR = path.join(__dirname, "data");
const DATA_FILE = path.join(DATA_DIR, "db.json");

app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

function ensureDatabase() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(DATA_FILE)) {
    const today = new Date().toISOString().slice(0, 10);
    const initial = {
      employees: [
        { id: "EMP001", name: "Aarav Sharma", department: "Engineering", email: "aarav@example.com", role: "Software Developer" },
        { id: "EMP002", name: "Diya Reddy", department: "Human Resources", email: "diya@example.com", role: "HR Executive" },
        { id: "EMP003", name: "Kabir Patel", department: "Finance", email: "kabir@example.com", role: "Accountant" },
        { id: "EMP004", name: "Ananya Rao", department: "Marketing", email: "ananya@example.com", role: "Marketing Associate" }
      ],
      attendance: [
        { employeeId: "EMP001", date: today, status: "Present" },
        { employeeId: "EMP002", date: today, status: "Present" },
        { employeeId: "EMP003", date: today, status: "Absent" }
      ]
    };
    fs.writeFileSync(DATA_FILE, JSON.stringify(initial, null, 2));
  }
}

function readDB() {
  ensureDatabase();
  return JSON.parse(fs.readFileSync(DATA_FILE, "utf8"));
}
function writeDB(db) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(db, null, 2));
}
function validDate(value) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value || "");
}

app.get("/api/summary", (req, res) => {
  const db = readDB();
  const date = validDate(req.query.date) ? req.query.date : new Date().toISOString().slice(0, 10);
  const records = db.attendance.filter(r => r.date === date);
  const present = records.filter(r => r.status === "Present").length;
  const absent = records.filter(r => r.status === "Absent").length;
  res.json({ totalEmployees: db.employees.length, present, absent, notMarked: Math.max(0, db.employees.length - records.length), date });
});

app.get("/api/employees", (req, res) => {
  const db = readDB();
  const q = String(req.query.search || "").toLowerCase();
  const employees = db.employees.filter(e =>
    [e.id, e.name, e.department, e.email, e.role].some(v => String(v || "").toLowerCase().includes(q))
  );
  res.json(employees);
});

app.post("/api/employees", (req, res) => {
  const { id, name, department, email, role } = req.body || {};
  if (![id, name, department].every(v => typeof v === "string" && v.trim())) {
    return res.status(400).json({ error: "Employee ID, name and department are required." });
  }
  const db = readDB();
  if (db.employees.some(e => e.id.toLowerCase() === id.trim().toLowerCase())) {
    return res.status(409).json({ error: "That employee ID already exists." });
  }
  const employee = {
    id: id.trim().toUpperCase(),
    name: name.trim(),
    department: department.trim(),
    email: String(email || "").trim(),
    role: String(role || "").trim()
  };
  db.employees.push(employee);
  writeDB(db);
  res.status(201).json(employee);
});

app.put("/api/employees/:id", (req, res) => {
  const db = readDB();
  const employee = db.employees.find(e => e.id === req.params.id);
  if (!employee) return res.status(404).json({ error: "Employee not found." });
  const { name, department, email, role } = req.body || {};
  if (![name, department].every(v => typeof v === "string" && v.trim())) {
    return res.status(400).json({ error: "Name and department are required." });
  }
  Object.assign(employee, {
    name: name.trim(), department: department.trim(),
    email: String(email || "").trim(), role: String(role || "").trim()
  });
  writeDB(db);
  res.json(employee);
});

app.delete("/api/employees/:id", (req, res) => {
  const db = readDB();
  const before = db.employees.length;
  db.employees = db.employees.filter(e => e.id !== req.params.id);
  if (db.employees.length === before) return res.status(404).json({ error: "Employee not found." });
  db.attendance = db.attendance.filter(r => r.employeeId !== req.params.id);
  writeDB(db);
  res.json({ message: "Employee deleted." });
});

app.get("/api/attendance", (req, res) => {
  const db = readDB();
  const date = validDate(req.query.date) ? req.query.date : new Date().toISOString().slice(0, 10);
  const records = db.employees.map(employee => {
    const record = db.attendance.find(r => r.employeeId === employee.id && r.date === date);
    return { ...employee, status: record ? record.status : "Not marked", date };
  });
  res.json(records);
});

app.post("/api/attendance", (req, res) => {
  const { employeeId, date, status } = req.body || {};
  if (!employeeId || !validDate(date) || !["Present", "Absent"].includes(status)) {
    return res.status(400).json({ error: "A valid employee, date and status are required." });
  }
  const db = readDB();
  if (!db.employees.some(e => e.id === employeeId)) return res.status(404).json({ error: "Employee not found." });
  const existing = db.attendance.find(r => r.employeeId === employeeId && r.date === date);
  if (existing) existing.status = status;
  else db.attendance.push({ employeeId, date, status });
  writeDB(db);
  res.json({ employeeId, date, status });
});

app.get("/api/reports", (req, res) => {
  const db = readDB();
  const month = /^\d{4}-\d{2}$/.test(req.query.month || "")
    ? req.query.month : new Date().toISOString().slice(0, 7);
  const records = db.attendance.filter(r => r.date.startsWith(month));
  const report = db.employees.map(employee => {
    const own = records.filter(r => r.employeeId === employee.id);
    const present = own.filter(r => r.status === "Present").length;
    const absent = own.filter(r => r.status === "Absent").length;
    const marked = present + absent;
    return {
      ...employee, present, absent, marked,
      percentage: marked ? Math.round((present / marked) * 100) : 0
    };
  });
  res.json({ month, report });
});

app.get("*", (req, res) => res.sendFile(path.join(__dirname, "public", "index.html")));

ensureDatabase();
app.listen(PORT, () => console.log(`Employee Attendance System running at http://localhost:${PORT}`));
