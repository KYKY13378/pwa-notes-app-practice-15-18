// Элементы DOM
const form = document.getElementById('note-form');
const input = document.getElementById('note-input');
const list = document.getElementById('notes-list');
const offlineIndicator = document.getElementById('offline-indicator');

// Загрузка заметок из localStorage при старте
function loadNotes() {
  const notes = JSON.parse(localStorage.getItem('notes') || '[]');
  renderNotes(notes);
}

// Отрисовка списка заметок
function renderNotes(notes) {
  list.innerHTML = '';
  
  if (notes.length === 0) {
    list.innerHTML = '<li class="text-center" style="color: #999; padding: 20px;">Заметок пока нет</li>';
    return;
  }

  notes.forEach((note, index) => {
    const li = document.createElement('li');
    li.className = 'note-item';
    li.innerHTML = `
      <div>
        <div class="note-text">${note.text}</div>
        <div class="note-date">${note.date}</div>
      </div>
      <button class="btn-delete" onclick="deleteNote(${index})">Удалить</button>
    `;
    list.appendChild(li);
  });
}

// Сохранение заметки
function addNote(text) {
  const notes = JSON.parse(localStorage.getItem('notes') || '[]');
  const now = new Date();
  const dateStr = now.toLocaleDateString('ru-RU') + ' ' + now.toLocaleTimeString('ru-RU');
  
  notes.unshift({ text, date: dateStr });
  localStorage.setItem('notes', JSON.stringify(notes));
  renderNotes(notes);
}

// Удаление заметки
function deleteNote(index) {
  const notes = JSON.parse(localStorage.getItem('notes') || '[]');
  notes.splice(index, 1);
  localStorage.setItem('notes', JSON.stringify(notes));
  renderNotes(notes);
}

// Обработка отправки формы
form.addEventListener('submit', (e) => {
  e.preventDefault();
  const text = input.value.trim();
  if (text) {
    addNote(text);
    input.value = '';
  }
});

// Индикатор офлайн-режима
window.addEventListener('online', () => {
  offlineIndicator.classList.add('hidden');
});

window.addEventListener('offline', () => {
  offlineIndicator.classList.remove('hidden');
});

// Первоначальная загрузка
loadNotes();

// Регистрация Service Worker
if ('serviceWorker' in navigator) {
  window.addEventListener('load', async () => {
    try {
      const registration = await navigator.serviceWorker.register('/sw.js');
      console.log('ServiceWorker зарегистрирован:', registration.scope);
    } catch (err) {
      console.error('Ошибка регистрации ServiceWorker:', err);
    }
  });
}