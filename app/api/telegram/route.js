import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

// Инициализация Supabase
const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_ANON_KEY;
const supabase = createClient(supabaseUrl, supabaseKey);

// Telegram Bot Token
const BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN;

export async function POST(request) {
  try {
    const body = await request.json();
    const { message } = body;

    if (!message || !message.text) {
      return NextResponse.json({ ok: true });
    }

    const chatId = message.chat.id;
    const text = message.text;

    // Обработка команды /deadline
    if (text.startsWith('/deadline')) {
      const parts = text.split(' ');
      
      if (parts.length >= 4) {
        const title = parts.slice(1, -2).join(' ');
        const startDate = parts[parts.length - 2];
        const endDate = parts[parts.length - 1];

        // Проверка формата дат
        const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
        if (!dateRegex.test(startDate) || !dateRegex.test(endDate)) {
          await sendTelegramMessage(chatId, '❌ Неверный формат даты. Используйте ГГГГ-ММ-ДД');
          return NextResponse.json({ ok: true });
        }

        // Сохранение в Supabase
        const { error } = await supabase
          .from('deadlines')
          .insert([
            {
              title: title,
              start_date: startDate,
              end_date: endDate,
              chat_id: chatId
            }
          ]);

        if (error) {
          console.error('Supabase error:', error);
          await sendTelegramMessage(chatId, '❌ Ошибка при сохранении');
        } else {
          await sendTelegramMessage(
            chatId,
            `✅ Дедлайн добавлен!\n\n📌 ${title}\n📅 ${startDate} - ${endDate}\n\nПосмотреть: ${process.env.NEXT_PUBLIC_SITE_URL}`
          );
        }
      } else {
        await sendTelegramMessage(
          chatId,
          '❌ Неверный формат команды\n\nИспользуйте:\n`/deadline Название ГГГГ-ММ-ДД ГГГГ-ММ-ДД`\n\nПример:\n`/deadline Сайт магазина 2024-12-01 2024-12-10`'
        );
      }
    }

    // Команда /start
    if (text === '/start') {
      await sendTelegramMessage(
        chatId,
        `👋 Привет! Я бот для управления дедлайнами.\n\nДобавить дедлайн:\n\`/deadline Название ГГГГ-ММ-ДД ГГГГ-ММ-ДД\`\n\nПример:\n\`/deadline Лендинг 2024-12-01 2024-12-07\`\n\nКалендарь: ${process.env.NEXT_PUBLIC_SITE_URL}`
      );
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('Webhook error:', error);
    return NextResponse.json({ error: 'Internal error' }, { status: 500 });
  }
}

// Функция отправки сообщения в Telegram
async function sendTelegramMessage(chatId, text) {
  const url = `https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`;
  
  await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      chat_id: chatId,
      text: text,
      parse_mode: 'Markdown'
    })
  });
}