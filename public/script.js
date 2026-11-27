const $ = (id) => document.getElementById(id);
const today = new Date().toISOString().slice(0, 10);
let employees = [];
let attendanceRows = [];
let reportRows = [];
let editingId = null;
let toastTimer;

function initials(name) {
  return String(name || "").split(/\s+/).filter(Boolean).slice(0, 2).map(part => part[0].toUpperCase()).join("");
}
function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, ch => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[ch]));
}
async function api(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: { "Content-Type": "application/json", ...(options.headers || {}) }
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "Something went wrong. Please try again.");
  return data;
}
function showToast(message) {
  const toast = $("toast");
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), 2600);
}
function showView(view) {
  document.querySelectorAll(".view").forEach(el => el.classList.toggle("active", el.id === `${view}View`));
  document.querySelectorAll(".nav-link").forEach(el => el.classList.toggle("active", el.dataset.view === view));
  $("breadcrumbTitle").textContent = view.charAt(0).toUpperCase() + view.slice(1);
  $("sidebar").classList.remove("open");
  if (view === "dashboard") loadDashboard();
  if (view === "employees") loadEmployees();
  if (view === "attendance") loadAttendance();
  if (view === "reports") loadReports();
}
async function loadDashboard() {
  try {
    const summary = await api(`/api/summary?date=${today}`);
    $("totalCount").textContent = summary.totalEmployees;
    $("presentCount").textContent = summary.present;
    $("absentCount").textContent = summary.absent;
    $("notMarkedCount").textContent = summary.notMarked;
    const rate = summary.totalEmployees ? Math.round(summary.present / summary.totalEmployees * 100) : 0;
    $("attendancePercent").textContent = `${rate}%`;
    $("attendanceProgress").style.width = `${rate}%`;
    const rows = await api(`/api/attendance?date=${today}`);
    const recent = rows.slice(0, 5);
    $("recentAttendance").innerHTML = recent.length ? recent.map(row => `
      <div class="mini-row">
        <div class="person-avatar">${escapeHTML(initials(row.name))}</div>
        <div class="person-info"><strong>${escapeHTML(row.name)}</strong><small>${escapeHTML(row.department)}</small></div>
        <span class="status-pill ${row.status === "Present" ? "present" : row.status === "Absent" ? "absent" : "pending"}">${escapeHTML(row.status)}</span>
      </div>`).join("") : '<div class="empty-state">Add employees to start tracking attendance.</div>';
  } catch (error) { showToast(error.message); }
}
async function loadEmployees() {
  try {
    employees = await api(`/api/employees?search=${encodeURIComponent($("employeeSearch").value)}`);
    $("employeeSubtext").textContent = `${employees.length} employee${employees.length === 1 ? "" : "s"} in your directory`;
    $("employeeTable").innerHTML = employees.map(e => `
      <tr><td><div class="employee-cell"><div class="table-avatar">${escapeHTML(initials(e.name))}</div><div><strong>${escapeHTML(e.name)}</strong><small>${escapeHTML(e.id)}</small></div></div></td>
      <td>${escapeHTML(e.department)}</td><td>${escapeHTML(e.role || "—")}</td><td>${escapeHTML(e.email || "—")}</td>
      <td><button class="action-btn" data-edit="${escapeHTML(e.id)}">Edit</button><button class="action-btn delete" data-delete="${escapeHTML(e.id)}">Delete</button></td></tr>`).join("");
    $("employeeEmpty").classList.toggle("hidden", employees.length !== 0);
  } catch (error) { showToast(error.message); }
}
async function loadAttendance() {
  const date = $("attendanceDate").value || today;
  try {
    attendanceRows = await api(`/api/attendance?date=${date}`);
    renderAttendance();
  } catch (error) { showToast(error.message); }
}
function renderAttendance() {
  const q = $("attendanceSearch").value.toLowerCase();
  const rows = attendanceRows.filter(e => [e.id, e.name, e.department].some(v => v.toLowerCase().includes(q)));
  $("attendanceTable").innerHTML = rows.map(e => `
    <tr><td><div class="employee-cell"><div class="table-avatar">${escapeHTML(initials(e.name))}</div><div><strong>${escapeHTML(e.name)}</strong><small>${escapeHTML(e.id)}</small></div></div></td>
    <td>${escapeHTML(e.department)}</td><td><span class="status-pill ${e.status === "Present" ? "present" : e.status === "Absent" ? "absent" : "pending"}">${escapeHTML(e.status)}</span></td>
    <td><div class="attendance-actions"><button class="mark-btn ${e.status === "Present" ? "selected present" : ""}" data-mark="${escapeHTML(e.id)}" data-status="Present">✓ Present</button><button class="mark-btn ${e.status === "Absent" ? "selected absent" : ""}" data-mark="${escapeHTML(e.id)}" data-status="Absent">✕ Absent</button></div></td></tr>`).join("");
  $("attendanceEmpty").classList.toggle("hidden", rows.length !== 0);
}
async function markAttendance(employeeId, status) {
  try {
    await api("/api/attendance", { method: "POST", body: JSON.stringify({ employeeId, date: $("attendanceDate").value || today, status }) });
    showToast(`Attendance marked ${status.toLowerCase()}.`);
    await loadAttendance();
    await loadDashboard();
  } catch (error) { showToast(error.message); }
}
async function loadReports() {
  try {
    const result = await api(`/api/reports?month=${$("reportMonth").value}`);
    reportRows = result.report;
    const present = reportRows.reduce((sum, e) => sum + e.present, 0);
    const absent = reportRows.reduce((sum, e) => sum + e.absent, 0);
    const marked = present + absent;
    $("reportMarked").textContent = marked;
    $("reportPresent").textContent = present;
    $("reportAbsent").textContent = absent;
    $("reportRate").textContent = `${marked ? Math.round(present / marked * 100) : 0}%`;
    $("reportTable").innerHTML = reportRows.map(e => `
      <tr><td><div class="employee-cell"><div class="table-avatar">${escapeHTML(initials(e.name))}</div><div><strong>${escapeHTML(e.name)}</strong><small>${escapeHTML(e.id)}</small></div></div></td>
      <td>${escapeHTML(e.department)}</td><td>${e.present}</td><td>${e.absent}</td><td>${e.marked}</td><td><span class="status-pill ${e.percentage >= 75 ? "present" : e.marked ? "absent" : "pending"}">${e.percentage}%</span></td></tr>`).join("");
    $("reportEmpty").classList.toggle("hidden", reportRows.length !== 0);
  } catch (error) { showToast(error.message); }
}
function openModal(employee = null) {
  editingId = employee ? employee.id : null;
  $("modalTitle").textContent = employee ? "Edit employee" : "Add employee";
  $("employeeId").value = employee?.id || "";
  $("employeeId").disabled = Boolean(employee);
  $("employeeName").value = employee?.name || "";
  $("employeeDepartment").value = employee?.department || "";
  $("employeeRole").value = employee?.role || "";
  $("employeeEmail").value = employee?.email || "";
  $("formError").textContent = "";
  $("employeeModal").classList.remove("hidden");
  $("employeeName").focus();
}
function closeModal() {
  $("employeeModal").classList.add("hidden");
  $("employeeForm").reset();
  $("employeeId").disabled = false;
  editingId = null;
}
async function saveEmployee(event) {
  event.preventDefault();
  const payload = {
    id: $("employeeId").value.trim(), name: $("employeeName").value.trim(),
    department: $("employeeDepartment").value.trim(), role: $("employeeRole").value.trim(),
    email: $("employeeEmail").value.trim()
  };
  try {
    if (editingId) {
      await api(`/api/employees/${encodeURIComponent(editingId)}`, { method: "PUT", body: JSON.stringify(payload) });
      showToast("Employee details updated.");
    } else {
      await api("/api/employees", { method: "POST", body: JSON.stringify(payload) });
      showToast("Employee added successfully.");
    }
    closeModal();
    await loadEmployees();
    await loadDashboard();
  } catch (error) { $("formError").textContent = error.message; }
}
async function deleteEmployee(id) {
  const employee = employees.find(e => e.id === id);
  if (!employee || !confirm(`Delete ${employee.name}? Their attendance records will also be deleted.`)) return;
  try {
    await api(`/api/employees/${encodeURIComponent(id)}`, { method: "DELETE" });
    showToast("Employee deleted.");
    await loadEmployees();
    await loadDashboard();
  } catch (error) { showToast(error.message); }
}
function exportCSV() {
  const headers = ["Employee ID", "Name", "Department", "Present Days", "Absent Days", "Marked Days", "Attendance Rate"];
  const rows = reportRows.map(e => [e.id, e.name, e.department, e.present, e.absent, e.marked, `${e.percentage}%`]);
  const csv = [headers, ...rows].map(row => row.map(value => `"${String(value ?? "").replace(/"/g, '""')}"`).join(",")).join("\r\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `attendance-report-${$("reportMonth").value}.csv`;
  link.click();
  URL.revokeObjectURL(url);
  showToast("CSV report exported.");
}

document.querySelectorAll(".nav-link").forEach(button => button.addEventListener("click", () => showView(button.dataset.view)));
document.querySelectorAll("[data-go]").forEach(button => button.addEventListener("click", () => showView(button.dataset.go)));
$("mobileMenu").addEventListener("click", () => $("sidebar").classList.toggle("open"));
$("addEmployeeBtn").addEventListener("click", () => openModal());
$("closeModal").addEventListener("click", closeModal);
$("cancelModal").addEventListener("click", closeModal);
$("employeeForm").addEventListener("submit", saveEmployee);
$("employeeSearch").addEventListener("input", loadEmployees);
$("attendanceSearch").addEventListener("input", renderAttendance);
$("attendanceDate").addEventListener("change", loadAttendance);
$("reportMonth").addEventListener("change", loadReports);
$("exportBtn").addEventListener("click", exportCSV);
$("employeeTable").addEventListener("click", event => {
  const edit = event.target.closest("[data-edit]");
  const del = event.target.closest("[data-delete]");
  if (edit) openModal(employees.find(e => e.id === edit.dataset.edit));
  if (del) deleteEmployee(del.dataset.delete);
});
$("attendanceTable").addEventListener("click", event => {
  const button = event.target.closest("[data-mark]");
  if (button) markAttendance(button.dataset.mark, button.dataset.status);
});
$("employeeModal").addEventListener("click", event => { if (event.target === $("employeeModal")) closeModal(); });
document.addEventListener("keydown", event => { if (event.key === "Escape") closeModal(); });

$("attendanceDate").value = today;
$("reportMonth").value = today.slice(0, 7);
$("topDate").textContent = new Date().toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", year: "numeric" });
$("year").textContent = new Date().getFullYear();
loadDashboard();
