// Подключение к Socket.IO серверу
const socket = io('http://localhost:3001');

// Ссылки на элементы навигации
const contentDiv = document.getElementById('app-content');
const homeBtn = document.getElementById('home-btn');
const aboutBtn = document.getElementById('about-btn');
const enablePushBtn = document.getElementById('enable-push');
const disablePushBtn = document.getElementById('disable-push');

// Функция переключения активной кнопки
function setActiveButton(activeId) {
  [homeBtn, aboutBtn].forEach(btn => btn.classList.remove('active'));
  if (activeId === 'home-btn') {
    homeBtn.style.background = 'rgba(255,255,255,0.2)';
    homeBtn.style.border = 'none';
    aboutBtn.style.background = 'transparent';
    aboutBtn.style.border = '1px solid white';
  } else {
    aboutBtn.style.background = 'rgba(255,255,255,0.2)';
    aboutBtn.style.border = 'none';
    homeBtn.style.background = 'transparent';
    homeBtn.style.border = '1px solid white';
  }
}

// Функция загрузки контента (App Shell логика)
async function loadContent(page) {
  try {
    contentDiv.innerHTML = '<p class="is-center">Загрузка...</p>';
    const response = await fetch(`/content/${page}.html`);
    const html = await response.text();
    contentDiv.innerHTML = html;

    if (page === 'home') {
      initNotes();
    }
  } catch (err) {
    contentDiv.innerHTML = `<p class="is-center text-error">Ошибка загрузки страницы.</p>`;
    console.error(err);
  }
}

// Обработчики кнопок навигации
homeBtn.addEventListener('click', () => {
  setActiveButton('home-btn');
  loadContent('home');
});

aboutBtn.addEventListener('click', () => {
  setActiveButton('about-btn');
  loadContent('about');
});

// Загружаем главную страницу при старте
loadContent('home');

// === ФУНКЦИОНАЛ ЗАМЕТОК ===

function initNotes() {
  const form = document.getElementById('note-form');
  const input = document.getElementById('note-input');
  const list = document.getElementById('notes-list');

  // Элементы для формы с напоминанием
  const reminderForm = document.getElementById('reminder-form');
  const reminderText = document.getElementById('reminder-text');
  const reminderTime = document.getElementById('reminder-time');

  if (!form || !input || !list) return;

  // Функция загрузки заметок
  function loadNotes() {
    const notes = JSON.parse(localStorage.getItem('notes') || '[]');
    list.innerHTML = '';
    
    if (notes.length === 0) {
      list.innerHTML = '<li class="is-center" style="color: #999; padding: 20px;">Заметок пока нет</li>';
      return;
    }

    notes.forEach((note, index) => {
      const li = document.createElement('li');
      li.className = 'note-item';
      
      let reminderInfo = '';
      if (note.reminder) {
        const reminderDate = new Date(note.reminder);
        reminderInfo = `<br><small style="color: orange;">🔔 Напоминание: ${reminderDate.toLocaleString()}</small>`;
      }

      li.innerHTML = `
        <div>
          <div class="note-text">${note.text}</div>
          <div class="note-date">${note.date}</div>
          ${reminderInfo}
        </div>
        <button class="btn-delete" onclick="deleteNote(${index})">Удалить</button>
      `;
      list.appendChild(li);
    });
  }

  // Добавление заметки (универсальная функция)
  window.addNote = function(text, reminderTimestamp = null) {
    const notes = JSON.parse(localStorage.getItem('notes') || '[]');
    const now = new Date();
    const dateStr = now.toLocaleDateString('ru-RU') + ' ' + now.toLocaleTimeString('ru-RU');
    
    // Уникальный ID для напоминания
    const noteId = Date.now();

    const newNote = { 
      id: noteId, 
      text, 
      date: dateStr, 
      reminder: reminderTimestamp 
    };

    notes.unshift(newNote);
    localStorage.setItem('notes', JSON.stringify(notes));
    loadNotes();

    // Если есть время напоминания, отправляем на сервер для планирования
    if (reminderTimestamp) {
      socket.emit('newReminder', { 
        id: noteId, 
        text, 
        reminderTime: reminderTimestamp 
      });
    } else {
      // Обычное мгновенное уведомление
      socket.emit('newTask', { text, timestamp: Date.now() });
    }
  };

  // Удаление заметки
  window.deleteNote = function(index) {
    const notes = JSON.parse(localStorage.getItem('notes') || '[]');
    notes.splice(index, 1);
    localStorage.setItem('notes', JSON.stringify(notes));
    loadNotes();
  };

  // Обработка мгновенной заметки
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const text = input.value.trim();
    if (text) {
      window.addNote(text); // Без напоминания
      input.value = '';
    }
  });

  // Обработка заметки с напоминанием
  if (reminderForm && reminderText && reminderTime) {
    reminderForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const text = reminderText.value.trim();
      const datetimeValue = reminderTime.value; // формат "YYYY-MM-DDTHH:mm"

      if (text && datetimeValue) {
        const timestamp = new Date(datetimeValue).getTime();
        
        if (timestamp > Date.now()) {
          window.addNote(text, timestamp); // Передаем время напоминания
          reminderText.value = '';
          reminderTime.value = '';
        } else {
          alert('Время напоминания должно быть в будущем!');
        }
      }
    });
  }

  // Первоначальная загрузка
  loadNotes();
}

