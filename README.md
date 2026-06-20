# Dev Sandbox

This project is a Developer Sandbox that lets an admin edit site files (frontend), update product data in PostgreSQL, commit changes to a GitHub repository, and trigger a deploy on Render via a deploy hook.

IMPORTANT: Keep secrets (GITHUB_TOKEN, ADMIN_TOKEN) safe and never commit a .env file to the repository.

Environment (.env)
- GITHUB_OWNER: your GitHub username
- GITHUB_REPO: dev-sandbox
- GITHUB_TOKEN: GitHub Personal Access Token with repo access
- ADMIN_TOKEN: strong secret for admin actions
- DATABASE_URL: Postgres connection string
- RENDER_DEPLOY_HOOK: Render deploy hook URL (optional but recommended)
- LIVE_SITE_URL: URL of the live site preview

Files of interest:
- server.js - main server (Express)
- public/editor.html - simple web editor UI
- site/index.html - example live site file
- init.sql - DB schema and sample data

See the README in your Render dashboard and the earlier chat for deployment steps.
