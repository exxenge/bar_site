"""
Вспомогательные функции: отправка уведомлений в Telegram.
"""

import os
import requests
from dotenv import load_dotenv

load_dotenv()


def send_telegram_notification(booking):
    """
    Отправляет уведомление о новой заявке в Telegram.

    booking — объект Booking (модель SQLAlchemy).
    Возвращает True, если отправка успешна, иначе False.
    """
    bot_token = os.getenv('TELEGRAM_BOT_TOKEN')
    chat_id = os.getenv('TELEGRAM_CHAT_ID')

    if not bot_token or not chat_id:
        print('⚠️  TELEGRAM_BOT_TOKEN или TELEGRAM_CHAT_ID не заданы в .env')
        return False

    # Формируем текст сообщения
    text = (
        f"🍺 <b>Новая бронь в Пивораме!</b>\n\n"
        f"👤 <b>Имя:</b> {booking.name}\n"
        f"📞 <b>Телефон:</b> {booking.phone}\n"
        f"📅 <b>Дата:</b> {booking.date}\n"
        f"🕐 <b>Время:</b> {booking.time}\n"
        f"👥 <b>Гостей:</b> {booking.guests}\n"
    )

    if booking.comment:
        text += f"💬 <b>Комментарий:</b> {booking.comment}\n"

    text += f"\n<a href='tel:{booking.phone}'>📞 Позвонить гостю</a>"

    # Отправляем через Telegram Bot API
    url = f'https://api.telegram.org/bot{bot_token}/sendMessage'

    payload = {
        'chat_id': chat_id,
        'text': text,
        'parse_mode': 'HTML',
        'disable_web_page_preview': True,
    }

    try:
        response = requests.post(url, data=payload, timeout=10)
        if response.status_code == 200:
            print(f'✅ Уведомление отправлено: {booking.name}')
            return True
        else:
            print(f'❌ Ошибка Telegram: {response.status_code} — {response.text}')
            return False
    except Exception as e:
        print(f'❌ Ошибка отправки: {e}')
        return False