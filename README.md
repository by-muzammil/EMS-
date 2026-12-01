<div align="center">

# 👥 EMS: Employee Management System

**A full-stack HR platform for managing employees, attendance, leave, and payslips, with role-based access and automated email reminders.**

<p>
  <img src="https://img.shields.io/badge/React-20232A?style=for-the-badge&logo=react&logoColor=61DAFB" alt="React" />
  <img src="https://img.shields.io/badge/Vite-646CFF?style=for-the-badge&logo=vite&logoColor=white" alt="Vite" />
  <img src="https://img.shields.io/badge/Tailwind_CSS-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white" alt="Tailwind CSS" />
  <img src="https://img.shields.io/badge/Node.js-339933?style=for-the-badge&logo=nodedotjs&logoColor=white" alt="Node.js" />
  <img src="https://img.shields.io/badge/Express.js-000000?style=for-the-badge&logo=express&logoColor=white" alt="Express" />
  <img src="https://img.shields.io/badge/MongoDB-47A248?style=for-the-badge&logo=mongodb&logoColor=white" alt="MongoDB" />
  <img src="https://img.shields.io/badge/JWT-000000?style=for-the-badge&logo=jsonwebtokens&logoColor=white" alt="JWT" />
  <img src="https://img.shields.io/badge/Vercel-000000?style=for-the-badge&logo=vercel&logoColor=white" alt="Vercel" />
</p>

<p>
  <a href="#-features">Features</a> ·
  <a href="#-tech-stack">Tech Stack</a> ·
  <a href="#-project-structure">Structure</a> ·
  <a href="#-getting-started">Getting Started</a> ·
  <a href="#-api-reference">API</a> ·
  <a href="#-automated-workflows">Workflows</a>
</p>

</div>

---

## 📖 Overview

EMS is a MERN-stack application with two roles, **Admin** and **Employee**. Admins manage the workforce, approve leave, and issue payslips. Employees clock in and out, request leave, update their profile, and view or print their payslips. Background jobs powered by **Inngest** send email reminders and handle missed check-outs automatically.

<!--
  Add screenshots here, for example:
  ![Dashboard](./docs/dashboard.png)
-->

## ✨ Features

**Admin**
- Dashboard with workforce overview
- Create, update, and soft-delete employees (department, position, salary, allowances, deductions, status)
- Review and approve or reject leave applications
- Generate payslips for employees

**Employee**
- Personal dashboard
- Clock in and clock out with daily attendance records
- Apply for leave (Sick, Casual, Annual) and track its status
- View and print payslips
- Edit profile and change password

