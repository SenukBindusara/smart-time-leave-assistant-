# 🕒 Smart Time & Leave Assistant

A full-stack web application that helps organizations manage employee **time tracking** and **leave requests** in one place. Employees get a clean dashboard to see their time and leave status, while the backend provides a secure, scalable API to power it all.

![Status](https://img.shields.io/badge/status-in%20development-yellow)
![Backend](https://img.shields.io/badge/backend-NestJS-E0234E?logo=nestjs&logoColor=white)
![Docker](https://img.shields.io/badge/docker-compose-2496ED?logo=docker&logoColor=white)
![License](https://img.shields.io/badge/license-MIT-green)

---

## 📖 Table of Contents

- [About the Project](#-about-the-project)
- [Features](#-features)
- [Tech Stack](#-tech-stack)
- [Project Structure](#-project-structure)
- [Getting Started](#-getting-started)
- [Environment Variables](#-environment-variables)
- [API Health Check](#-api-health-check)
- [Git Workflow](#-git-workflow)
- [Roadmap](#-roadmap)
- [Contributing](#-contributing)
- [Author](#-author)
- [License](#-license)

---

## 📌 About the Project

**Smart Time & Leave Assistant** simplifies how teams record working time and request, track, and manage leave. It aims to reduce manual paperwork and give employees and managers a clear, real-time view of attendance and leave balances.

---

## ✨ Features

- 📊 **Employee Dashboard**: overview of time and leave information at a glance
- ⏱️ **Time Tracking**: log and review working hours
- 🏖️ **Leave Management**: submit, track, and manage leave requests
- 🩺 **Health Check Endpoint**: quick API status monitoring
- 🐳 **Dockerized Setup**: run the whole stack with a single command

> 🚧 This project is under active development. More features are on the way (see [Roadmap](#-roadmap)).

---

## 🛠️ Tech Stack

| Layer      | Technology                       |
| ---------- | -------------------------------- |
| Frontend   | _Add your framework (e.g. React / Next.js / Angular)_ |
| Backend    | [NestJS](https://nestjs.com/) (Node.js, TypeScript)   |
| Database   | _Add your database (e.g. PostgreSQL / MongoDB)_       |
| DevOps     | Docker & Docker Compose          |
| Versioning | Git & GitHub (feature branches + PRs) |

---

## 📂 Project Structure

```
smart-time-leave-assistant/
├── backend/             # NestJS API
├── frontend/            # Web client / employee dashboard
├── docker-compose.yml   # Multi-container setup
├── .gitignore
└── README.md
```

---

## 🚀 Getting Started

### Prerequisites

Make sure you have installed:

- [Node.js](https://nodejs.org/) (v18 or later recommended)
- [npm](https://www.npmjs.com/) or [yarn](https://yarnpkg.com/)
- [Docker](https://www.docker.com/) & Docker Compose
- [Git](https://git-scm.com/)

### 1. Clone the repository

```bash
git clone https://github.com/SenukBindusara/smart-time-leave-assistant-.git
cd smart-time-leave-assistant-
```

### 2. Run with Docker (recommended)

```bash
docker compose up --build
```

To stop the containers:

```bash
docker compose down
```

### 3. Run locally without Docker

**Backend**

```bash
cd backend
npm install
npm run start:dev
```

**Frontend**

```bash
cd frontend
npm install
npm run dev
```

> Adjust the commands above if your frontend uses a different start script (e.g. `npm start`).

---

## 🔐 Environment Variables

Create a `.env` file inside the `backend/` (and `frontend/` if needed) folder. Example:

```env
# Backend
PORT=3000
DATABASE_URL=your_database_connection_string
JWT_SECRET=your_secret_key

# Frontend
VITE_API_URL=http://localhost:3000
```

> ⚠️ Never commit your real `.env` files. They are ignored via `.gitignore`.

---

## ❤️ API Health Check

Once the backend is running, verify it's alive:

```bash
curl http://localhost:3000/health
```

_(Update the route/port if yours differs.)_

---

## 🌿 Git Workflow

This project follows a branch-based workflow:

- `main` → stable, production-ready code
- `develop` → integration branch for ongoing work
- `feature/*` → individual features, merged into `develop` via Pull Requests

Commit messages reference task IDs (e.g. `TIME-21`) and follow a conventional style such as:

```
feat(Backend): add leave request endpoint
fix(Frontend): correct dashboard date format
```

---

## 🗺️ Roadmap

- [x] NestJS backend skeleton with health check
- [x] Docker Compose setup
- [x] Employee dashboard
- [ ] Authentication & role-based access (Employee / Manager / Admin)
- [ ] Leave request & approval workflow
- [ ] Time tracking reports
- [ ] Email / in-app notifications
- [ ] Unit & integration tests
- [ ] CI/CD pipeline

---

## 🤝 Contributing

Contributions are welcome!

1. Fork the repository
2. Create your feature branch: `git checkout -b feature/amazing-feature`
3. Commit your changes: `git commit -m "feat: add amazing feature"`
4. Push to the branch: `git push origin feature/amazing-feature`
5. Open a Pull Request

---

## 👤 Author

**Senuk Bindusara**

- GitHub: [@SenukBindusara](https://github.com/SenukBindusara)

---

## 📄 License

This project is licensed under the **MIT License**. Feel free to change this to whichever license suits your project.

---

<p align="center">Made with ❤️ for smarter time and leave management</p>
