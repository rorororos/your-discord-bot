// ====================
// CONFIGURAÇÕES INICIAIS
// ====================
require('dotenv').config(); // Carrega variáveis de ambiente
const fs = require('fs');
const path = require('path');
const { Client, GatewayIntentBits, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const http = require('http'); // Para health checks no Render

// ====================
// SISTEMA DE PERSISTÊNCIA
// ====================
const DATA_DIR = path.join(__dirname, 'data');
const USERS_FILE = path.join(DATA_DIR, 'usuarios.json');
const COOLDOWNS_FILE = path.join(DATA_DIR, 'cooldowns.json');

// Garantir que a pasta data existe
if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    console.log('📁 Pasta data criada');
}

// Inicializar Mapas
let usuariosData = new Map();
let jogosMineracao = new Map();
let cooldownsMinerar = new Map();

// Função para carregar dados salvos
function loadData() {
    try {
        // Carregar dados dos usuários
        if (fs.existsSync(USERS_FILE)) {
            const rawData = fs.readFileSync(USERS_FILE, 'utf8');
            const data = JSON.parse(rawData);
            usuariosData = new Map(Object.entries(data));
            console.log(`✅ Dados carregados: ${usuariosData.size} usuários`);
        } else {
            console.log('📁 Nenhum dado de usuários encontrado. Iniciando novo.');
        }

        // Carregar cooldowns
        if (fs.existsSync(COOLDOWNS_FILE)) {
            const rawData = fs.readFileSync(COOLDOWNS_FILE, 'utf8');
            const data = JSON.parse(rawData);
            cooldownsMinerar = new Map(Object.entries(data));
            console.log(`✅ Cooldowns carregados: ${cooldownsMinerar.size}`);
        }
    } catch (error) {
        console.error('❌ Erro ao carregar dados:', error.message);
        // Se houver erro, começa com dados vazios
        usuariosData = new Map();
        cooldownsMinerar = new Map();
    }
}

// Função para salvar dados
function saveData() {
    try {
        // Converter Map para objeto
        const usuariosObj = Object.fromEntries(usuariosData);
        const cooldownsObj = Object.fromEntries(cooldownsMinerar);

        // Salvar em arquivos
        fs.writeFileSync(USERS_FILE, JSON.stringify(usuariosObj, null, 2));
        fs.writeFileSync(COOLDOWNS_FILE, JSON.stringify(cooldownsObj, null, 2));

        console.log(`💾 Dados salvos: ${usuariosData.size} usuários, ${cooldownsMinerar.size} cooldowns`);
    } catch (error) {
        console.error('❌ Erro ao salvar dados:', error.message);
    }
}

// Sistema de backup automático
function createBackup() {
    try {
        const backupDir = path.join(DATA_DIR, 'backups');
        if (!fs.existsSync(backupDir)) {
            fs.mkdirSync(backupDir, { recursive: true });
        }

        const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
        const backupFile = path.join(backupDir, `backup-${timestamp}.json`);

        const usuariosObj = Object.fromEntries(usuariosData);
        fs.writeFileSync(backupFile, JSON.stringify(usuariosObj, null, 2));

        console.log(`📁 Backup criado: ${path.basename(backupFile)}`);

        // Limitar a 5 backups
        const files = fs.readdirSync(backupDir)
            .filter(f => f.endsWith('.json'))
            .sort();
        
        if (files.length > 5) {
            const toDelete = files.slice(0, files.length - 5);
            toDelete.forEach(file => {
                fs.unlinkSync(path.join(backupDir, file));
                console.log(`🗑️ Backup antigo removido: ${file}`);
            });
        }
    } catch (error) {
        console.error('❌ Erro no backup:', error.message);
    }
}

// ====================
// HEALTH CHECK PARA RENDER
// ====================
function startHealthCheckServer() {
    const server = http.createServer((req, res) => {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
            status: 'online',
            bot: client.user?.tag || 'starting',
            users: usuariosData.size,
            uptime: process.uptime(),
            timestamp: new Date().toISOString()
        }));
    });

    const PORT = process.env.PORT || 3000;
    server.listen(PORT, () => {
        console.log(`🌐 Health check server rodando na porta ${PORT}`);
        console.log(`🔗 Acesse: http://localhost:${PORT} para verificar status`);
    });

    return server;
}

// ====================
// CARREGAR DADOS AO INICIAR
// ====================
loadData();

// Salvar dados a cada 5 minutos
const SAVE_INTERVAL = setInterval(saveData, 5 * 60 * 1000);

// Backup a cada 6 horas
const BACKUP_INTERVAL = setInterval(createBackup, 6 * 60 * 60 * 1000);

// Heartbeat a cada 10 minutos (para manter o bot ativo no Render)
const HEARTBEAT_INTERVAL = setInterval(() => {
    console.log('❤️  Heartbeat - Bot ativo');
    console.log(`📊 Estatísticas: ${usuariosData.size} usuários, ${cooldownsMinerar.size} cooldowns`);
}, 10 * 60 * 1000);

// ====================
// CONFIGURAÇÃO DO CLIENT DISCORD
// ====================
const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMembers,
        GatewayIntentBits.MessageContent,
        GatewayIntentBits.GuildMessages
    ]
});

client.on('ready', () => {
    console.log(`✅ ${client.user.tag} está online!`);
    console.log(`🆔 ID do Bot: ${client.user.id}`);
    console.log(`👥 Servidores: ${client.guilds.cache.size}`);
    console.log('💬 Comandos disponíveis: y!your, y!help, y!regras, y!convite, y!social, y!probmorte, y!probsorte, y!dados, y!fun, y!minerar, y!perfil, y!top');
    console.log('💬 Resposta automática: manu → A MELHOR DONA DE TODAS UHUL');
    
    // Iniciar servidor de health check
    startHealthCheckServer();
    
    // Status do bot
    client.user.setActivity('y!help | yourr.com', { type: 'PLAYING' });
});

