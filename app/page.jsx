'use client';
import { useState, useEffect } from 'react';
import { Calendar, momentLocalizer } from 'react-big-calendar';
import moment from 'moment';
import 'react-big-calendar/lib/css/react-big-calendar.css';
import { supabase } from '@/lib/supabase';

const localizer = momentLocalizer(moment);

export default function Home() {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [botUsername, setBotUsername] = useState('');

  // Загрузка дедлайнов
  useEffect(() => {
    loadDeadlines();
    
    // Подписка на реальные обновления
    const channel = supabase
      .channel('deadlines_channel')
      .on('postgres_changes', 
        { event: 'INSERT', schema: 'public', table: 'deadlines' }, 
        () => {
          loadDeadlines();
        }
      )
      .subscribe();

    // Получение username бота из команды
    fetch('/api/telegram/info')
      .then(res => res.json())
      .then(data => setBotUsername(data.username))
      .catch(() => setBotUsername('ваш_бот'));

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  async function loadDeadlines() {
    try {
      const { data, error } = await supabase
        .from('deadlines')
        .select('*')
        .order('start_date', { ascending: true });

      if (error) throw error;

      const formattedEvents = data.map(deadline => ({
        id: deadline.id,
        title: deadline.title,
        start: new Date(deadline.start_date + 'T00:00:00'),
        end: new Date(deadline.end_date + 'T23:59:59'),
        allDay: true,
        chat_id: deadline.chat_id
      }));

      setEvents(formattedEvents);
    } catch (error) {
      console.error('Ошибка загрузки:', error);
    } finally {
      setLoading(false);
    }
  }

  // Стилизация событий
  const eventStyleGetter = (event) => {
    const daysLeft = moment(event.end).diff(moment(), 'days');
    
    let backgroundColor = '#dbeafe'; // синий по умолчанию
    let borderColor = '#3b82f6';
    
    if (daysLeft <= 1) {
      backgroundColor = '#fee2e2'; // красный - срочно
      borderColor = '#ef4444';
    } else if (daysLeft <= 3) {
      backgroundColor = '#fef3c7'; // желтый - скоро дедлайн
      borderColor = '#f59e0b';
    } else if (daysLeft <= 7) {
      backgroundColor = '#dcfce7'; // зеленый - есть время
      borderColor = '#22c55e';
    }

    return {
      style: {
        backgroundColor,
        borderLeft: `4px solid ${borderColor}`,
        borderRadius: '6px',
        color: '#1f2937',
        padding: '8px 12px',
        fontSize: '14px',
        fontWeight: '500'
      }
    };
  };

  // Форматирование даты
  const formatDate = (date) => {
    return moment(date).format('D MMM YYYY');
  };

  // Удаление дедлайна
  async function deleteDeadline(id) {
    if (confirm('Удалить этот дедлайн?')) {
      const { error } = await supabase
        .from('deadlines')
        .delete()
        .eq('id', id);
      
      if (!error) {
        loadDeadlines();
      }
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 p-4 md:p-8">
      <header className="mb-8">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div>
            <h1 className="text-3xl md:text-4xl font-bold text-gray-800">
              🗓️ Календарь дедлайнов
            </h1>
            <p className="text-gray-600 mt-2">
              Визуальное управление заказами через Telegram
            </p>
          </div>
          <div className="bg-white rounded-lg shadow p-4">
            <p className="text-sm text-gray-600">Всего дедлайнов: <span className="font-bold">{events.length}</span></p>
          </div>
        </div>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Календарь */}
        <div className="lg:col-span-2">
          <div className="bg-white rounded-xl shadow-lg p-4 md:p-6">
            {loading ? (
              <div className="flex justify-center items-center h-64">
                <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500"></div>
              </div>
            ) : (
              <Calendar
                localizer={localizer}
                events={events}
                startAccessor="start"
                endAccessor="end"
                style={{ height: 650 }}
                eventPropGetter={eventStyleGetter}
                onSelectEvent={(event) => deleteDeadline(event.id)}
                messages={{
                  today: 'Сегодня',
                  previous: '◀',
                  next: '▶',
                  month: 'Месяц',
                  week: 'Неделя',
                  day: 'День',
                  agenda: 'Список',
                  date: 'Дата',
                  time: 'Время',
                  event: 'Дедлайн'
                }}
              />
            )}
          </div>
        </div>

        {/* Панель управления */}
        <div className="space-y-6">
          {/* Инструкция */}
          <div className="bg-white rounded-xl shadow p-6">
            <h2 className="text-xl font-semibold text-gray-800 mb-4 flex items-center gap-2">
              🤖 Добавить через бота
            </h2>
            <ol className="space-y-3">
              <li className="flex items-start gap-2">
                <span className="bg-blue-100 text-blue-800 rounded-full w-6 h-6 flex items-center justify-center text-sm flex-shrink-0">1</span>
                <span className="text-gray-600">Найдите <a href={`https://t.me/${botUsername}`} target="_blank" className="text-blue-600 font-medium">@ваш_бот</a> в Telegram</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="bg-blue-100 text-blue-800 rounded-full w-6 h-6 flex items-center justify-center text-sm flex-shrink-0">2</span>
                <span className="text-gray-600">Отправьте команду:</span>
              </li>
              <li className="ml-8">
                <code className="bg-gray-100 text-gray-800 px-3 py-2 rounded text-sm block font-mono">
                  /deadline Название ГГГГ-ММ-ДД ГГГГ-ММ-ДД
                </code>
              </li>
              <li className="flex items-start gap-2">
                <span className="bg-blue-100 text-blue-800 rounded-full w-6 h-6 flex items-center justify-center text-sm flex-shrink-0">3</span>
                <span className="text-gray-600">Пример:</span>
              </li>
              <li className="ml-8">
                <code className="bg-gray-100 text-gray-800 px-3 py-2 rounded text-sm block font-mono">
                  /deadline Сайт магазина 2024-12-01 2024-12-10
                </code>
              </li>
            </ol>
          </div>

          {/* Список дедлайнов */}
          <div className="bg-white rounded-xl shadow p-6">
            <h2 className="text-xl font-semibold text-gray-800 mb-4">
              📋 Ближайшие дедлайны ({events.filter(e => moment(e.end).diff(moment(), 'days') <= 7).length})
            </h2>
            <div className="space-y-3 max-h-80 overflow-y-auto">
              {events
                .filter(event => moment(event.end).diff(moment(), 'days') <= 7)
                .sort((a, b) => moment(a.end).diff(moment(b.end)))
                .map(event => {
                  const daysLeft = moment(event.end).diff(moment(), 'days');
                  let statusColor = 'bg-green-100 text-green-800';
                  
                  if (daysLeft <= 1) statusColor = 'bg-red-100 text-red-800';
                  else if (daysLeft <= 3) statusColor = 'bg-yellow-100 text-yellow-800';

                  return (
                    <div 
                      key={event.id} 
                      className="border-l-4 border-blue-500 bg-gray-50 p-3 rounded-r cursor-pointer hover:bg-gray-100 transition"
                      onClick={() => deleteDeadline(event.id)}
                    >
                      <div className="flex justify-between items-start">
                        <h3 className="font-medium text-gray-800">{event.title}</h3>
                        <span className={`text-xs px-2 py-1 rounded-full ${statusColor}`}>
                          {daysLeft === 0 ? 'Сегодня!' : daysLeft === 1 ? 'Завтра' : `Через ${daysLeft} дн.`}
                        </span>
                      </div>
                      <p className="text-sm text-gray-600 mt-1">
                        {formatDate(event.start)} – {formatDate(event.end)}
                      </p>
                    </div>
                  );
                })}
              
              {events.filter(e => moment(e.end).diff(moment(), 'days') <= 7).length === 0 && (
                <p className="text-gray-500 text-center py-4">Нет ближайших дедлайнов</p>
              )}
            </div>
          </div>

          {/* Легенда */}
          <div className="bg-white rounded-xl shadow p-6">
            <h2 className="text-xl font-semibold text-gray-800 mb-4">
              🎨 Легенда
            </h2>
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 bg-red-100 border-l-4 border-red-500"></div>
                <span className="text-sm text-gray-600">Срочно (≤ 1 дня)</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 bg-yellow-100 border-l-4 border-yellow-500"></div>
                <span className="text-sm text-gray-600">Скоро (2-3 дня)</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 bg-green-100 border-l-4 border-green-500"></div>
                <span className="text-sm text-gray-600">Есть время (4-7 дней)</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 bg-blue-100 border-l-4 border-blue-500"></div>
                <span className="text-sm text-gray-600">В запасе ( 7 дней)</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}