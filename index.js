require('dotenv').config();
const { Client, GatewayIntentBits } = require('discord.js');
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');

const statsService = require('./services/statsService');
const expiryService = require('./services/expiryService');
const logger = require('./utils/logger');
const apiRoutes = require('./routes/api');

// --- INITIALIZE DISCORD CLIENT ---
const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildPresences,
    GatewayIntentBits.GuildVoiceStates
  ]
});

client.once('ready', async () => {
  console.log(`[Discord Bot] Logged in as ${client.user.tag}`);
  
  // Initialize services that depend on the client being ready
  statsService.init(client);
  expiryService.init(client);
  
  await logger.log('BOT_STARTED', null, 'Discord bot and background services started.');
});

// Handle errors gracefully
client.on('error', (err) => logger.error(`Discord Client Error: ${err.message}`));

// --- INITIALIZE EXPRESS SERVER ---
const app = express();
app.use(cors());
app.use(express.json());

// API Routes
app.use('/', apiRoutes(client));

// Basic Health Check
app.get('/health', (req, res) => res.send('OK'));

// --- CONNECT TO DATABASE AND START ---
const PORT = process.env.PORT || 3000;

async function start() {
  try {
    await mongoose.connect(process.env.MONGO_URI, {
      useNewUrlParser: true,
      useUnifiedTopology: true
    });
    console.log('[MongoDB] Connected to Atlas');

    client.login(process.env.BOT_TOKEN);

    app.listen(PORT, () => {
      console.log(`[Express] Server running on port ${PORT}`);
    });
  } catch (err) {
    console.error('Critical Error during startup:', err);
    process.exit(1);
  }
}

start();
