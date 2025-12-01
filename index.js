require('dotenv').config();
const { Client, GatewayIntentBits, REST, Routes, SlashCommandBuilder, EmbedBuilder } = require('discord.js');

const client = new Client({
  intents: [GatewayIntentBits.Guilds]
});

const vouches = new Map();

const commands = [
  new SlashCommandBuilder()
    .setName('vouch')
    .setDescription('Vouch for a user')
    .addUserOption(option =>
      option.setName('user')
        .setDescription('The user to vouch for')
        .setRequired(true)
    ),
  new SlashCommandBuilder()
    .setName('vouches')
    .setDescription('Check how many vouches a user has')
    .addUserOption(option =>
      option.setName('user')
        .setDescription('The user to check vouches for')
        .setRequired(true)
    )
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

client.once('ready', () => {
  console.log(`Logged in as ${client.user.tag}!`);
  registerCommands();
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

    const currentVouches = vouches.get(targetUser.id) || 0;
    vouches.set(targetUser.id, currentVouches + 1);

    const embed = new EmbedBuilder()
      .setColor(0x00FF00)
      .setTitle('Vouch Received!')
      .setDescription(`Thank you for vouching us!\n\n${interaction.user} has vouched for ${targetUser}`)
      .setTimestamp()
      .setFooter({ text: 'Vouch System' });

    await interaction.reply({ embeds: [embed] });
  }

  if (commandName === 'vouches') {
    const targetUser = interaction.options.getUser('user');
    const userVouches = vouches.get(targetUser.id) || 0;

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
