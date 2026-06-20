require('dotenv').config();
const express = require('express');
const bodyParser = require('body-parser');
const axios = require('axios');
const { Pool } = require('pg');
const path = require('path');

const {
  GITHUB_OWNER, GITHUB_REPO, GITHUB_TOKEN,
  ADMIN_TOKEN, RENDER_DEPLOY_HOOK, DATABASE_URL, LIVE_SITE_URL
} = process.env;

if (!GITHUB_OWNER || !GITHUB_REPO || !GITHUB_TOKEN || !ADMIN_TOKEN || !DATABASE_URL) {
  console.error('Missing required env vars. See .env.example');
  process.exit(1);
}

const pool = new Pool({ connectionString: DATABASE_URL });

const app = express();
app.use(bodyParser.json());
app.use(express.static(path.join(__dirname, 'public')));
app.use(require('cors')());

// middleware for admin auth
function requireAdmin(req, res, next) {
  const token = req.headers['x-admin-token'];
  if (token !== ADMIN_TOKEN) return res.status(401).json({ error: 'Unauthorized' });
  next();
}

// Products APIs (Postgres)
app.get('/api/products', async (req, res) => {
  try {
    const { rows } = await pool.query('SELECT id, title, description, price, image_url FROM products ORDER BY id');
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'db error' });
  }
});

app.post('/api/products/:id', requireAdmin, async (req, res) => {
  const { id } = req.params;
  const { title, description, price, image_url } = req.body;
  try {
    await pool.query(
      'UPDATE products SET title=$1, description=$2, price=$3, image_url=$4, updated_at = NOW() WHERE id=$5',
      [title, description, price, image_url, id]
    );
    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'db update error' });
  }
});

// GitHub API client
const githubApi = axios.create({
  baseURL: 'https://api.github.com',
  headers: { Authorization: `token ${GITHUB_TOKEN}`, 'User-Agent': 'dev-sandbox' }
});

// get file content
app.get('/api/file', async (req, res) => {
  const filePath = req.query.path;
  if (!filePath) return res.status(400).json({ error: 'path required' });
  try {
    const resp = await githubApi.get(`/repos/${GITHUB_OWNER}/${GITHUB_REPO}/contents/${encodeURIComponent(filePath)}`);
    const content = Buffer.from(resp.data.content, 'base64').toString('utf8');
    res.json({ path: filePath, content, sha: resp.data.sha });
  } catch (err) {
    console.error(err.response ? err.response.data : err);
    if (err.response && err.response.status === 404) return res.status(404).json({ error: 'not found' });
    res.status(500).json({ error: 'github read error' });
  }
});

// save file (create/update)
app.post('/api/file', requireAdmin, async (req, res) => {
  const { path: filePath, content, sha, commitMessage } = req.body;
  if (!filePath || content === undefined) return res.status(400).json({ error: 'path and content required' });

  try {
    const payload = {
      message: commitMessage || `Edit ${filePath} via dev-sandbox`,
      content: Buffer.from(content, 'utf8').toString('base64'),
      branch: 'main'
    };
    if (sha) payload.sha = sha;

    const resp = await githubApi.put(`/repos/${GITHUB_OWNER}/${GITHUB_REPO}/contents/${encodeURIComponent(filePath)}`, payload);
    res.json({ ok: true, commit: resp.data.commit });
  } catch (err) {
    console.error(err.response ? err.response.data : err);
    res.status(500).json({ error: 'github write error' });
  }
});

// push live -> trigger Render deploy hook
app.post('/api/push-live', requireAdmin, async (req, res) => {
  if (!RENDER_DEPLOY_HOOK) return res.status(400).json({ error: 'No deploy hook configured' });
  try {
    await axios.post(RENDER_DEPLOY_HOOK, {});
    res.json({ ok: true, message: 'Deploy triggered' });
  } catch (err) {
    console.error(err.response ? err.response.data : err);
    res.status(500).json({ error: 'deploy trigger error' });
  }
});

app.get('*', (req, res) => res.sendFile(path.join(__dirname, 'public', 'editor.html')));

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log('Server started on', PORT));