// === ОБРАБОТКА СОБЫТИЙ WebSocket ===

socket.on('taskAdded', (task) => {
  console.log('Задача от другого клиента:', task);
  
  const notification = document.createElement('div');
  notification.textContent = `📌 Новая задача: ${task.text}`;
  notification.style.cssText = `
    position: fixed;
    top: 10px;
    right: 10px;
    background: #4285f4;
    color: white;
    padding: 1rem;
    border-radius: 5px;
    z-index: 1000;
    box-shadow: 0 2px 10px rgba(0,0,0,0.2);
  `;
  document.body.appendChild(notification);
  setTimeout(() => notification.remove(), 3000);
});

// === ФУНКЦИИ ДЛЯ PUSH-УВЕДОМЛЕНИЙ ===

function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - base64String.length % 4) % 4);
  const base64 = (base64String + padding).replace(/\-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

async function subscribeToPush() {
  if (!('serviceWorker' in navigator) || !('PushManager' in window)) return false;
  try {
    const registration = await navigator.serviceWorker.ready;
    const publicKey = 'BIKPDXQer9XWPw6FDNXtnrj4lzM7vtAigEBiqudjqF96n9-XAWQ3ZFXU4IKCk_CWe9Cf19qypQzB82G9MmldfVA';
    
    const subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(publicKey)
    });

    await fetch('http://localhost:3001/subscribe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(subscription)
    });

    console.log('Подписка на push отправлена');
    return true;
  } catch (err) {
    console.error('Ошибка подписки:', err);
    return false;
  }
}

async function unsubscribeFromPush() {
  if (!('serviceWorker' in navigator)) return false;
  try {
    const registration = await navigator.serviceWorker.ready;
    const subscription = await registration.pushManager.getSubscription();
    if (subscription) {
      await fetch('http://localhost:3001/unsubscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ endpoint: subscription.endpoint })
      });
      await subscription.unsubscribe();
      return true;
    }
    return false;
  } catch (err) {
    console.error('Ошибка отписки:', err);
    return false;
  }
}

function updatePushButtons(isSubscribed) {
  if (enablePushBtn && disablePushBtn) {
    if (isSubscribed) {
      enablePushBtn.style.display = 'none';
      disablePushBtn.style.display = 'inline-block';
    } else {
      enablePushBtn.style.display = 'inline-block';
      disablePushBtn.style.display = 'none';
    }
  }
}

if (enablePushBtn) {
  enablePushBtn.addEventListener('click', async () => {
    if (Notification.permission === 'denied') {
      alert('Уведомления запрещены в браузере.');
      return;
    }
    if (Notification.permission === 'default') {
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') return;
    }
    const success = await subscribeToPush();
    if (success) updatePushButtons(true);
  });
}

if (disablePushBtn) {
  disablePushBtn.addEventListener('click', async () => {
    const success = await unsubscribeFromPush();
    if (success) updatePushButtons(false);
  });
}

async function checkPushSubscription() {
  if (!('serviceWorker' in navigator)) return;
  try {
    const registration = await navigator.serviceWorker.ready;
    const subscription = await registration.pushManager.getSubscription();
    updatePushButtons(!!subscription);
  } catch (err) { console.error(err); }
}

checkPushSubscription();

if ('serviceWorker' in navigator) {
  window.addEventListener('load', async () => {
    try {
      await navigator.serviceWorker.register('/sw.js');
      console.log('SW registered');
    } catch (err) {
      console.error('SW failed', err);
    }
  });
}