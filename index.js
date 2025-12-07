require('dotenv').config();
const { Client, GatewayIntentBits, REST, Routes, SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits } = require('discord.js');
const { Pool } = require('pg');

const MIDDLEMAN_ROLE_ID = '1442642961484480665';
const LEADERBOARD_CHANNEL_ID = '1447184217921556555';

const client = new Client({
  intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMembers]
});

const pool = new Pool({
  connectionString: process.env.DATABASE_URL
});

let leaderboardMessageId = null;

async function initDatabase() {
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS vouches (
        user_id VARCHAR(255) PRIMARY KEY,
        vouch_count INTEGER DEFAULT 0
      )
    `);
    await pool.query(`
      CREATE TABLE IF NOT EXISTS bot_settings (
        key VARCHAR(255) PRIMARY KEY,
        value TEXT
      )
    `);
    const result = await pool.query("SELECT value FROM bot_settings WHERE key = 'leaderboard_message_id'");
    if (result.rows.length > 0) {
      leaderboardMessageId = result.rows[0].value;
    }
    console.log('Database initialized successfully!');
  } catch (error) {
    console.error('Error initializing database:', error);
  }
}

async function saveLeaderboardMessageId(messageId) {
  await pool.query(`
    INSERT INTO bot_settings (key, value)
    VALUES ('leaderboard_message_id', $1)
    ON CONFLICT (key)
    DO UPDATE SET value = $1
  `, [messageId]);
  leaderboardMessageId = messageId;
}

async function getVouches(userId) {
  const result = await pool.query(
    'SELECT vouch_count FROM vouches WHERE user_id = $1',
    [userId]
  );
  return result.rows.length > 0 ? result.rows[0].vouch_count : 0;
}

async function getLeaderboard(limit = 10) {
  const result = await pool.query(
    'SELECT user_id, vouch_count FROM vouches WHERE vouch_count > 0 ORDER BY vouch_count DESC LIMIT $1',
    [limit]
  );
  return result.rows;
}

async function addVouch(userId) {
  await pool.query(`
    INSERT INTO vouches AS v (user_id, vouch_count)
    VALUES ($1, 1)
    ON CONFLICT (user_id)
    DO UPDATE SET vouch_count = v.vouch_count + 1
  `, [userId]);
}

async function addVouchesAmount(userId, amount) {
  await pool.query(`
    INSERT INTO vouches AS v (user_id, vouch_count)
    VALUES ($1, $2)
    ON CONFLICT (user_id)
    DO UPDATE SET vouch_count = v.vouch_count + $2
  `, [userId, amount]);
}

async function removeVouchesAmount(userId, amount) {
  await pool.query(`
    INSERT INTO vouches AS v (user_id, vouch_count)
    VALUES ($1, 0)
    ON CONFLICT (user_id)
    DO UPDATE SET vouch_count = GREATEST(0, v.vouch_count - $2)
  `, [userId, amount]);
}

async function setVouches(userId, amount) {
  await pool.query(`
    INSERT INTO vouches (user_id, vouch_count)
    VALUES ($1, $2)
    ON CONFLICT (user_id)
    DO UPDATE SET vouch_count = $2
  `, [userId, amount]);
}

async function createLeaderboardEmbed() {
  const leaderboardData = await getLeaderboard(10);
  
  let leaderboardText = '';
  if (leaderboardData.length === 0) {
    leaderboardText = 'No vouches recorded yet!';
  } else {
    for (let i = 0; i < leaderboardData.length; i++) {
      const medal = i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : `**${i + 1}.**`;
      leaderboardText += `${medal} <@${leaderboardData[i].user_id}> - **${leaderboardData[i].vouch_count}** vouches\n`;
    }
  }

  return new EmbedBuilder()
    .setColor(0xFFD700)
    .setTitle('🏆 Live Vouch Leaderboard')
    .setDescription(leaderboardText)
    .setTimestamp()
    .setFooter({ text: 'Updates automatically • Last updated' });
}

async function updateLiveLeaderboard() {
  try {
    const channel = await client.channels.fetch(LEADERBOARD_CHANNEL_ID);
    if (!channel) {
      console.error('Leaderboard channel not found');
      return;
    }

    const embed = await createLeaderboardEmbed();

    if (leaderboardMessageId) {
      try {
        const message = await channel.messages.fetch(leaderboardMessageId);
        await message.edit({ embeds: [embed] });
        console.log('Leaderboard updated successfully');
      } catch (error) {
        console.log('Previous leaderboard message not found, creating new one...');
        const newMessage = await channel.send({ embeds: [embed] });
        await saveLeaderboardMessageId(newMessage.id);
        console.log('New leaderboard message created');
      }
    } else {
      const newMessage = await channel.send({ embeds: [embed] });
      await saveLeaderboardMessageId(newMessage.id);
      console.log('Leaderboard message created');
    }
  } catch (error) {
    console.error('Error updating live leaderboard:', error);
  }
}

const commands = [
  new SlashCommandBuilder()
    .setName('vouch')
    .setDescription('Vouch for a middleman')
    .addUserOption(option =>
      option.setName('user')
        .setDescription('The middleman to vouch for')
        .setRequired(true)
    ),
  new SlashCommandBuilder()
    .setName('vouches')
    .setDescription('Check how many vouches a user has')
    .addUserOption(option =>
      option.setName('user')
        .setDescription('The user to check vouches for')
        .setRequired(true)
    ),
  new SlashCommandBuilder()
    .setName('trusteds')
    .setDescription('View the top vouched middlemen'),
  new SlashCommandBuilder()
    .setName('addvouches')
    .setDescription('Add vouches to a user (Admin only)')
    .addUserOption(option =>
      option.setName('user')
        .setDescription('The user to add vouches to')
        .setRequired(true)
    )
    .addIntegerOption(option =>
      option.setName('amount')
        .setDescription('Number of vouches to add')
        .setRequired(true)
        .setMinValue(1)
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),
  new SlashCommandBuilder()
    .setName('removevouches')
    .setDescription('Remove vouches from a user (Admin only)')
    .addUserOption(option =>
      option.setName('user')
        .setDescription('The user to remove vouches from')
        .setRequired(true)
    )
    .addIntegerOption(option =>
      option.setName('amount')
        .setDescription('Number of vouches to remove')
        .setRequired(true)
        .setMinValue(1)
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),
  new SlashCommandBuilder()
    .setName('setvouches')
    .setDescription('Set a user\'s vouch count (Admin only)')
    .addUserOption(option =>
      option.setName('user')
        .setDescription('The user to set vouches for')
        .setRequired(true)
    )
    .addIntegerOption(option =>
      option.setName('amount')
        .setDescription('Number to set vouches to')
        .setRequired(true)
        .setMinValue(0)
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
].map(command => command.toJSON());

async function registerCommands() {
  const rest = new REST({ version: '10' }).setToken(process.env.DISCORD_BOT_TOKEN);

  try {
    console.log('Started refreshing application (/) commands.');

    await rest.put(
      Routes.applicationCommands(process.env.DISCORD_CLIENT_ID),
      { body: commands }
    );

    console.log('Successfully reloaded application (/) commands.');
  } catch (error) {
    console.error('Error registering commands:', error);
  }
}

client.once('ready', async () => {
  console.log(`Logged in as ${client.user.tag}!`);
  await initDatabase();
  registerCommands();
  
  await updateLiveLeaderboard();
  setInterval(updateLiveLeaderboard, 60000);
});

client.on('interactionCreate', async interaction => {
  if (!interaction.isChatInputCommand()) return;

  const { commandName } = interaction;

  if (commandName === 'vouch') {
    const targetUser = interaction.options.getUser('user');
    
    if (targetUser.id === interaction.user.id) {
      return interaction.reply({
        content: 'You cannot vouch for yourself!',
        ephemeral: true
      });
    }

    try {
      const member = await interaction.guild.members.fetch(targetUser.id);
      
      if (!member.roles.cache.has(MIDDLEMAN_ROLE_ID)) {
        return interaction.reply({
          content: 'You can only vouch for users with the Middleman role!',
          ephemeral: true
        });
      }

      await addVouch(targetUser.id);

      const embed = new EmbedBuilder()
        .setColor(0x00FF00)
        .setTitle('Vouch Received!')
        .setDescription(`Thank you for vouching us!\n\n${interaction.user} has vouched for ${targetUser}`)
        .setTimestamp()
        .setFooter({ text: 'Vouch System' });

      await interaction.reply({ embeds: [embed] });
      
      await updateLiveLeaderboard();
    } catch (error) {
      console.error('Error adding vouch:', error);
      await interaction.reply({
        content: 'There was an error recording the vouch. Please try again.',
        ephemeral: true
      });
    }
  }

  if (commandName === 'vouches') {
    const targetUser = interaction.options.getUser('user');

    try {
      const userVouches = await getVouches(targetUser.id);

      const embed = new EmbedBuilder()
        .setColor(0x5865F2)
        .setTitle('Vouch Count')
        .setThumbnail(targetUser.displayAvatarURL({ dynamic: true }))
        .addFields(
          { name: 'User', value: `${targetUser}`, inline: true },
          { name: 'Total Vouches', value: `${userVouches}`, inline: true }
        )
        .setTimestamp()
        .setFooter({ text: 'Vouch System' });

      await interaction.reply({ embeds: [embed] });
    } catch (error) {
      console.error('Error getting vouches:', error);
      await interaction.reply({
        content: 'There was an error checking the vouches. Please try again.',
        ephemeral: true
      });
    }
  }

  if (commandName === 'trusteds') {
    try {
      const leaderboardData = await getLeaderboard(10);

      if (leaderboardData.length === 0) {
        return interaction.reply({
          content: 'No vouches have been recorded yet!',
          ephemeral: true
        });
      }

      let leaderboardText = '';
      for (let i = 0; i < leaderboardData.length; i++) {
        const medal = i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : `**${i + 1}.**`;
        leaderboardText += `${medal} <@${leaderboardData[i].user_id}> - **${leaderboardData[i].vouch_count}** vouches\n`;
      }

      const embed = new EmbedBuilder()
        .setColor(0xFFD700)
        .setTitle('🏆 Vouch Leaderboard')
        .setDescription(leaderboardText)
        .setTimestamp()
        .setFooter({ text: 'Top Middlemen by Vouches' });

      await interaction.reply({ embeds: [embed] });
    } catch (error) {
      console.error('Error getting leaderboard:', error);
      await interaction.reply({
        content: 'There was an error loading the leaderboard. Please try again.',
        ephemeral: true
      });
    }
  }

  if (commandName === 'addvouches') {
    const targetUser = interaction.options.getUser('user');
    const amount = interaction.options.getInteger('amount');

    try {
      await addVouchesAmount(targetUser.id, amount);
      const newTotal = await getVouches(targetUser.id);

      const embed = new EmbedBuilder()
        .setColor(0x00FF00)
        .setTitle('Vouches Added')
        .setDescription(`Added **${amount}** vouches to ${targetUser}`)
        .addFields(
          { name: 'New Total', value: `${newTotal}`, inline: true }
        )
        .setTimestamp()
        .setFooter({ text: `Modified by ${interaction.user.tag}` });

      await interaction.reply({ embeds: [embed] });
      
      await updateLiveLeaderboard();
    } catch (error) {
      console.error('Error adding vouches:', error);
      await interaction.reply({
        content: 'There was an error adding vouches. Please try again.',
        ephemeral: true
      });
    }
  }

  if (commandName === 'removevouches') {
    const targetUser = interaction.options.getUser('user');
    const amount = interaction.options.getInteger('amount');

    try {
      await removeVouchesAmount(targetUser.id, amount);
      const newTotal = await getVouches(targetUser.id);

      const embed = new EmbedBuilder()
        .setColor(0xFF6B6B)
        .setTitle('Vouches Removed')
        .setDescription(`Removed **${amount}** vouches from ${targetUser}`)
        .addFields(
          { name: 'New Total', value: `${newTotal}`, inline: true }
        )
        .setTimestamp()
        .setFooter({ text: `Modified by ${interaction.user.tag}` });

      await interaction.reply({ embeds: [embed] });
      
      await updateLiveLeaderboard();
    } catch (error) {
      console.error('Error removing vouches:', error);
      await interaction.reply({
        content: 'There was an error removing vouches. Please try again.',
        ephemeral: true
      });
    }
  }

  if (commandName === 'setvouches') {
    const targetUser = interaction.options.getUser('user');
    const amount = interaction.options.getInteger('amount');

    try {
      await setVouches(targetUser.id, amount);

      const embed = new EmbedBuilder()
        .setColor(0xFFA500)
        .setTitle('Vouches Updated')
        .setDescription(`Set ${targetUser}'s vouches to **${amount}**`)
        .setTimestamp()
        .setFooter({ text: `Modified by ${interaction.user.tag}` });

      await interaction.reply({ embeds: [embed] });
      
      await updateLiveLeaderboard();
    } catch (error) {
      console.error('Error setting vouches:', error);
      await interaction.reply({
        content: 'There was an error setting vouches. Please try again.',
        ephemeral: true
      });
    }
  }
});

if (!process.env.DISCORD_BOT_TOKEN || !process.env.DISCORD_CLIENT_ID) {
  console.error('Missing DISCORD_BOT_TOKEN or DISCORD_CLIENT_ID in environment variables!');
  console.log('Please set the following environment variables:');
  console.log('- DISCORD_BOT_TOKEN: Your Discord bot token');
  console.log('- DISCORD_CLIENT_ID: Your Discord application client ID');
  process.exit(1);
}

client.login(process.env.DISCORD_BOT_TOKEN);
