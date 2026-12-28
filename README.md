# 🍇 Grapevine

![Project Status](https://img.shields.io/badge/status-early%20development-orange)

> [!WARNING]
> This project is in early development and is subject to frequent breaking changes. Use with caution.

Grapevine is a personal finance web application built on Cloudflare Workers and D1 database. It provides a full REST API and responsive single-page web interface with Cloudflare Access authentication, account management, and transaction tracking, deployed on Cloudflare's global edge network.

## 🌐 Quick Start

The web app runs on [Cloudflare Workers](https://workers.cloudflare.com/) with [D1](https://developers.cloudflare.com/d1/) database.

```bash
# Install dependencies
npm install

# Create a local D1 database
npx wrangler d1 create grapevine-db

# Run migrations
npx wrangler d1 execute grapevine-db --file=src/db/migrations/001_users.sql
npx wrangler d1 execute grapevine-db --file=src/db/migrations/002_accounts.sql
npx wrangler d1 execute grapevine-db --file=src/db/migrations/003_transactions.sql
npx wrangler d1 execute grapevine-db --file=src/db/migrations/004_merchants.sql
npx wrangler d1 execute grapevine-db --file=src/db/migrations/005_sessions.sql
npx wrangler d1 execute grapevine-db --file=src/db/migrations/006_single_user.sql

# Start local dev server
npx wrangler dev
```

Then open `http://localhost:8787` in your browser. Local API requests require a Cloudflare Access JWT in the `Cf-Access-Jwt-Assertion` header; see [docs/deployment.md](docs/deployment.md) for local development with `cloudflared access token`.

### Deploy to Production

Production deployment requires a Cloudflare D1 database, remote migrations, a Cloudflare Access application, and Worker configuration before deploying the Worker. Follow the complete step-by-step guide in [docs/deployment.md](docs/deployment.md).

See [docs/api.md](docs/api.md) for the full API documentation.

## 📖 Features

- **User Authentication**: Single-owner authentication via Cloudflare Access JWT validation (RS256) with no in-app registration or password storage.
- **Account Management**: Create and track multiple financial accounts (checking, savings, credit card, cash) with balance and currency tracking.
- **Transaction Tracking**: Record transactions across accounts with amount, category, date, and status.
- **Single Page Application**: Fast, dark-mode terminal-inspired responsive UI served directly from Cloudflare edge.

## 🤝 Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

### 🛠️ Development

**Dependencies:**
- **[Node.js](https://nodejs.org/)**: version 18+
- **[Wrangler CLI](https://developers.cloudflare.com/workers/wrangler/)**: `npm install -g wrangler`

```bash
git clone https://github.com/Nightails/Grapevine.git
cd Grapevine
npm install
npx wrangler dev
```

#### ✅ Type Checking

```bash
npm run types
```

### 📚 Documentation

- [Architecture](docs/architecture.md)
- [Database](docs/database.md)
- [Environment variables](docs/environment_variables.md)
- [Deployment](docs/deployment.md)
- [API Reference](docs/api.md)

---

## 🏛️ License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.
