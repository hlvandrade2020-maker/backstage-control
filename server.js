const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
    maxHttpBufferSize: 1e7 // Limite de 10MB para pacotes (garante fotos/logos sem travamento)
});

// Servir arquivos estáticos da pasta pública
app.use(express.static(path.join(__dirname, 'public')));

// Rotas amigáveis para as páginas
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'foh.html'));
});

app.get('/remote', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'remote.html'));
});

// Estado global mantido na memória do servidor
let fullState = {
    viewMode: 'show',
    lang: 'pt',
    headerTitle: '',
    eventName: '',
    artistName: '',
    roteiro: '',
    notas: '',
    seconds: 0,
    running: false,
    tally: 'off',
    avisoActive: false,
    avisoText: '',
    avisoStart: null
};

let chatHistory = [];
let logHistory = [];

io.on('connection', (socket) => {
    // Envia o estado atual assim que um cliente (FOH ou Remote) conecta
    socket.emit('update_state', fullState);
    socket.emit('chat_history', chatHistory);
    socket.emit('log_history', logHistory);

    // Sincronização de dados do estado global
    socket.on('sync_data', (data) => {
        fullState = { ...fullState, ...data };
        io.emit('update_state', fullState);
    });

    // Mensagens do Intercom (Chat)
    socket.on('send_chat', (data) => {
        const messageData = {
            sender: data.sender || 'Anônimo',
            text: data.text,
            time: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
        };
        chatHistory.push(messageData);
        if (chatHistory.length > 50) chatHistory.shift(); // Mantém últimas 50 msgs
        io.emit('new_chat_message', messageData);
    });

    // Histórico de Logs do Evento
    socket.on('add_log', (data) => {
        const logEntry = {
            action: data.action,
            time: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
        };
        logHistory.unshift(logEntry);
        if (logHistory.length > 100) logHistory.pop(); // Mantém últimos 100 logs
        io.emit('new_log_entry', logEntry);
    });
});

// Porta dinâmica para a nuvem (Render, Heroku, etc) ou 3000 localmente
const PORT = process.env.PORT || 3000;

server.listen(PORT, () => {
    console.log(`=========================================`);
    console.log(`🚀 BACKSTAGE CONTROL V2 ONLINE!`);
    console.log(`📡 Servidor rodando na porta: ${PORT}`);
    console.log(`=========================================`);
});