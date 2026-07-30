const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const fs = require('fs'); 

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static('public')); 

const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: "*", methods: ["GET", "POST"] }
});

const questions = JSON.parse(fs.readFileSync('questions.json', 'utf8'));

let players = [];
let currentQuestionIndex = -1;
let gameInProgress = false;

io.on('connection', (socket) => {
  console.log(`🟢 Yangi ulanish: ${socket.id}`);
  socket.emit('update_players', players);

  socket.on('join_game', (data) => {
    if (gameInProgress) {
      socket.emit('error', 'O\'yin allaqachon boshlangan!');
      return;
    }
    players.push({ id: socket.id, name: data.name, score: 0, answered: false });
    console.log(`👤 ${data.name} kirdi. Jami o'yinchilar: ${players.length}`);
    io.emit('update_players', players); 
  });

  socket.on('start_game', () => {
    console.log('🚀 O\'YIN BOSHLANDI!');
    gameInProgress = true;
    currentQuestionIndex = 0;
    sendQuestion(); 
  });

  function sendQuestion() {
    if (currentQuestionIndex >= questions.length) {
      io.emit('game_over', getLeaderboard());
      gameInProgress = false;
      return;
    }
    
    players.forEach(p => p.answered = false);
    const q = questions[currentQuestionIndex];
    io.emit('new_question', { id: q.id, question: q.question, options: q.options });
  }

  socket.on('submit_answer', (answerIndex) => {
    const player = players.find(p => p.id === socket.id);
    
    if (player && !player.answered) {
      player.answered = true;
      const correctIndex = questions[currentQuestionIndex].correctAnswer;
      
      if (answerIndex === correctIndex) {
        player.score += questions[currentQuestionIndex].points;
      }

      console.log(`👤 ${player.name} javob berdi. Ball: ${player.score}`);

      const allAnswered = players.every(p => p.answered);
      if (allAnswered) {
        console.log("🏆 Hamma javob berdi, reyting ko'rsatilyapti...");
        io.emit('question_result', getLeaderboard());
        
        setTimeout(() => {
          currentQuestionIndex++;
          sendQuestion();
        }, 5000);
      }
    }
  });

  socket.on('disconnect', () => {
    players = players.filter(p => p.id !== socket.id);
    io.emit('update_players', players);
  });
});

function getLeaderboard() {
  return [...players].sort((a, b) => b.score - a.score);
}

const PORT = process.env.PORT || 10000;
server.listen(PORT, () => {
  console.log(`Server ${PORT}-portda ishga tushdi! WebSocket to'liq tayyor! 🚀`);
});