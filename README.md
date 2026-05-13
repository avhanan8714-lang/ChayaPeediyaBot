# Chaya Peediya Backend

Production-ready Node.js backend for Chaya Peediya. Combines an Express.js REST API and a Discord.js bot.

## Features
- **Live Server Counters:** Caches member, online, and voice stats every 30s.
- **Membership Management:** API endpoints for creating, extending, and removing subscriptions.
- **Role Automation:** Automatically assigns/removes Discord roles based on subscription status.
- **Expiry System:** Background job checks for expired memberships every 5 minutes.
- **Modular Structure:** Easy to maintain and scale.
- **Security:** Secured with API Key (Authorization header).

## Prerequisites
- Node.js v16.11.0 or higher
- MongoDB Atlas Database
- Discord Bot Token with Server Members and Presence Intents enabled.

## Installation

1. Clone or download the `backend` folder.
2. Install dependencies:
   ```bash
   npm install
   ```
3. Configure environment variables:
   - Copy `.env.example` to `.env`.
   - Fill in your bot token, client ID, guild ID, MongoDB URI, and a secure API Secret.

4. Start the server:
   ```bash
   npm start
   ```

## API Endpoints

| Method | Endpoint | Description | Auth Required |
| :--- | :--- | :--- | :--- |
| `GET` | `/server-stats` | Get live server statistics | No |
| `GET` | `/bot-status` | Get bot status and latency | No |
| `POST` | `/create-subscription` | Create/Update subscription and give role | Yes |
| `POST` | `/extend-subscription` | Extend existing subscription | Yes |
| `POST` | `/remove-subscription` | Remove role and disable subscription | Yes |
| `POST` | `/sync-memberships` | Sync DB memberships with Discord roles | Yes |

## Security
Add your `API_SECRET` to the `Authorization` header when calling protected endpoints from your PHP website.

## Deployment on Render
1. Create a new **Web Service** on Render.
2. Connect your repository.
3. Set **Environment Variables** in the Render dashboard.
4. Set **Build Command**: `npm install`
5. Set **Start Command**: `npm start`
