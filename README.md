# OllaConnect

OllaConnect is a full-stack Generative AI platform built with **Angular**, **Spring Boot**, **Spring AI**, and **Ollama**. It provides secure, self-hosted AI capabilities including conversational AI, document understanding, and Retrieval-Augmented Generation (RAG), all running entirely on your own infrastructure.

---

# 🚀 Features

## 💬 AI Chat Assistant

* Local LLM inference powered by Ollama
* Real-time token streaming (SSE)
* Multi-turn conversational memory
* Chat history support
* Configurable models
* Voice Chat Support
* Multifile(PDF, Images, etc..) Chat Support

---

## 📄 Document Assistant (RAG)

* Upload PDF, DOCX, TXT and other documents
* Automatic embedding generation
* Semantic search using PGVector
* Retrieval-Augmented Generation (RAG)
* Fully private and local document processing

---

## 📑 Resume Assistant (Hiring Assistant)

* AI-powered resume analysis
* Resume optimization and enhancement
* ATS-friendly recommendations
* Skills and summary generation

---

## 🔐 Authentication

* JWT-based authentication
* User registration and login
* Secure API Gateway
* Role-based access support

---

## 📊 Monitoring

* Spring Boot Admin dashboard
* Health checks and metrics
* Microservices monitoring
* Docker containerized deployment

---

## 🌐 Gateway

* API routing and request forwarding
* JWT authentication and security filters
* Global CORS configuration
* Circuit breaker and fault tolerance
* Centralized entry point for microservices

---

# 🏗 Architecture

```
Angular Frontend
        │
        ▼
Spring Cloud Gateway
        │
 ┌───────────────┬────────────────┬──────────────┐
 ▼               ▼                ▼              ▼
Auth Service   Chatbot Service  Document Service Resume Service
        │               │                │
        ▼               ▼                ▼
     MongoDB         Ollama          PostgreSQL + PGVector
```

---

# 🛠 Tech Stack

### Frontend

* Angular 18+
* Angular Material
* RxJS
* Server Sent Events (SSE)

### Backend

* Java 21
* Spring Boot 3.4+
* Spring AI
* Spring Cloud Gateway
* Spring Boot Admin
* WebFlux

### Databases

* PostgreSQL
* PGVector
* MongoDB

### AI Runtime

* Ollama
* llama3.2
* nomic-embed-text

### Infrastructure

* Docker
* Docker Compose
* Nginx
* SSL/TLS

---

# 📁 Project Structure

```
OllaConnect
│
├── backend
│     ├── admin-service
│     ├── auth-service
│     ├── gateway-service
│     ├── chatbot-service
│     ├── document-service
│     └── resume-service
│
├── frontend
│
├── docker-compose.yml
│
└── README.md
```

---

# ⚙ Prerequisites

Install:

* Java 21+
* Maven 3.9+
* Node.js 20+
* Angular CLI
* Docker Desktop
* Docker Compose

---

# 🚀 Running with Docker Compose

## Clone Repository

```bash
git clone https://github.com/naveenang/OllaConnect.git

cd OllaConnect
```

---

## Build and Start Services

```bash
docker compose up --build -d
```

---

## Verify Containers

```bash
docker ps
```

---

## Access Applications

### Angular UI

```
https://localhost:4200
```

### Spring Boot Admin

```
http://localhost:9080
```

### API Gateway

```
http://localhost:9082
```

### Ollama

```
http://localhost:11434
```

---

# Database Services

## PostgreSQL + PGVector

```
Host: localhost
Port: 5432

Database: ollaconnectdb
Username: admin
Password: admin123
```

## MongoDB

```
Host: localhost
Port: 27017

Username: root
Password: rootpassword

Database: ollaauthdb
```

---

# AI Models

Pull models manually:

```bash
ollama pull llama3.2

ollama pull nomic-embed-text
```

Verify:

```bash
ollama list
```

---

# Docker Services

| Service          | Port  |
| ---------------- | ----- |
| Admin Service    | 9080  |
| Auth Service     | 9081  |
| Gateway Service  | 9082  |
| Chatbot Service  | 9083  |
| Document Service | 9084  |
| Resume Service   | 9085  |
| PostgreSQL       | 5432  |
| MongoDB          | 27017 |
| Ollama           | 11434 |
| Angular Frontend | 4200  |

---

# Monitoring

Spring Boot Admin Dashboard:

```
http://localhost:9080
```

Monitor:

* Health
* Metrics
* Beans
* Environment
* Logs
* HTTP traces

---

# Development

## Backend

```bash
cd backend/<service>

mvn spring-boot:run
```

## Frontend

```bash
cd frontend

npm install

ng serve
```

Navigate to:

```
http://localhost:4200
```

---

# Future Enhancements

* Agentic AI workflows
* MCP Server integration
* LangGraph support
* Multi-model routing
* Voice Assistant
* Image generation
* Kubernetes deployment
* AWS deployment
* Redis caching
* WebSocket support

---

# License

MIT License

---

# Author

**Naveen Angadi**

