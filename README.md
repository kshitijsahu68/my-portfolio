# Designer Portfolio & Studio Dashboard

A minimalistic, editorial portfolio website paired with a private single-admin Studio Dashboard to manage case studies, experiences, recommendations, profile/contact details, and resume PDFs without touching code.

## Running Locally (Windows PowerShell)

From `C:\Users\kshit\.gemini\antigravity\scratch\designer-portfolio`:

```powershell
.\start.ps1
```

Or specify a custom port:

```powershell
.\start.ps1 -Port 8080
```

- **Public Portfolio**: `http://127.0.0.1:8080/`
- **Private Studio Dashboard**: `http://127.0.0.1:8080/admin`

## Deployment

### Option 1: Static Deployment on Vercel (Recommended for Public Portfolio)
The `public/` folder is self-contained for static hosting via [vercel.json](vercel.json):
- `public/data/portfolio.json` holds the full exported portfolio + experience JSON.
- `public/uploads/` holds the resume PDF, project PDFs, and cover/gallery images.
- Whenever the local Java app runs or saves changes, `PortfolioStore` automatically re-syncs `public/data/portfolio.json` and `public/uploads/`.

### Option 2: Full-Stack Deployment (Docker / Render / Railway / Fly.io)
This project is zero-dependency Java 8 and includes `Dockerfile`, `Procfile`, and `start.sh` for running both the public site and `/admin` dashboard:

### Environment Variables

| Variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `8080` | HTTP port to listen on |
| `HOST` | `127.0.0.1` (`0.0.0.0` when `PORT` is set) | Bind address |
| `DATA_DIR` | `./data` | Persistent directory for `portfolio.json`, `experience.json`, `auth.json`, and `uploads/` |
| `PORTFOLIO_ADMIN_EMAIL` | `kshitijsahu16@gmail.com` | Initial admin email when `auth.json` does not yet exist |
| `PORTFOLIO_ADMIN_PASSWORD` | `studio-portfolio-2026` | Initial admin password when `auth.json` does not yet exist (change after login under **Account Security**) |

> **Security note**: `data/auth.json` is excluded via `.gitignore` so local password hashes and session secrets are never committed to Git. Set `PORTFOLIO_ADMIN_EMAIL` and `PORTFOLIO_ADMIN_PASSWORD` in your hosting provider's environment variables on first deploy (or mount a persistent disk at `DATA_DIR`).

### Docker

```bash
docker build -t my-portfolio .
docker run -p 8080:8080 \
  -e PORTFOLIO_ADMIN_EMAIL="kshitijsahu16@gmail.com" \
  -e PORTFOLIO_ADMIN_PASSWORD="your-strong-password" \
  my-portfolio
```

### Initializing Git & Pushing to GitHub

From the project folder (requires `git` and GitHub CLI `gh`):

```powershell
git init -b main
git add .
git commit -m "Initial commit: Designer Portfolio and Studio Dashboard"
gh auth login
gh repo create my-portfolio --private --source=. --remote=origin --push
```

## Architecture

- **Backend**: Zero-dependency Java 8 (`com.sun.net.httpserver.HttpServer`) serving REST APIs, PBKDF2 + HMAC-SHA256 cookie auth, multipart PDF/image uploads, and clean SPA routes (`/`, `/project/:slug`, `/admin`).
- **Storage**: Atomic JSON persistence (`data/portfolio.json`, `data/experience.json`, `data/auth.json`) and local uploaded assets (`data/uploads/resume.pdf`, `data/uploads/images/`, `data/uploads/pdfs/`).
- **Frontend**: Dark-default + Light-toggle responsive design system (`public/css/tokens.css`, `portfolio.css`, `admin.css`), animated UI grid & cursor-responsive mist canvas (`public/js/bg-motion.js`), safe Markdown rendering (`public/js/markdown.js`), fullscreen image lightbox, and an in-page Resume PDF preview modal.