// ====================
// COMANDOS DO BOT
// ====================
client.on('messageCreate', async (message) => {
    if (message.author.bot) return;
    
    const content = message.content.toLowerCase();
    const userId = message.author.id;
    const userTag = message.author.tag;
    
    // RESPOSTA AUTOMÁTICA APRIMORADA: quando alguém falar "manu"
    if (content.includes('manu')) {
        const regex = /\bmanu\b/i;
        if (regex.test(message.content)) {
            const responses = [
                '🎉 **A MELHOR DONA DE TODAS UHUL!** 🎉',
                '👑 **MANU - A RAINHA DO SERVER!** 👑',
                '💖 **MANU É SIMPLESMENTE INCRÍVEL!** 💖',
                '🌟 **MANU BRILHA MAIS QUE TODAS!** 🌟',
                '✨ **TODOS AMAM A MANU!** ✨',
                '🎊 **VIVA A MANU, A MELHOR!** 🎊'
            ];
            
            const randomResponse = responses[Math.floor(Math.random() * responses.length)];
            await message.reply(randomResponse);
            console.log(`✅ Respondeu "manu" para ${userTag}`);
            return;
        }
    }
    
    // Comando y!your
    if (content === 'y!your') {
        await message.reply('🎉 **Your - Melhor server do Discord!** 🎉');
        console.log(`✅ y!your usado por ${userTag}`);
    }
    
    // Comando y!help
    else if (content === 'y!help') {
        const ajudaEmbed = new EmbedBuilder()
            .setColor(0xFFFFFF)
            .setTitle('Painel Your')
            .addFields(
                { name: '🎮 y!your', value: 'Mostra nossa mensagem especial', inline: false },
                { name: '📜 y!regras', value: 'Link das regras do servidor', inline: false },
                { name: '👋 y!convite', value: 'Convite para o servidor', inline: false },
                { name: '📷 y!social', value: 'Nossas redes sociais', inline: false },
                { name: '🎪 y!fun', value: 'Mostra todos os comandos divertidos', inline: false },
                { name: '👤 y!perfil', value: 'Mostra seu perfil e estatísticas', inline: false },
                { name: '🏆 y!top', value: 'Top 10 jogadores do minerar', inline: false }
            )
            .setFooter({ text: 'by team your' });
        
        await message.reply({ embeds: [ajudaEmbed] });
        console.log(`✅ y!help usado por ${userTag}`);
    }
    
    // Comando y!regras
    else if (content === 'y!regras') {
        await message.reply('📜 **Regras do servidor Your:**\nhttps://discord.com/channels/1446900556483268712/1446912120720724209');
        console.log(`✅ y!regras usado por ${userTag}`);
    }
    
    // Comando y!convite
    else if (content === 'y!convite') {
        await message.reply('👋 **Convite do servidor:**\nhttps://discord.gg/yourr');
        console.log(`✅ y!convite usado por ${userTag}`);
    }
    
    // Comando y!social
    else if (content === 'y!social') {
        await message.reply('📷 **Instagram:** https://www.instagram.com/yourrdiscord/');
        console.log(`✅ y!social usado por ${userTag}`);
    }
    
    // COMANDO y!fun - Mostra todos os comandos divertidos
    else if (content === 'y!fun') {
        const funEmbed = new EmbedBuilder()
            .setColor(0xFFD700)
            .setTitle('🎪 COMANDOS DIVERTIDOS DO YOUR!')
            .setDescription('**Divirta-se com nossos jogos e comandos especiais!**\n\nEscolha um comando abaixo:')
            .addFields(
                { 
                    name: '🎲 **JOGOS DE SORTE**', 
                    value: '`y!dados` - Rola um dado com animação\n`y!minerar` - Jogo de mineração (4x4)\n`y!probmorte` - Chance de morrer hoje\n`y!probsorte` - Chance de ter sorte hoje', 
                    inline: false 
                },
                { 
                    name: '🎯 **COMANDOS INTERATIVOS**', 
                    value: '`y!your` - Mensagem especial do server\n`y!manu` - Resposta automática (digite "manu" no chat)', 
                    inline: false 
                },
                { 
                    name: '📊 **SISTEMA DE PONTOS**', 
                    value: '• Jogue `y!minerar` para ganhar pontos\n• Diamantes normais: **1-5 pontos**\n• Diamantes raros 💠: **10 pontos**\n• Bombas: **-2 a -4 pontos**\n• Verifique com `y!perfil` ou `y!top`', 
                    inline: false 
                }
            )
            .setImage('https://media1.tenor.com/m/88aXPSiL73MAAAAC/keep-gambling-gambling.gif')
            .setFooter({ 
                text: `by team your • Total de comandos divertidos: 8`, 
                iconURL: message.author.displayAvatarURL() 
            })
            .setTimestamp();
        
        const funButtons = new ActionRowBuilder()
            .addComponents(
                new ButtonBuilder()
                    .setCustomId('jogar_dados')
                    .setLabel('🎲 Jogar Dados')
                    .setStyle(ButtonStyle.Success),
                
                new ButtonBuilder()
                    .setCustomId('jogar_minerar')
                    .setLabel('⛏️ Jogar Mineração')
                    .setStyle(ButtonStyle.Primary),
                
                new ButtonBuilder()
                    .setCustomId('ver_perfil')
                    .setLabel('👤 Ver Perfil')
                    .setStyle(ButtonStyle.Secondary)
            );
        
        await message.reply({ 
            embeds: [funEmbed], 
            components: [funButtons] 
        });
        console.log(`✅ y!fun usado por ${userTag}`);
    }
    
    // COMANDO y!perfil - Perfil minimalista
    else if (content === 'y!perfil') {
        try {
            // Obtém ou cria dados do usuário
            let userData = usuariosData.get(userId);
            if (!userData) {
                userData = {
                    username: message.author.username,
                    pontosMinerar: 0,
                    jogosMinerar: 0,
                    diamantesEncontrados: 0,
                    diamantesRarosEncontrados: 0,
                    bombasEncontradas: 0,
                    melhorPontuacao: 0,
                    nivel: 1,
                    lastSeen: new Date().toISOString()
                };
                usuariosData.set(userId, userData);
                saveData(); // Salva novo usuário
            }
            
            // Atualiza último visto
            userData.lastSeen = new Date().toISOString();
            
            // Calcula nível baseado nos pontos
            const nivel = Math.floor(userData.pontosMinerar / 100) + 1;
            userData.nivel = nivel;
            
            // Cria barra de progresso simples
            const progressoPorcentagem = ((userData.pontosMinerar % 100) / 100) * 100;
            const progressBarLength = 10;
            const filledBars = Math.round((progressoPorcentagem / 100) * progressBarLength);
            const emptyBars = progressBarLength - filledBars;
            const progressBar = '█'.repeat(filledBars) + '░'.repeat(emptyBars);
            
            // Cor baseada nos pontos
            let corPerfil;
            if (userData.pontosMinerar < 100) {
                corPerfil = 0x808080; // Cinza
            } else if (userData.pontosMinerar < 500) {
                corPerfil = 0x00FF00; // Verde
            } else if (userData.pontosMinerar < 1000) {
                corPerfil = 0x0000FF; // Azul
            } else if (userData.pontosMinerar < 2000) {
                corPerfil = 0x800080; // Roxo
            } else {
                corPerfil = 0xFFD700; // Dourado
            }
            
            // Perfil minimalista
            const perfilEmbed = new EmbedBuilder()
                .setColor(corPerfil)
                .setTitle(`👤 ${message.author.username}`)
                .setThumbnail(message.author.displayAvatarURL({ dynamic: true, size: 256 }))
                .addFields(
                    { 
                        name: '📊 **ESTATÍSTICAS**', 
                        value: `**Nível:** ${nivel}\n**Progresso:** ${progressBar} ${progressoPorcentagem.toFixed(1)}%`, 
                        inline: true 
                    },
                    { 
                        name: '⛏️ **MINERAÇÃO**', 
                        value: `**Pontos:** ${userData.pontosMinerar}\n**Jogos:** ${userData.jogosMinerar}\n**Melhor:** ${userData.melhorPontuacao}`, 
                        inline: true 
                    },
                    { 
                        name: '💎 **RECURSOS**', 
                        value: `**Diamantes:** ${userData.diamantesEncontrados}\n**💠 Raros:** ${userData.diamantesRarosEncontrados}\n**Bombas:** ${userData.bombasEncontradas}`, 
                        inline: true 
                    }
                )
                .setFooter({ 
                    text: `by team your`, 
                    iconURL: message.author.displayAvatarURL() 
                })
                .setTimestamp();
            
            await message.reply({ embeds: [perfilEmbed] });
            console.log(`✅ y!perfil usado por ${userTag} - Pontos: ${userData.pontosMinerar}`);
            
        } catch (error) {
            console.log('❌ Erro no comando perfil:', error.message);
            await message.reply('❌ **Erro ao carregar perfil! Tente novamente.**');
        }
    }
    
    // COMANDO y!top - Top 10 jogadores
    else if (content === 'y!top') {
        try {
            // Converte Map para array e ordena por pontos
            const usuariosArray = Array.from(usuariosData.entries())
                .map(([id, data]) => ({ id, ...data }))
                .filter(user => user.pontosMinerar > 0)
                .sort((a, b) => b.pontosMinerar - a.pontosMinerar)
                .slice(0, 10); // Top 10
            
            if (usuariosArray.length === 0) {
                await message.reply('🏆 **Nenhum jogador registrado ainda!** Jogue `y!minerar` para aparecer no ranking.');
                return;
            }
            
            // Pega o top 1 para a foto
            const top1 = usuariosArray[0];
            let top1User;
            try {
                top1User = await client.users.fetch(top1.id);
            } catch {
                top1User = null;
            }
            
            // Calcula valor total da coleção (soma de todos os pontos)
            const valorTotalColecao = usuariosArray.reduce((total, user) => total + user.pontosMinerar, 0);
            
            // Cria a lista de jogadores
            let listaTop = '';
            const emojisPosicao = ['🥇', '🥈', '🥉', '4️⃣', '5️⃣', '6️⃣', '7️⃣', '8️⃣', '9️⃣', '🔟'];
            
            usuariosArray.forEach((user, index) => {
                const emoji = emojisPosicao[index] || `${index + 1}.`;
                listaTop += `${emoji} **${user.username}** - ${user.pontosMinerar} pontos\n`;
            });
            
            // Embed do top
            const topEmbed = new EmbedBuilder()
                .setColor(0xFFD700) // Dourado
                .setTitle('🏆 Your ⛧ TOP 10')
                .setDescription(`**Valor em pontos da coleção no topo: ${valorTotalColecao}**\n\n${listaTop}`)
                .setThumbnail('https://cdn.discordapp.com/emojis/1106243574389035018.gif')
                .setFooter({ 
                    text: `by team your • Atualizado`, 
                    iconURL: message.author.displayAvatarURL() 
                })
                .setTimestamp();
            
            // Adiciona foto do top 1 no canto superior direito se disponível
            if (top1User) {
                topEmbed.setAuthor({
                    name: `🥇 ${top1.username}`,
                    iconURL: top1User.displayAvatarURL({ dynamic: true })
                });
            }
            
            await message.reply({ embeds: [topEmbed] });
            console.log(`✅ y!top usado por ${userTag} - ${usuariosArray.length} jogadores no ranking`);
            
        } catch (error) {
            console.log('❌ Erro no comando top:', error.message);
            await message.reply('❌ **Erro ao carregar ranking! Tente novamente.**');
        }
    }
    
    // COMANDO y!probmorte - Chance de morrer hoje
    else if (content === 'y!probmorte') {
        const chance = Math.floor(Math.random() * 100);
        
        let color, emoji, status;
        
        if (chance < 10) {
            color = 0x00FF00;
            emoji = '✅';
            status = 'Você está seguro!';
        } else if (chance < 30) {
            color = 0xFFFF00;
            emoji = '⚠️';
            status = 'Cuidado!';
        } else if (chance < 60) {
            color = 0xFFA500;
            emoji = '🔥';
            status = 'Perigo moderado!';
        } else {
            color = 0xFF0000;
            emoji = '💀';
            status = 'EXTREMO PERIGO!';
        }
        
        const progressBarLength = 20;
        const filledBars = Math.round((chance / 100) * progressBarLength);
        const emptyBars = progressBarLength - filledBars;
        const progressBar = '█'.repeat(filledBars) + '░'.repeat(emptyBars);
        
        const morteEmbed = new EmbedBuilder()
            .setColor(color)
            .setTitle(`${emoji} PROBABILIDADE DE MORTE HOJE`)
            .setDescription(`**${message.author.username}**, sua chance de morrer hoje é:`)
            .addFields(
                { name: '📊 Porcentagem:', value: `**${chance}%**`, inline: true },
                { name: '📈 Status:', value: `**${status}**`, inline: true },
                { name: '📏 Probabilidade:', value: `${progressBar} ${chance}%`, inline: false }
            )
            .setFooter({ 
                text: `by team your • Não leve a sério!`, 
                iconURL: message.author.displayAvatarURL() 
            })
            .setTimestamp();
        
        await message.reply({ embeds: [morteEmbed] });
        console.log(`✅ y!probmorte usado por ${userTag} - Chance: ${chance}%`);
    }
    
    // COMANDO y!probsorte - Chance de ter sorte hoje
    else if (content === 'y!probsorte') {
        const chance = Math.floor(Math.random() * 100);
        
        let color, emoji, status;
        
        if (chance < 20) {
            color = 0xFF0000;
            emoji = '😞';
            status = 'Dia difícil...';
        } else if (chance < 50) {
            color = 0xFFFF00;
            emoji = '😐';
            status = 'Dia normal';
        } else if (chance < 80) {
            color = 0x00FF00;
            emoji = '😊';
            status = 'Boa sorte!';
        } else {
            color = 0x9400D3;
            emoji = '🍀';
            status = 'SORTE INCÁVEL!';
        }
        
        const progressBarLength = 20;
        const filledBars = Math.round((chance / 100) * progressBarLength);
        const emptyBars = progressBarLength - filledBars;
        const progressBar = '█'.repeat(filledBars) + '░'.repeat(emptyBars);
        
        const mensagensSorte = [
            "Hoje é seu dia de brilhar!",
            "A sorte está ao seu lado!",
            "Algo bom vai acontecer!",
            "Prepare-se para oportunidades!",
            "O universo conspira a seu favor!",
            "Sorte é para quem está preparado!"
        ];
        
        const mensagemAleatoria = mensagensSorte[Math.floor(Math.random() * mensagensSorte.length)];
        
        const sorteEmbed = new EmbedBuilder()
            .setColor(color)
            .setTitle(`${emoji} PROBABILIDADE DE SORTE HOJE`)
            .setDescription(`**${message.author.username}**, sua chance de ter sorte hoje é:`)
            .addFields(
                { name: '📊 Porcentagem:', value: `**${chance}%**`, inline: true },
                { name: '📈 Status:', value: `**${status}**`, inline: true },
                { name: '💫 Previsão:', value: `${mensagemAleatoria}`, inline: false },
                { name: '📏 Probabilidade:', value: `${progressBar} ${chance}%`, inline: false }
            )
            .setFooter({ 
                text: `by team your • Que a sorte esteja com você!`, 
                iconURL: message.author.displayAvatarURL() 
            })
            .setTimestamp();
        
        await message.reply({ embeds: [sorteEmbed] });
        console.log(`✅ y!probsorte usado por ${userTag} - Chance: ${chance}%`);
    }
    
    // COMANDO y!dados - Rola um dado com animação
    else if (content === 'y!dados') {
        try {
            const loadingMessages = [
                '🎲 **Rolando o dado...**',
                '🎲 **Girando o dado...**',
                '🎲 **O dado está rodando...**',
                '🎲 **Quem será o vencedor?**',
                '🎲 **A rolagem está em andamento...**'
            ];
            
            const loadingMsg = await message.reply(loadingMessages[Math.floor(Math.random() * loadingMessages.length)]);
            
            const facesDado = ['⚀', '⚁', '⚂', '⚃', '⚄', '⚅'];
            const numerosDado = ['1', '2', '3', '4', '5', '6'];
            
            for (let i = 0; i < 5; i++) {
                const tempIndex = Math.floor(Math.random() * 6);
                await new Promise(resolve => setTimeout(resolve, 200));
                
                const tempEmbed = new EmbedBuilder()
                    .setColor(0xFFFFFF)
                    .setTitle('🎲 ROLANDO DADO...')
                    .setDescription(`**${facesDado[tempIndex]}**  →  **${numerosDado[tempIndex]}**`)
                    .setFooter({ text: 'by team your • Rolando...' });
                
                await loadingMsg.edit({ embeds: [tempEmbed] });
            }
            
            const resultadoIndex = Math.floor(Math.random() * 6);
            const resultadoNumero = numerosDado[resultadoIndex];
            const resultadoFace = facesDado[resultadoIndex];
            
            let corResultado, mensagemResultado;
            
            switch(resultadoNumero) {
                case '1':
                    corResultado = 0xFF0000;
                    mensagemResultado = 'Pouca sorte! Tente novamente!';
                    break;
                case '2':
                case '3':
                    corResultado = 0xFFFF00;
                    mensagemResultado = 'Resultado médio!';
                    break;
                case '4':
                case '5':
                    corResultado = 0x00FF00;
                    mensagemResultado = 'Bom resultado!';
                    break;
                case '6':
                    corResultado = 0x9400D3;
                    mensagemResultado = 'RESULTADO PERFEITO! 🎉';
                    break;
                default:
                    corResultado = 0xFFFFFF;
                    mensagemResultado = 'Dado rolado!';
            }
            
            const dadoEmbed = new EmbedBuilder()
                .setColor(corResultado)
                .setTitle('🎲 RESULTADO DO DADO')
                .setDescription(`**${message.author.username} rolou o dado!**`)
                .addFields(
                    { name: '🎯 Face:', value: `**${resultadoFace}**`, inline: true },
                    { name: '🔢 Número:', value: `**${resultadoNumero}**`, inline: true },
                    { name: '💬 Resultado:', value: `**${mensagemResultado}**`, inline: false }
                )
                .setImage('https://media1.tenor.com/m/88aXPSiL73MAAAAC/keep-gambling-gambling.gif')
                .setFooter({ 
                    text: `by team your • Dado rolado por ${message.author.username}`, 
                    iconURL: message.author.displayAvatarURL() 
                })
                .setTimestamp();
            
            const dadoButtons = new ActionRowBuilder()
                .addComponents(
                    new ButtonBuilder()
                        .setCustomId('rolar_novamente')
                        .setLabel('🎲 Rolar Novamente')
                        .setStyle(ButtonStyle.Primary)
                );
            
            await loadingMsg.edit({ 
                content: `**🎲 ${message.author}, você rolou o dado!**`,
                embeds: [dadoEmbed], 
                components: [dadoButtons] 
            });
            
            console.log(`✅ y!dados usado por ${userTag} - Resultado: ${resultadoNumero}`);
            
            const filter = (interaction) => interaction.customId === 'rolar_novamente' && interaction.user.id === message.author.id;
            const collector = loadingMsg.createMessageComponentCollector({ filter, time: 30000 });
            
            collector.on('collect', async (interaction) => {
                await interaction.deferUpdate();
                
                const novoResultadoIndex = Math.floor(Math.random() * 6);
                const novoResultadoNumero = numerosDado[novoResultadoIndex];
                const novoResultadoFace = facesDado[novoResultadoIndex];
                
                const novoDadoEmbed = new EmbedBuilder()
                    .setColor(0xFFFFFF)
                    .setTitle('🎲 NOVA ROLAGEM!')
                    .setDescription(`**${interaction.user.username} rolou novamente!**`)
                    .addFields(
                        { name: '🎯 Face:', value: `**${novoResultadoFace}**`, inline: true },
                        { name: '🔢 Número:', value: `**${novoResultadoNumero}**`, inline: true },
                        { name: '💬 Resultado:', value: `**Nova tentativa!**`, inline: false }
                    )
                    .setFooter({ 
                        text: `by team your • Rolado ${novoResultadoNumero}x`, 
                        iconURL: interaction.user.displayAvatarURL() 
                    });
                
                await interaction.editReply({ 
                    embeds: [novoDadoEmbed], 
                    components: [dadoButtons] 
                });
                
                console.log(`🔄 ${interaction.user.tag} rolou novamente - Resultado: ${novoResultadoNumero}`);
            });
            
            collector.on('end', () => {
                loadingMsg.edit({ components: [] }).catch(() => {});
            });
            
        } catch (error) {
            console.log('❌ Erro no comando dados:', error.message);
            await message.reply('❌ **Erro ao rolar o dado! Tente novamente.**');
        }
    }
    
    // COMANDO y!minerar - Jogo de mineração 4x4 com sistema de pontos atualizado
    else if (content === 'y!minerar') {
        try {
            // Verifica cooldown (30 minutos = 1800000 ms)
            const now = Date.now();
            const cooldownTime = 30 * 60 * 1000;
            
            if (cooldownsMinerar.has(userId)) {
                const expirationTime = cooldownsMinerar.get(userId) + cooldownTime;
                
                if (now < expirationTime) {
                    const timeLeft = Math.ceil((expirationTime - now) / 1000 / 60);
                    await message.reply(`⏰ **Cooldown ativo!** Aguarde **${timeLeft} minutos** para usar o comando novamente.`);
                    console.log(`⏰ Cooldown ativo para ${userTag} - ${timeLeft} minutos restantes`);
                    return;
                }
            }
            
            // Aplica cooldown
            cooldownsMinerar.set(userId, now);
            saveData(); // Salva cooldown
            
            console.log(`✅ y!minerar iniciado por ${userTag}`);
            
            // Cria o tabuleiro 4x4 inicial com ❓
            const criarTabuleiro4x4 = () => {
                const tabuleiro = [];
                for (let i = 0; i < 16; i++) {
                    tabuleiro.push({ 
                        id: `mina_${i}`, 
                        valor: '❓', 
                        revelado: false,
                        pontos: 0
                    });
                }
                return tabuleiro;
            };
            
            // Coloca 4 diamantes (3 normais + 1 raro) e 12 bombas
            const distribuirRecursos4x4 = (tabuleiro) => {
                const indices = Array.from({length: 16}, (_, i) => i);
                
                // Embaralha os índices
                for (let i = indices.length - 1; i > 0; i--) {
                    const j = Math.floor(Math.random() * (i + 1));
                    [indices[i], indices[j]] = [indices[j], indices[i]];
                }
                
                // Coloca 3 diamantes normais (💎)
                for (let i = 0; i < 3; i++) {
                    const pontosDiamante = Math.floor(Math.random() * 5) + 1; // 1-5 pontos
                    tabuleiro[indices[i]].valor = '💎';
                    tabuleiro[indices[i]].pontos = pontosDiamante;
                }
                
                // Coloca 1 diamante raro (💠) - 10 pontos fixos
                tabuleiro[indices[3]].valor = '💠';
                tabuleiro[indices[3]].pontos = 10;
                
                // Coloca 12 bombas
                for (let i = 4; i < 16; i++) {
                    const pontosBomba = -(Math.floor(Math.random() * 3) + 2); // -2 a -4 pontos
                    tabuleiro[indices[i]].valor = '💥';
                    tabuleiro[indices[i]].pontos = pontosBomba;
                }
                
                return tabuleiro;
            };
            
            // Inicializa o jogo
            let tabuleiro = criarTabuleiro4x4();
            tabuleiro = distribuirRecursos4x4(tabuleiro);
            
            // Salva o estado do jogo
            const jogoId = `${userId}_${Date.now()}`;
            const estadoJogo = {
                userId: userId,
                username: message.author.username,
                tabuleiro: tabuleiro,
                cliquesRestantes: 3,
                revelados: 0,
                diamantesNormais: 0,
                diamantesRaros: 0,
                bombas: 0,
                pontosJogo: 0,
                messageId: null
            };
            
            jogosMineracao.set(jogoId, estadoJogo);
            
            // Cria os botões do tabuleiro 4x4
            const criarBotoesTabuleiro4x4 = () => {
                const rows = [];
                
                for (let row = 0; row < 4; row++) {
                    const actionRow = new ActionRowBuilder();
                    for (let col = 0; col < 4; col++) {
                        const index = row * 4 + col;
                        const celula = tabuleiro[index];
                        
                        let estilo;
                        if (celula.revelado) {
                            if (celula.valor === '💎') estilo = ButtonStyle.Success;
                            else if (celula.valor === '💠') estilo = ButtonStyle.Success;
                            else if (celula.valor === '💥') estilo = ButtonStyle.Danger;
                            else estilo = ButtonStyle.Secondary;
                        } else {
                            estilo = ButtonStyle.Primary;
                        }
                        
                        actionRow.addComponents(
                            new ButtonBuilder()
                                .setCustomId(`${jogoId}_${index}`)
                                .setLabel(celula.revelado ? celula.valor : '❓')
                                .setStyle(estilo)
                                .setDisabled(celula.revelado || estadoJogo.cliquesRestantes === 0)
                        );
                    }
                    rows.push(actionRow);
                }
                
                return rows;
            };
            
            // Cria embed do jogo atualizado
            const minerarEmbed = new EmbedBuilder()
                .setColor(0x8B4513)
                .setTitle('⛏️ JOGO DE MINERAÇÃO 4x4')
                .setDescription(`**${message.author.username}**, encontre os diamantes para ganhar pontos!\n**Cooldown:** 30 minutos entre jogos`)
                .addFields(
                    { name: '🎯 **REGRAS**', value: '• **3 cliques** por jogo\n• **4 diamantes** no tabuleiro (3💎 + 1💠)\n• **12 bombas** 💥 no tabuleiro\n• Diamantes 💎: **1-5 pontos**\n• Diamante raro 💠: **10 pontos**\n• Bombas: **-2 a -4 pontos**', inline: false },
                    { name: '📊 **STATUS**', value: `**Cliques:** ${estadoJogo.cliquesRestantes}\n**💎:** ${estadoJogo.diamantesNormais}\n**💠:** ${estadoJogo.diamantesRaros}\n**💥:** ${estadoJogo.bombas}\n**Pontos:** ${estadoJogo.pontosJogo}`, inline: true },
                    { name: '📈 **CHANCES**', value: `**Tabuleiro:** 4x4 (16 células)\n**💎:** 18.75%\n**💠:** 6.25%\n**💥:** 75%\n**Risco:** Alto`, inline: true }
                )
                .setImage('https://media1.tenor.com/m/8J9lG7mytRkAAAAC/mining-pickaxe.gif')
                .setFooter({ 
                    text: `by team your • Use y!perfil ou y!top para ver rankings`, 
                    iconURL: message.author.displayAvatarURL() 
                })
                .setTimestamp();
            
            // Envia a mensagem inicial
            const botoesTabuleiro = criarBotoesTabuleiro4x4();
            const msgJogo = await message.reply({ 
                embeds: [minerarEmbed], 
                components: botoesTabuleiro 
            });
            
            // Atualiza o estado com o ID da mensagem
            estadoJogo.messageId = msgJogo.id;
            jogosMineracao.set(jogoId, estadoJogo);
            
            // Coletor para os botões do tabuleiro
            const filter = (interaction) => interaction.customId.startsWith(jogoId) && interaction.user.id === userId;
            const collector = msgJogo.createMessageComponentCollector({ filter, time: 120000 });
            
            collector.on('collect', async (interaction) => {
                await interaction.deferUpdate();
                
                const jogo = jogosMineracao.get(jogoId);
                if (!jogo || jogo.cliquesRestantes === 0) {
                    return;
                }
                
                // Obtém o índice clicado
                const index = parseInt(interaction.customId.split('_').pop());
                
                // Verifica se já foi revelado
                if (jogo.tabuleiro[index].revelado) {
                    return;
                }
                
                // Revela a célula
                jogo.tabuleiro[index].revelado = true;
                jogo.cliquesRestantes--;
                jogo.revelados++;
                
                // Adiciona/remove pontos
                const pontosCelula = jogo.tabuleiro[index].pontos;
                jogo.pontosJogo += pontosCelula;
                
                // Conta recursos
                if (jogo.tabuleiro[index].valor === '💎') {
                    jogo.diamantesNormais++;
                } else if (jogo.tabuleiro[index].valor === '💠') {
                    jogo.diamantesRaros++;
                } else if (jogo.tabuleiro[index].valor === '💥') {
                    jogo.bombas++;
                }
                
                // Atualiza o tabuleiro
                const novosBotoes = criarBotoesTabuleiro4x4();
                
                // Atualiza o embed
                let resultado = '';
                let corResultado = 0x8B4513;
                
                if (jogo.cliquesRestantes === 0) {
                    // Fim do jogo - Salva os pontos do usuário
                    let userData = usuariosData.get(userId);
                    if (!userData) {
                        userData = {
                            username: message.author.username,
                            pontosMinerar: 0,
                            jogosMinerar: 0,
                            diamantesEncontrados: 0,
                            diamantesRarosEncontrados: 0,
                            bombasEncontradas: 0,
                            melhorPontuacao: 0,
                            nivel: 1,
                            lastSeen: new Date().toISOString()
                        };
                    }
                    
                    // Atualiza estatísticas
                    userData.pontosMinerar += jogo.pontosJogo;
                    userData.jogosMinerar++;
                    userData.diamantesEncontrados += jogo.diamantesNormais;
                    userData.diamantesRarosEncontrados += jogo.diamantesRaros;
                    userData.bombasEncontradas += jogo.bombas;
                    userData.lastSeen = new Date().toISOString();
                    
                    if (jogo.pontosJogo > userData.melhorPontuacao) {
                        userData.melhorPontuacao = jogo.pontosJogo;
                    }
                    
                    usuariosData.set(userId, userData);
                    saveData(); // Salva dados do usuário
                    
                    // Determina resultado final
                    const totalDiamantes = jogo.diamantesNormais + jogo.diamantesRaros;
                    
                    if (jogo.pontosJogo > 0) {
                        if (jogo.diamantesRaros > 0) {
                            resultado = `✨ **JACKPOT!** Você encontrou um diamante raro 💠 e ganhou **${jogo.pontosJogo} pontos**!`;
                            corResultado = 0x9400D3; // Roxo
                        } else if (totalDiamantes === 4) {
                            resultado = `🎉 **VITÓRIA PERFEITA!** Você encontrou todos os 4 diamantes e ganhou **${jogo.pontosJogo} pontos**!`;
                            corResultado = 0xFFD700; // Dourado
                        } else if (totalDiamantes >= 2) {
                            resultado = `✅ **BOA JOGADA!** Você encontrou ${totalDiamantes} diamantes e ganhou **${jogo.pontosJogo} pontos**!`;
                            corResultado = 0x00FF00; // Verde
                        } else if (totalDiamantes === 1) {
                            resultado = `⚠️ **RESULTADO OK!** Você encontrou 1 diamante e ganhou **${jogo.pontosJogo} pontos**!`;
                            corResultado = 0xFFFF00; // Amarelo
                        } else {
                            resultado = `😞 **SEM SORTE!** Nenhum diamante encontrado. Pontos: **${jogo.pontosJogo}**`;
                            corResultado = 0xFF0000; // Vermelho
                        }
                    } else {
                        resultado = `💀 **DERROTA!** Você perdeu **${Math.abs(jogo.pontosJogo)} pontos**!`;
                        corResultado = 0x8B0000; // Vermelho escuro
                    }
                    
                    resultado += `\n\n**💎:** ${jogo.diamantesNormais} | **💠:** ${jogo.diamantesRaros} | **💥:** ${jogo.bombas}`;
                    resultado += `\n**Pontuação Total:** ${userData.pontosMinerar} pontos`;
                    
                    // Remove jogo da memória após 30 segundos
                    setTimeout(() => {
                        jogosMineracao.delete(jogoId);
                        console.log(`🗑️ Jogo de mineração ${jogoId} removido da memória`);
                    }, 30000);
                }
                
                const minerarEmbedAtualizado = new EmbedBuilder()
                    .setColor(corResultado)
                    .setTitle('⛏️ JOGO DE MINERAÇÃO 4x4')
                    .setDescription(`**${message.author.username}**, encontre os diamantes para ganhar pontos!${jogo.cliquesRestantes === 0 ? '\n\n**🎮 FIM DO JOGO!**' : ''}`)
                    .addFields(
                        { name: '📊 **STATUS**', value: `**Cliques:** ${jogo.cliquesRestantes}\n**💎:** ${jogo.diamantesNormais}\n**💠:** ${jogo.diamantesRaros}\n**💥:** ${jogo.bombas}\n**Pontos:** ${jogo.pontosJogo}`, inline: true },
                        { name: '💰 **RESULTADO**', value: resultado || 'Continue minerando!', inline: false }
                    )
                    .setFooter({ 
                        text: `by team your • ${jogo.cliquesRestantes > 0 ? 'Continue minerando!' : 'Jogo finalizado!'}`, 
                        iconURL: message.author.displayAvatarURL() 
                    });
                
                await interaction.editReply({ 
                    embeds: [minerarEmbedAtualizado], 
                    components: novosBotoes 
                });
                
                // Atualiza o estado
                jogosMineracao.set(jogoId, jogo);
                
                console.log(`🔄 ${userTag} minerou - 💎:${jogo.diamantesNormais} 💠:${jogo.diamantesRaros} 💥:${jogo.bombas} Pontos:${jogo.pontosJogo}`);
            });
            
            collector.on('end', () => {
                // Remove jogo da memória quando o coletor terminar
                setTimeout(() => {
                    if (jogosMineracao.has(jogoId)) {
                        jogosMineracao.delete(jogoId);
                        console.log(`🗑️ Jogo de mineração ${jogoId} removido (coletor encerrado)`);
                    }
                }, 10000);
            });
            
        } catch (error) {
            console.log('❌ Erro no comando minerar:', error.message);
            await message.reply('❌ **Erro ao iniciar o jogo de mineração! Tente novamente.**');
        }
    }
});