**Platform**
- JWT authentication with role-based route protection
- Email notifications via Nodemailer
- Background workflows with Inngest (see [Automated Workflows](#-automated-workflows))

## 🛠️ Tech Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | React, Vite, Tailwind CSS, Axios, React Context |
| **Backend** | Node.js, Express, Mongoose, JWT, bcrypt, Multer |
| **Database** | MongoDB |
| **Background jobs** | Inngest |
| **Email** | Nodemailer (SMTP) |
| **Deployment** | Vercel |

## 📁 Project Structure

```
EMS-/
├── client/                      # React + Vite frontend
│   └── src/
│       ├── api/                 # Axios instance with auth interceptor
│       ├── components/          # Sidebar, EmployeeForm, dashboards, Attendance/Leave/Payslip UI
│       ├── context/             # AuthContext
│       └── pages/               # Login, Dashboard, Employees, Attendance, Leave, Payslips, Setting
└── server/                      # Express API
    ├── config/                  # MongoDB and Nodemailer setup
    ├── Controllers/             # auth, employee, attendance, leave, payslip, profile, dashboard
    ├── Middleware/              # JWT auth and admin guard
    ├── Models/                  # User, Employee, Attendance, Leave, PaySlip
    ├── Routes/
    ├── inngest/                 # Background workflows
    ├── data/                    # Department list
    ├── seed.js                  # Creates the first admin account
    └── server.js
```

## 🚀 Getting Started

### Prerequisites
- Node.js 18+ and npm
- A MongoDB database (local or MongoDB Atlas)
- An SMTP account for sending emails (for example Gmail with an app password)

### 1. Clone the repository
```bash
git clone https://github.com/by-muzammil/EMS-.git
cd EMS-
```

### 2. Set up the server

```bash
cd server
npm install
```

Create `server/.env`:

```env
PORT=4000
MONGO_URI=your_mongodb_connection_string
JWT_SECRETS=your_jwt_secret

# Admin account created by the seed script
Admin_Email=admin@example.com

# Admin address that receives leave reminders (used by Inngest)
ADMIN_EMAIL=admin@example.com

# Email (SMTP)
SMTP_USER=your_smtp_username
SMTP_PASS=your_smtp_password
SENDER_EMAIL=you@example.com
```

> **Note:** the code reads both `Admin_Email` (seed script) and `ADMIN_EMAIL` (Inngest), so set both. The JWT variable is named `JWT_SECRETS`.

Create the first admin user, then start the server:

```bash
npm run seed       # creates an ADMIN user with the temporary password defined in seed.js
npm run server     # development with nodemon (or: npm start)
```

> 🔐 Sign in with the seeded admin and **change the temporary password immediately** from the settings page.

### 3. Set up the client

```bash
cd ../client
npm install
```

Create `client/.env`:

```env
VITE_BASE_URL=http://localhost:4000
```

```bash
npm run dev
```

The app runs at **http://localhost:5173**.

### 4. (Optional) Run Inngest locally

To test the background workflows, start the Inngest dev server in a separate terminal:

```bash
npx inngest-cli@latest dev -u http://localhost:4000/api/inngest
```

## 📡 API Reference

Base URL: `http://localhost:4000/api`. All routes except login require `Authorization: Bearer <token>`.

| Resource | Method | Endpoint | Access |
| --- | --- | --- | --- |
| **Auth** | `POST` | `/auth/login` | Public |
| | `GET` | `/auth/session` | Authenticated |
| | `POST` | `/auth/change-password` | Authenticated |
| **Employees** | `GET` `POST` | `/employees` | Admin |
| | `PUT` `DELETE` | `/employees/:id` | Admin |
| **Profile** | `GET` `POST` | `/profile` | Authenticated |
| **Attendance** | `POST` | `/attendance` (clock in/out) | Authenticated |
| | `GET` | `/attendance` | Authenticated |
| **Leave** | `POST` `GET` | `/leave` | Authenticated |
| | `PATCH` | `/leave/:id` (update status) | Admin |
| **Payslips** | `POST` | `/payslips` | Admin |
| | `GET` | `/payslips`, `/payslips/:id` | Authenticated |
| **Dashboard** | `GET` | `/dashboard` | Authenticated |

## ⚙️ Automated Workflows

Background jobs are defined in `server/inngest/index.js`:

| Workflow | Trigger | What it does |
| --- | --- | --- |
| **Auto check-out** | Employee checks in | After 9 hours, emails a check-out reminder. If the employee still hasn't checked out an hour later, the day is closed automatically as a half day. |
| **Leave reminder** | Leave request submitted | If the request is still pending after 24 hours, emails the admin to review it. |
| **Attendance reminder** | Daily cron (11:30 AM PKT) | Sends reminders for attendance. |

## 🗄️ Data Models

- **User:** `email`, `password` (hashed), `role` (`ADMIN` or `EMPLOYEE`)
- **Employee:** name, contact, `department`, `position`, `basicSalary`, `allowances`, `deductions`, `employmentStatus`, `joinDate`, soft-delete flag
- **Attendance:** check-in and check-out times, working hours, day type, status
- **Leave:** type (`SICK`, `CASUAL`, `ANNUAL`), status (`PENDING`, `APPROVED`, `REJECTED`)
- **PaySlip:** per-employee salary breakdown

## ☁️ Deployment

Both `client/` and `server/` include a `vercel.json`. Deploy each as a separate Vercel project, add the server environment variables in the dashboard, and set `VITE_BASE_URL` on the client to the deployed server URL. Register the deployed `/api/inngest` endpoint in your Inngest dashboard for workflows to run in production.

## 👤 Author

**Muzammil Hassan** · [LinkedIn](https://www.linkedin.com/in/muzammil-hassan-557196453/) · [muzammilhassan20012@gmail.com](mailto:muzammilhassan20012@gmail.com)
