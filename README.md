# Llama Den

A small web app to chat with a local LLM (Llama 3.2 1B) running in Ollama.
The backend is a Flask server, and the frontend is plain HTML, CSS and JavaScript.
Chats are saved in the browser (localStorage), so no database is needed.

## Features

- Chat with a local model from the browser
- Streaming replies (words appear as they are generated)
- Conversation memory within a chat
- Markdown in replies (bold, lists, headings, code blocks)
- Chat history page to review, search and delete past conversations
- Clean dark interface with smooth animations
- 100% local: no cloud, no API key

## Tech stack

| Part | Tool | Why |
|---|---|---|
| Model runner | Ollama | Runs the model locally and exposes an HTTP API |
| Backend | Flask + requests | Minimal server that forwards messages to Ollama |
| Frontend | HTML, CSS, vanilla JS | No build step, no framework |
| Storage | Browser localStorage | Saves history without a database |

## How it works

```
Browser  ──POST /chat──▶  Flask server  ──POST /api/chat──▶  Ollama (Llama 3.2 1B)
   ▲                           │                                   │
   └──── streamed text ◀───────┴────────── streamed tokens ◀───────┘
```

1. You type a message. The page adds it to the current chat and saves the chat to localStorage right away.
2. The browser sends the whole conversation (`role` and `content` of each message) to `/chat`. Sending the full list is what gives the model its memory.
3. The Flask server forwards the messages to Ollama and streams the answer back as plain text.
4. The page reads the stream piece by piece, renders it as markdown, and saves the finished reply to the chat.
5. The history page reads the same saved chats from localStorage. Opening one loads it back into the chat page with `index.html?chat=<id>`.

## Project structure

```
llama-den/
├── app.py          # Flask server: serves the pages and streams /chat
├── index.html      # Chat page
├── history.html    # History page
├── style.css       # Shared styles and animations
├── storage.js      # ChatStore: saves and loads chats in localStorage
├── markdown.js     # Safe markdown renderer for bot replies
├── script.js       # Chat page logic
└── history.js      # History page logic
```

Adjust the server file name if yours is different.

## Setup

**Requirements:** Python 3.9+, [Ollama](https://ollama.com), and a browser.

1. Install Ollama and download the model:

   ```bash
   ollama pull llama3.2:1b
   ```

2. Make sure Ollama is running (it listens on `http://localhost:11434`).

3. Install the Python packages:

   ```bash
   pip install flask requests
   ```

4. Start the server:

   ```bash
   python app.py
   ```

5. Open the address Flask prints in your terminal (usually `http://127.0.0.1:5000`).

## How chats are stored

Everything lives in your browser's localStorage under two keys:

- `llama-chat:chats`: the list of all chats
- `llama-chat:current`: the id of the chat that was open last

Each chat looks like this:

```json
{
  "id": "c_mwcc9cz23ixa",
  "title": "hi",
  "createdAt": 1794414831086,
  "updatedAt": 1794414841317,
  "messages": [
    { "role": "user", "content": "hi", "time": 1794414838244 },
    { "role": "assistant", "content": "How can I help you today?", "time": 1794414841317 }
  ]
}
```

Things to know:

- Chats belong to one browser and one address. `localhost:5000` and `127.0.0.1:5000` count as different places and do not share chats.
- Clearing the site data in your browser deletes your chats.
- localStorage holds about 5 MB, which is plenty for text.

## Limitations

- Llama 3.2 1B is a very small model. It is fast, but it can get facts wrong, especially on technical topics. Double-check important answers.
- Long chats send the full history every time, so replies slow down as a chat grows.
- There are no accounts or sync. Your chats stay on the device you used.

## Ideas for later

- Rename chats and group history by date
- Export and import chats as a file
- Model picker (any model installed in Ollama)
- Stop button to cancel a reply while it streams