// ====================
// BOAS-VINDAS
// ====================
client.on('guildMemberAdd', async (member) => {
    console.log(`👤 ${member.user.tag} entrou no servidor`);
    
    try {
        const embed = new EmbedBuilder()
            .setColor(0xFFFFFF)
            .setTitle(`Bem-vindo(a), ${member.user.username}!`)
            .setDescription(`**Seja muito bem-vindo(a) ao servidor ${member.guild.name}!**\n\nEstamos muito felizes por você estar aqui! 🥳\n\n**Clique nos botões abaixo para acessar:**`)
            .setThumbnail(member.user.displayAvatarURL({ dynamic: true, size: 256 }))
            .setImage('https://media2.giphy.com/media/v1.Y2lkPTc5MGI3NjExbmExdGdvbXdubThjbXY1ODB1MXUxOHcwbnN2ZHJxMGp4MWhwNTl0ZCZlcD12MV9pbnRlcm5hbF9naWZfYnlfaWQmY3Q9Zw/54FJ4vYPrD9VD9N7WB/giphy.gif')
            .addFields(
                { name: '🎮 Seja Your', value: 'Acesse nosso canal principal', inline: true },
                { name: '👑 VIP', value: 'Confira os benefícios', inline: true },
                { name: '📷 Instagram', value: 'Siga-nos nas redes', inline: true }
            )
            .setTimestamp()
            .setFooter({ text: 'by team your • Divirta-se!', iconURL: member.guild.iconURL() });

        const row1 = new ActionRowBuilder()
            .addComponents(
                new ButtonBuilder()
                    .setLabel('Seja Your')
                    .setURL('https://discord.com/channels/1446900556483268712/1447665913749962814')
                    .setStyle(ButtonStyle.Link),
                
                new ButtonBuilder()
                    .setLabel('VIP')
                    .setURL('https://discord.com/channels/1446900556483268712/1458067404738527272')
                    .setStyle(ButtonStyle.Link),

                new ButtonBuilder()
                    .setLabel('Instagram')
                    .setURL('https://www.instagram.com/yourrdiscord/')
                    .setStyle(ButtonStyle.Link)
            );

        await member.send({ embeds: [embed], components: [row1] });
        console.log(`✅ DM enviada para ${member.user.tag}`);
        
    } catch (error) {
        console.log(`❌ Erro ao enviar DM para ${member.user.tag}:`, error.message);
    }
});

