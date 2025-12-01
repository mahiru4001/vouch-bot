# Discord Vouch Bot

## Overview
A Discord bot that allows users to vouch for each other and track vouch counts.

## Features
- `/vouch @user` - Vouch for a user (adds +1 to their vouch count)
- `/vouches @user` - Check how many vouches a user has (displays in embed)

## Project Structure
- `index.js` - Main bot file with slash command handlers
- `.gitignore` - Git ignore file for Node.js
- `package.json` - Node.js dependencies

## Environment Variables Required
- `DISCORD_BOT_TOKEN` - Your Discord bot token from the Discord Developer Portal
- `DISCORD_CLIENT_ID` - Your Discord application/client ID

## How to Get Bot Token and Client ID
1. Go to https://discord.com/developers/applications
2. Create a new application or select existing one
3. Copy the "Application ID" - this is your `DISCORD_CLIENT_ID`
4. Go to "Bot" section and click "Reset Token" to get your `DISCORD_BOT_TOKEN`
5. Enable "Message Content Intent" under Privileged Gateway Intents if needed
6. Use the OAuth2 URL Generator to invite the bot to your server with `bot` and `applications.commands` scopes

## Tech Stack
- Node.js 20
- discord.js v14
- dotenv for environment variables
- In-memory storage (Map) for vouch data

## Recent Changes
- December 2025: Initial bot creation with /vouch and /vouches commands
