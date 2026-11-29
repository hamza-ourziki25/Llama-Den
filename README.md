# Llama Den

A small web app to chat with AI models from the browser. It works with a **local model** (Llama 3.2 1B through Ollama) and with **cloud models** from Groq, Google, NVIDIA and OpenRouter, using your own API keys.

The backend is a Flask server. The frontend is plain HTML, CSS and JavaScript, with no build step. Chats are saved in the browser (localStorage), so no database is needed.

## Features

- Chat with a local model or with free cloud models
- Model picker: choose a provider, hover it to see its models, each tagged `free` or `limited`
- Streaming replies (words appear as they are generated)
- Conversation memory within a chat
- Markdown in replies (bold, lists, headings, code blocks, `*text*` highlight)
- History page to review and delete past chats (with a confirmation popup)
- Enter sends, Shift+Enter adds a new line, and the page only auto-scrolls while you are at the bottom
- Backend whitelist: only models listed in `models_free.json` can be used, so nobody can spend your credits on other models
- Optional Docker setup

## Tech stack

| Part | Tool | Why |
|---|---|---|
| Local model runner | Ollama | Runs `llama3.2:1b` on your machine |
| Cloud models | Groq, Google, NVIDIA, OpenRouter | All reached through OpenAI-compatible chat APIs |
| Backend | Flask + requests | Forwards messages and streams the answer back |
| Frontend | HTML, CSS, vanilla JS | No framework |
| Storage | Browser localStorage | Saves history without a database |
| Packaging | Docker (optional) | Runs the web app in a container |

## How it works

```
                                   ┌──▶ Ollama (local, llama3.2:1b)
Browser ──POST /chat──▶ Flask ─────┤
   ▲     {provider, model,         ├──▶ Groq / Google / NVIDIA / OpenRouter
   │      messages}                │      (API keys from backend/.env)
   └──── streamed plain text ◀─────┘
```

1. You pick a model in the header and send a message. The page saves it to the current chat right away.
2. The browser sends `provider`, `model` and the whole conversation (`role` and `content` of each message) to `/chat`. Sending the full list is what gives the model its memory.
3. Flask checks that the model is in `models_free.json`, then forwards the request to the right provider and streams the answer back as plain text.
4. The page renders the stream as markdown and saves the finished reply to the chat.
5. The History page reads the same chats from localStorage. Opening one loads it into the chat page with `/?chat=<id>`.

## Project structure

```
chat-project/
├── backend/
│   ├── app.py                # Flask server: pages, /models and /chat
│   ├── .env                  # your API keys (never committed)
│   └── .env.example          # template for .env
├── frontend/
│   ├── html/
│   │   ├── index.html        # chat page
│   │   └── history.html      # history page
│   ├── css/
│   │   ├── style.css         # shared styles
│   │   ├── models.css        # model picker styles
│   │   └── history.css       # history page and popup styles
│   └── js/
│       ├── storage.js        # ChatStore: saves and loads chats
│       ├── markdown.js       # safe markdown renderer
│       ├── models.js         # model picker
│       ├── script.js         # chat page logic
│       └── history.js        # history page logic
├── test_models/
│   ├── list_models.py        # step 1: list every model for each API key
│   ├── filter_models.py      # step 2: test which models you can really use
│   ├── build_models.py       # step 3: build a clean models.json
│   ├── fix_free.py           # step 4: mark free models and write models_free.json
│   └── models_free.json      # the file the backend reads
├── docker/
│   ├── Dockerfile
│   ├── Dockerfile.dockerignore
│   └── docker-compose.yml
├── requirements.txt
├── .gitignore
└── README.md
```

## Requirements

