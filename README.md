# 🍇 Grapevine

![Project Status](https://img.shields.io/badge/status-early%20development-orange)

> [!WARNING]
> This project is in early development and is subject to frequent breaking changes. Use with caution.

Grapevine is a personal finance web application built on Cloudflare Workers and D1 database. It provides a full REST API and a desktop-first Astro web dashboard with Cloudflare Access authentication, account overview, recent transaction tracking, and a dedicated logout page, deployed on Cloudflare's global edge network.

## 🌐 Quick Start

The web app runs on [Cloudflare Workers](https://workers.cloudflare.com/) with [D1](https://developers.cloudflare.com/d1/) database.

```bash
# Install dependencies
npm install

# Create the D1 database
cf d1 create --name grapevine-db

# Run all local migrations
npm run migrate

# Start local dev server
cf dev
```

> This repository has both `wrangler.toml` and `cloudflare.config.ts`. Production deploys currently use Wrangler (`npm run deploy`) because `cf build` and `cf deploy` can't build this Astro project yet. See [docs/deployment.md](docs/deployment.md) for details.

Then open `http://localhost:8787` in your browser to view the dashboard. The sign-out page is at `/logout`, and `/login` redirects to `/`. Local API requests require a Cloudflare Access JWT in the `Cf-Access-Jwt-Assertion` header; see [docs/deployment.md](docs/deployment.md) for local development with `cloudflared access token`.

### Deploy to Production

Production deployment requires a Cloudflare D1 database, remote migrations, a Cloudflare Access application, and Worker configuration before deploying the Worker. Follow the complete step-by-step guide in [docs/deployment.md](docs/deployment.md). Deploys run `npm run deploy` through the scripts in `scripts/` so the real database ID and Access values are injected only while the command runs.

See [docs/api.md](docs/api.md) for the full API documentation.

## 📖 Features

- **User Authentication**: Single-owner authentication via Cloudflare Access JWT validation (RS256) with no in-app registration or password storage.
- **Account Management**: Create and track multiple financial accounts (checking, savings, credit card, cash) with balance and currency tracking.
- **Transaction Tracking**: Record transactions across accounts with amount, category, date, and status.
- **Web Dashboard**: Static Astro frontend served from the Cloudflare edge with a desktop-first sidebar layout, total balance and activity summary cards, account cards, recent transaction rows with `Intl.NumberFormat` currency formatting, and a dedicated `/logout` page.

## 🤝 Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

By submitting a contribution, you agree that it will be licensed under the MIT License.

### 🛠️ Development

**Dependencies:**
- **[Node.js](https://nodejs.org/)**: version 18+
- **[Cloudflare CLI (`cf`)](https://developers.cloudflare.com/cf/)**: `npm install --global cf@latest`

```bash
git clone https://github.com/Nightails/Grapevine.git
cd Grapevine
npm install
cf dev
```

#### ✅ Type Checking

```bash
npm run types
```

#### 🗄️ Database Migrations

Apply every SQL file in `src/db/migrations/` in filename order:

```bash
# Local database
npm run migrate

# Remote production database
npm run migrate:remote
```

See [docs/database.md](docs/database.md) for details.

### 📚 Documentation

- [Architecture](docs/architecture.md)
- [Frontend](docs/frontend.md)
- [Database](docs/database.md)
- [Environment variables](docs/environment_variables.md)
- [Deployment](docs/deployment.md)
- [API Reference](docs/api.md)

---

## 🏛️ License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.
