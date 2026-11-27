# Employee Attendance Management System

A beginner-friendly full-stack project built with HTML, CSS, JavaScript, Node.js and Express.

## Features
- Dashboard with employee, present, absent and not-marked counts
- Add, edit, delete and search employees
- Mark employees Present or Absent for a selected date
- Monthly attendance summaries and attendance percentages
- Export monthly report as CSV
- Data saved in `data/db.json` so records remain after restarting the server
- Responsive layout for desktop and mobile

## Requirements
- Node.js (LTS recommended)
- VS Code or another code editor

## Run the project
1. Extract the ZIP file.
2. Open the `Employee-Attendance-System` folder in VS Code.
3. Open **Terminal > New Terminal**.
4. Install dependencies:
   ```bash
   npm install
   ```
5. Start the server:
   ```bash
   npm start
   ```
6. Open this address in Chrome:
   `http://localhost:3000`

The first run creates sample employee records automatically. To start with a blank database, stop the server and clear the `employees` and `attendance` arrays in `data/db.json`.

## API endpoints
- `GET /api/summary?date=YYYY-MM-DD`
- `GET /api/employees?search=term`
- `POST /api/employees`
- `PUT /api/employees/:id`
- `DELETE /api/employees/:id`
- `GET /api/attendance?date=YYYY-MM-DD`
- `POST /api/attendance`
- `GET /api/reports?month=YYYY-MM`

## GitHub upload
Create a new empty repository on GitHub. In the VS Code terminal, run:
```bash
git init
git add .
git commit -m "Initial employee attendance management system"
git branch -M main
git remote add origin YOUR_GITHUB_REPOSITORY_URL
git push -u origin main
```
Replace `YOUR_GITHUB_REPOSITORY_URL` with the HTTPS URL of your own GitHub repository.

## Note
This is an academic demonstration project. It does not include production authentication, role-based access control, or deployment hardening. Do not use real confidential employee information in this demo.
