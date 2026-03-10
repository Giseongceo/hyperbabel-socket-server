require('dotenv').config();
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const OpenAI = require('openai');

const app = express();
app.use(cors());

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});
app.use(cors());

const server = http.createServer(app);

// Configure Socket.IO
const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST']
  }
});

io.on('connection', (socket) => {
  console.log('A user connected:', socket.id);

  // When a user joins a specific chat room (e.g. video call room or text chat)
  socket.on('join_room', (roomId) => {
    socket.join(roomId);
    console.log(`User ${socket.id} joined room ${roomId}`);
  });

// Handle incoming chat messages
  socket.on('send_message', async (data) => {
    console.log('Message received for translation:', data);

    let finalTranslations = {
      English: `[AI Failed] ${data.text}`,
      Korean: `[AI Failed] ${data.text}`,
      Spanish: `[AI Failed] ${data.text}`,
      Arabic: `[AI Failed] ${data.text}`,
      Japanese: `[AI Failed] ${data.text}`,
      French: `[AI Failed] ${data.text}`
    };

    try {
      const prompt = `You are a fast, real-time translator for a global corporate chat app.
Translate the following text naturally and accurately into English, Korean, Spanish, Arabic, Japanese, and French.
Respond ONLY with a valid JSON object using strictly these exact six keys: "English", "Korean", "Spanish", "Arabic", "Japanese", and "French".
Do not add any markup, conversational text, or markdown blocks around the JSON.

Original Source Text (${data.ogLang}): "${data.text}"`;

      const completion = await openai.chat.completions.create({
        model: "gpt-4o-mini",
        messages: [{ role: "user", content: prompt }],
        response_format: { type: "json_object" },
        temperature: 0.3,
      });

      const responseJson = JSON.parse(completion.choices[0].message.content);
      
      if (responseJson.English && responseJson.Japanese) {
        finalTranslations = responseJson;
      }
    } catch (err) {
      console.error('OpenAI Translation Error:', err.message);
    }

    const translatedPayload = {
      id: Date.now().toString(),
      text: data.text, // original text fallback
      sender: data.sender,
      ogLang: data.ogLang,
      translations: finalTranslations,
      timestamp: new Date().toISOString()
    };

    // Broadcast translated payload to everyone EXCEPT sender (sender already sees it via optimistic update)
    socket.broadcast.to(data.roomId).emit('receive_message', translatedPayload);
  });

  socket.on('disconnect', () => {
    console.log('User disconnected:', socket.id);
  });
});

const PORT = process.env.PORT || 4000;
server.listen(PORT, () => {
  console.log(`✅ HyperBabel Socket Gateway running on port ${PORT}`);
});
