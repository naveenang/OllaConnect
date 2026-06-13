# OllaConnect

OllaConnect is a full-stack generative AI application built with **Angular**, **Spring AI**, and **Ollama**. It delivers secure, local AI capabilities by running large language models (LLMs) and embedding models entirely on your own infrastructure.

---

## 🚀 Features

### 💬 Chatbot Assistant
* **Local LLM Integration:** Powered by Ollama models via Spring AI.
* **Streaming Responses:** Real-time token streaming for a fast, responsive user experience.
* **Contextual Conversations:** Smart memory retention for natural multi-turn interactions.

### 📄 Document Assistant (RAG)
* **Private RAG Pipeline:** Secure question-answering over uploaded files without cloud leaks.
* **Local Embeddings:** High-performance text vectorization using Ollama embedding models.
* **Semantic Search:** Fast document scanning to extract relevant context before generation.

---

## 🛠️ Tech Stack

* **Frontend:** Angular 18+, RxJS, Angular Material
* **Backend:** Spring Boot 3.3+, Spring AI
* **Local AI Runtime:** Ollama
* **Vector Database:** PostgreSQL (PGVector) / Chroma DB

---

## ⚙️ Prerequisites

Ensure you have the following installed locally:
* **Java:** JDK 21 or higher
* **Node.js:** v18.x or higher
* **Angular CLI:** v18.x or higher
* **Ollama:** Installed and running locally

---

## 🛠️ Getting Started

### 1. Setup Ollama
Download your preferred models using the Ollama CLI:
```bash
# Pull the LLM for the Chatbot
ollama pull llama3

# Pull the Embedding model for the Document Assistant
ollama pull nomic-embed-text
```

### 2. Backend Setup (Spring Boot)
1. Navigate to the backend directory:
   ```bash
   cd backend
   ```
2. Configure your local database and Ollama models in `src/main/resources/application.yml`:
   ```yaml
   spring:
     ai:
       ollama:
         base-url: http://localhost:11434
         chat:
           options:
             model: llama3
         embedding:
           options:
             model: nomic-embed-text
   ```
3. Run the Spring Boot application:
   ```bash
   ./mvnw spring-boot:run
   ```

### 3. Frontend Setup (Angular)
1. Navigate to the frontend directory:
   ```bash
   cd frontend
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Start the local development server:
   ```bash
   ng serve
   ```
4. Open your browser and navigate to `http://localhost:4200`.

---

## 🤝 Contributing
Contributions are welcome! Please fork the repository, create a feature branch, and submit a pull request.

## 📄 License
This project is licensed under the MIT License.
