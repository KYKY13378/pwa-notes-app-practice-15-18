const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const webpush = require('web-push');
const bodyParser = require('body-parser');
const cors = require('cors');
const path = require('path');

// === ВСТАВЬТЕ СВОИ VAPID КЛЮЧИ СЮДА ===
const vapidKeys = {
  publicKey: 'BIKPDXQer9XWPw6FDNXtnrj4lzM7vtAigEBiqudjqF96n9-XAWQ3ZFXU4IKCk_CWe9Cf19qypQzB82G9MmldfVA', 
  privateKey: 'qnxlcNrmi9-_SnV_7FScO1uOILmlcwZgRE2fnMf5-VY' 
};

webpush.setVapidDetails(
  'mailto:your-email@example.com',
  vapidKeys.publicKey,
  vapidKeys.privateKey
);

const app = express();
app.use(cors());
app.use(bodyParser.json());
app.use(express.static(path.join(__dirname, './')));

// Хранилище push-подписок
let subscriptions = [];

// Хранилище активных напоминаний (id -> таймер + данные)
const reminders = new Map();

const server = http.createServer(app);
const io = socketIo(server, {
  cors: { origin: "*", methods: ["GET", "POST"] }
});

io.on('connection', (socket) => {
  console.log('Клиент подключён:', socket.id);

  // 🔔 1. Обычная задача (мгновенное уведомление)
  socket.on('newTask', (task) => {
    // Рассылаем событие всем клиентам через WebSocket
    io.emit('taskAdded', task);

    // Формируем payload для Push-уведомления
    const payload = JSON.stringify({
      title: '📌 Новая задача',
      body: task.text
    });

    // Отправляем Push всем подписанным браузерам
    subscriptions.forEach(sub => {
      webpush.sendNotification(sub, payload).catch(err => 
        console.error('Push error (newTask):', err)
      );
    });
  });

  // ⏰ 2. Задача с напоминанием (отложенное уведомление)
  socket.on('newReminder', (reminder) => {
    const { id, text, reminderTime } = reminder;
    const delay = reminderTime - Date.now();

    if (delay <= 0) {
      // Если время уже прошло, отправляем сразу
      sendPushNotification('🔔 Напоминание', text, id);
      return;
    }

    console.log(`Запланировано напоминание ${id} через ${delay / 1000} сек.`);

    // Устанавливаем таймер
    const timeoutId = setTimeout(() => {
      sendPushNotification('🔔 Напоминание', text, id);
      reminders.delete(id);
    }, delay);

    // Сохраняем таймер, чтобы можно было отменить или отложить
    reminders.set(id, { timeoutId, text, reminderTime });
  });

  socket.on('disconnect', () => {
    console.log('Клиент отключён:', socket.id);
  });
});

// Вспомогательная функция отправки Push
function sendPushNotification(title, body, reminderId = null) {
  const payload = JSON.stringify({
    title,
    body,
    reminderId
  });

  subscriptions.forEach(sub => {
    webpush.sendNotification(sub, payload).catch(err => 
      console.error('Push error:', err)
    );
  });
}

// 📥 Эндпоинт подписки на Push
app.post('/subscribe', (req, res) => {
  subscriptions.push(req.body);
  res.status(201).json({ message: 'Подписка сохранена' });
});

// 📤 Эндпоинт отписки от Push
app.post('/unsubscribe', (req, res) => {
  const { endpoint } = req.body;
  subscriptions = subscriptions.filter(sub => sub.endpoint !== endpoint);
  res.status(200).json({ message: 'Подписка удалена' });
});

// ⏸️ Эндпоинт откладывания (Snooze)
app.post('/snooze', (req, res) => {
  const reminderId = parseInt(req.query.reminderId, 10);
  
  if (!reminderId || !reminders.has(reminderId)) {
    return res.status(404).json({ error: 'Reminder not found' });
  }

  const reminder = reminders.get(reminderId);
  
  // Отменяем старый таймер
  clearTimeout(reminder.timeoutId);

  // Устанавливаем новый таймер на 5 минут (300 000 мс)
  const newDelay = 5 * 60 * 1000;
  const newTimeoutId = setTimeout(() => {
    sendPushNotification('⏰ Напоминание отложено', reminder.text, reminderId);
    reminders.delete(reminderId);
  }, newDelay);

  // Обновляем запись
  reminders.set(reminderId, {
    timeoutId: newTimeoutId,
    text: reminder.text,
    reminderTime: Date.now() + newDelay
  });

  console.log(`Напоминание ${reminderId} отложено на 5 минут`);
  res.status(200).json({ message: 'Snoozed for 5 minutes' });
});

const PORT = 3001;
server.listen(PORT, () => {
  console.log(`✅ Сервер запущен на http://localhost:${PORT}`);
});