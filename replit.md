# Discord Vouch Bot

## Overview
A Discord bot that allows users to vouch for each other and track vouch counts with persistent database storage.

## Features
- `/vouch @user` - Vouch for a middleman (only users with Middleman role can be vouched)
- `/vouches @user` - Check how many vouches a user has (displays in embed)
- `/trusteds` - View the top 10 vouched middlemen (leaderboard)
- `/addvouches @user amount` - Add multiple vouches to a user (Admin only)
- `/removevouches @user amount` - Remove vouches from a user (Admin only)
- `/setvouches @user amount` - Set a user's vouch count to a specific number (Admin only)
- Permanent storage - Vouches are saved to a PostgreSQL database and persist across bot restarts

## Configuration
- Middleman Role ID: `1442642961484480665` - Only users with this role can receive vouches
- Leaderboard Channel ID: `1447184217921556555` - Live leaderboard updates in this channel

## Project Structure
- `index.js` - Main bot file with slash command handlers and database integration
- `.gitignore` - Git ignore file for Node.js
- `package.json` - Node.js dependencies

## Environment Variables Required
- `DISCORD_BOT_TOKEN` - Your Discord bot token from the Discord Developer Portal
- `DISCORD_CLIENT_ID` - Your Discord application/client ID
- `DATABASE_URL` - PostgreSQL connection string (auto-configured by Replit)

## How to Get Bot Token and Client ID
1. Go to https://discord.com/developers/applications
2. Create a new application or select existing one
3. Copy the "Application ID" - this is your `DISCORD_CLIENT_ID`
4. Go to "Bot" section and click "Reset Token" to get your `DISCORD_BOT_TOKEN`
5. Enable "Message Content Intent" under Privileged Gateway Intents if needed
6. Use the OAuth2 URL Generator to invite the bot to your server with `bot` and `applications.commands` scopes

## Database Schema
- Table: `vouches`
  - `user_id` (VARCHAR) - Discord user ID (primary key)
  - `vouch_count` (INTEGER) - Number of vouches received

## Tech Stack
- Node.js 20
- discord.js v14
- dotenv for environment variables
- PostgreSQL for persistent vouch storage
- pg (node-postgres) for database connection

## Recent Changes
- December 2025: Added PostgreSQL database for permanent vouch storage
- December 2025: Initial bot creation with /vouch and /vouches commands
