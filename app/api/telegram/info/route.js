import { NextResponse } from 'next/server';

export async function GET() {
  return NextResponse.json({
    username: process.env.TELEGRAM_BOT_USERNAME || 'ваш_бот'
  });
}