// ====================
// MANIPULAÇÃO DE SHUTDOWN
// ====================
process.on('SIGINT', () => {
    shutdown('SIGINT');
});

process.on('SIGTERM', () => {
    shutdown('SIGTERM');
});

function shutdown(signal) {
    console.log(`\n🔴 Recebido sinal: ${signal}`);
    console.log('🔄 Salvando dados e desligando...');
    
    // Parar intervalos
    clearInterval(SAVE_INTERVAL);
    clearInterval(BACKUP_INTERVAL);
    clearInterval(HEARTBEAT_INTERVAL);
    
    // Salvar dados
    saveData();
    createBackup();
    
    // Desconectar do Discord
    if (client && client.user) {
        client.destroy();
        console.log('👋 Bot desconectado do Discord');
    }
    
    console.log('✅ Desligamento completo');
    process.exit(0);
}

// ====================
// INICIAR BOT
// ====================
const token = process.env.DISCORD_TOKEN;

if (!token) {
    console.error('❌ ERRO: Token do Discord não encontrado!');
    console.error('ℹ️  Configure a variável de ambiente DISCORD_TOKEN no Render.com');
    console.error('📝 No Render: Settings → Environment → Add Environment Variable');
    console.error('🔑 Nome: DISCORD_TOKEN | Valor: seu_novo_token_aqui');
    process.exit(1);
}

client.login(token).then(() => {
    console.log('🤖 Bot iniciado com sucesso!');
    console.log('📁 Sistema de persistência ativo');
    console.log('💾 Dados salvos em: ./data/');
}).catch(error => {
    console.error('❌ Erro ao conectar ao Discord:', error.message);
    console.error('🔧 Verifique:');
    console.error('   1. Token está correto?');
    console.error('   2. Bot tem as intents corretas?');
    console.error('   3. Bot foi adicionado ao servidor?');
    process.exit(1);
});