- Python 3.9 or newer
- A browser
- [Ollama](https://ollama.com) (only if you want the local model)
- API keys for the cloud providers you want (optional, each one is independent)
- Docker (optional)

## Step 1: Get the project

```bash
git clone <your-repo-url>
cd chat-project
```

## Step 2: Install Python packages

Create a virtual environment, activate it, then install the packages.

```bash
python -m venv venv

# Windows (PowerShell)
venv\Scripts\activate

# Linux / macOS / WSL
source venv/bin/activate

pip install -r requirements.txt
```

`requirements.txt` contains:

```
blinker==1.9.0
certifi==2026.10.23
charset-normalizer==3.5.2
click==8.5.1
Flask==3.1.3
idna==3.20
itsdangerous==2.2.0
Jinja2==3.1.6
MarkupSafe==3.0.4
requests==2.34.2
urllib3==2.8.0
Werkzeug==3.1.9
flask-cors==6.0.5
python-dotenv
```

## Step 3: Install the local model (optional)

Skip this step if you only want cloud models.

1. Install Ollama from https://ollama.com.
2. Download the model:

   ```bash
   ollama pull llama3.2:1b
   ollama list
   ```

3. Make sure Ollama is running. It listens on `http://localhost:11434`. On Windows it normally runs in the background.

Ollama only offers `llama3.2:1b` in this app, whatever else you have installed.

## Step 4: Add your API keys

Copy the template and fill in the keys you have:

```bash
# Windows (PowerShell)
copy backend\.env.example backend\.env

# Linux / macOS / WSL
cp backend/.env.example backend/.env
```

`backend/.env`:

```dotenv
GROQ_API_KEY=your_api_key_here
NVIDIA_API_KEY=your_api_key_here
GOOGLE_API_KEY=your_api_key_here
OPENROUTER_API_KEY=your_api_key_here

# Optional
# OLLAMA_URL=http://localhost:11434
```

Where to get a key:

| Provider | Where |
|---|---|
| Groq | https://console.groq.com |
| Google (Gemini) | https://aistudio.google.com |
| NVIDIA | https://build.nvidia.com |
| OpenRouter | https://openrouter.ai/keys |

You do not need all of them. A provider with no key is hidden in the model picker.

> **Never commit `backend/.env`.** The `.gitignore` already ignores it. Check with `git check-ignore -v backend/.env`. If you ever pushed a key by mistake, delete it at the provider and create a new one.

## Step 5: Build your list of usable models

The model picker reads `test_models/models_free.json`. A starter file may already be in the repo, but the models available to **your** keys can be different, so you should generate your own. The four scripts in `test_models/` do it step by step.

Run them from inside the `test_models` folder:

```bash
cd test_models
```

### About the API keys in these scripts

The scripts call `load_dotenv()`, which searches the script's folder and its parent folders. Your keys are in `backend/.env`, which is not on that path. Pick one:

- Copy `backend/.env` to `test_models/.env` (it is gitignored too), or
- In each script, replace `load_dotenv()` with:

  ```python
  import os
  load_dotenv(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "backend", ".env"))
  ```

### 5.1 List every model (`list_models.py`)

```bash
python list_models.py
python list_models.py llama     # optional: only names containing "llama"
```

Asks each provider which models exist and saves them in `models.json`. This is the full catalog, not the list of models you can use.

### 5.2 Test which ones really work (`filter_models.py`)

```bash
python filter_models.py
```

Skips models that are not text chat models (embeddings, whisper, image, TTS, safety...), then sends a tiny "Say hi" request to each remaining model. The results go to `working_models.json`:

- `ok`: the model answered, you can use it
- `limited`: you have access, but a rate limit was hit during the test (mostly Google preview and pro models)
- Anything else is dropped

OpenRouter: by default only `:free` models are tested.

> **Warning:** `python filter_models.py --paid` also tests the paid OpenRouter models. That is about 300 real requests and costs credits. Do not use it unless you really want to.

### 5.3 Build a clean `models.json` (`build_models.py`)

```bash
python build_models.py
```

- Moves the old full list to `all_models.json` (so you can re-run step 5.2 later)
- Keeps only the `ok` and `limited` models from `working_models.json`
- Adds the local `llama3.2:1b`
- Writes the result to `models.json`

### 5.4 Keep only the free models (`fix_free.py`)

```bash
python fix_free.py
```

Reads the real prices from OpenRouter and fixes the `free` flag, then writes **`models_free.json`**, which is the file the backend uses. It also rewrites `models.json` with the corrected flag.

### Re-running the pipeline later

`filter_models.py` expects the **raw** list in `models.json`. After step 5.3, `models.json` has a different format, so to start over:

```bash
# Windows (PowerShell)
copy all_models.json models.json
# Linux / macOS / WSL
cp all_models.json models.json

python filter_models.py
python build_models.py
python fix_free.py
```

### Check the result

```bash
cd ..
```

Open `test_models/models_free.json` and delete any entry you do not want in the picker. Some entries pass the test but are not normal assistants, for example `openrouter/free` (a router that picks a random free model), `nvidia/switchyard`, or `nvidia/ising-calibration-1.5-31b`.

## Step 6: Run the app

### Option A: run it directly with Python

From the `backend` folder:

```bash
cd backend
python app.py
```

Open http://localhost:5000.

### Option B: run it with Docker

The container runs the web app only. Ollama keeps running on your own computer.

1. Make sure `backend/.env` exists (Step 4) and Ollama is running (Step 3).
2. From the **project root**:

   ```bash
   docker compose -f docker/docker-compose.yml up --build
   ```

3. Open http://localhost:5000.
4. To stop it: press `Ctrl+C`, or run `docker compose -f docker/docker-compose.yml down`.

How it is set up (`docker/docker-compose.yml`):

```yaml
name: llama-den

services:
  web:
    build:
      context: ..
      dockerfile: docker/Dockerfile
    ports:
      - "5000:5000"
    env_file:
      - ../backend/.env
    environment:
      OLLAMA_URL: http://host.docker.internal:11434
    extra_hosts:
      - "host.docker.internal:host-gateway"
    volumes:
      - ../test_models:/app/test_models:ro
    restart: unless-stopped
```

- Paths in a compose file are relative to the compose file, so the `.env` is `../backend/.env`.
- `host.docker.internal` is how the container reaches Ollama on your computer.
- The `test_models` volume lets you edit `models_free.json` without rebuilding the image.
- After changing code in `backend/` or `frontend/`, run `up --build` again.

Check that the container can reach Ollama:

```bash
docker compose -f docker/docker-compose.yml exec web python -c "import requests; print(requests.get('http://host.docker.internal:11434').text)"
```

It should print `Ollama is running`. If it does not, Ollama may only be listening on `127.0.0.1`. Set `OLLAMA_HOST=0.0.0.0` in Ollama's environment and restart it. This exposes Ollama to your local network, so only do it on a network you trust. Windows Firewall can also block port 11434.

## Step 7: Use the app

1. Open http://localhost:5000.
2. Click the model button in the header. Hover a provider (Ollama, Groq, Google, NVIDIA, OpenRouter) to see its models, then click one. The choice is remembered in your browser.
3. Type a message. **Enter** sends, **Shift+Enter** adds a new line.
4. **New chat** starts a fresh conversation. **History** lists your saved chats; click one to reopen it, or click **×** to delete it (a popup asks you to confirm).

Tips:

- Use `*text*` to get a highlight and `**text**` for bold.
- When you switch models in the middle of a chat, the new model sees the old replies as if it wrote them, so it may claim to be the previous model. Start a **New chat** to compare models fairly.
- `limited` models can return a rate-limit error if you send messages quickly. The error text from the provider is shown in the chat.

## Testing the backend without the frontend

```bash
# list the models the backend offers
curl http://localhost:5000/models
```

The backend prints one line per request, so you can see which model was used:

```
[chat] provider=groq model=openai/gpt-oss-20b messages=3
```

Send a chat request. On **Linux, macOS and WSL**:

```bash
curl -N -X POST http://localhost:5000/chat \
  -H "Content-Type: application/json" \
  -d '{"provider":"groq","model":"openai/gpt-oss-20b","messages":[{"role":"user","content":"hi"}]}'
```

On **Windows PowerShell**, `curl.exe` breaks the quotes inside the JSON. Use this instead:

```powershell
$body = @{
  provider = "groq"
  model = "openai/gpt-oss-20b"
  messages = @(@{ role = "user"; content = "hi" })
} | ConvertTo-Json -Depth 5

Invoke-RestMethod -Uri http://localhost:5000/chat -Method POST -ContentType "application/json" -Body $body
```

## API

| Route | Method | Description |
|---|---|---|
| `/` | GET | Chat page |
| `/history.html` | GET | History page |
| `/models` | GET | Models from `models_free.json`, grouped by provider. Providers without an API key are left out. Ollama always shows only `llama3.2:1b`. |
| `/chat` | POST | Body: `{ "provider": "...", "model": "...", "messages": [{ "role": "...", "content": "..." }] }`. Streams plain text. If `provider` and `model` are missing, it uses Ollama. |

Errors come back as JSON `{ "error": "..." }` with a normal HTTP status (401, 403, 429, 502...), and the page shows the message.

## How chats are stored

Everything lives in your browser's localStorage:

- `llama-chat:chats`: the list of all chats
- `llama-chat:current`: the id of the chat that was open last
- `llamaden.model`: the model you picked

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

- Chats belong to one browser and one address. `localhost:5000` and `127.0.0.1:5000` do not share chats.
- Clearing the site data in your browser deletes your chats.
- localStorage holds about 5 MB, which is plenty for text.
- Rebuilding or restarting Docker does not delete chats, because they are not stored in the container.

## Troubleshooting

| Problem | Cause and fix |
|---|---|
| `GET / 404` | Flask cannot find `frontend/html/index.html`. Check the folders (`html`, `css`, `js`) and that `app.py` has only one `/` route. Restart the server. |
| No model button in the header | `index.html` is missing the `models.css` link, the model picker markup, or `models.js`. `models.js` must load **before** `script.js`. |
| History page is empty or throws `Cannot read properties of null` | `history.html` is a copy of `index.html`. It must be the History page with `id="list"`, loading `history.js`. |
| A provider is missing in the picker | Its key is missing or empty in `backend/.env`. Restart the server after editing `.env`. |
| `Model not allowed` | The model is not in `models_free.json`. Add it there (the file is re-read on every request, no restart needed). |
| `429` error | You hit the provider's rate limit. Wait a bit or use another model. |
| Ollama error or connection refused | Ollama is not running, or the model is not installed (`ollama pull llama3.2:1b`). In Docker, see the Ollama check in Step 6. |
| `env file ... .env not found` (Docker) | The path in `docker-compose.yml` must be `../backend/.env`, and the file must exist. |
| The menu appears behind the chat | The header needs `position: relative; z-index: 30;` and `overflow: visible` (see `models.css`). |
| Styles do not update | Hard refresh with `Ctrl + F5`. |

## Cost and safety

- Groq, NVIDIA and Google models in `models_free.json` are used on free tiers. Free tiers have rate limits.
- OpenRouter is prepaid. Models ending in `:free` cost nothing, and paid models draw from your credit balance. Turn off auto top-up and set a credit limit on your key at https://openrouter.ai/settings/credits.
- The backend refuses any model that is not in `models_free.json`. Keep paid models out of that file.
- A long chat resends the full history on every message, so tokens (and cost on paid models) grow with the chat length.
- Do not expose the app to the internet as it is. It has no login, and anyone who can reach it can use your keys on the allowed models.

## Limitations

- `llama3.2:1b` is a very small model. It is fast, but it can get facts wrong.
- Long chats send the full history every time, so replies slow down as a chat grows.
- Models often do not know their own name. Check the terminal log line to see which model was really called.
- Reasoning models may pause before the first words appear, because only the final answer is streamed.
- There are no accounts or sync. Your chats stay in the browser you used.

## Ideas for later

- Save the model with each chat, and show which model wrote each reply
- Search box in the model picker
- Send only the last N messages to the model
- Stop button to cancel a reply while it streams
- Rename chats, export and import chats as a file