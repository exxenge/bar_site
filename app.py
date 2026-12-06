import os
from datetime import datetime
from dotenv import load_dotenv
from flask import Flask, render_template, request, redirect, url_for, flash
from models import db, Category, Subcategory, Item, Booking
from admin import admin_bp
from utils import send_telegram_notification


# Загружаем переменные из .env
load_dotenv()


app = Flask(__name__)
app.config['SQLALCHEMY_DATABASE_URI'] = 'sqlite:///bar.db'
app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = False
app.config['SECRET_KEY'] = os.getenv('SECRET_KEY', 'dev-secret-key')
app.config['ADMIN_LOGIN'] = os.getenv('ADMIN_LOGIN', 'admin')
app.config['ADMIN_PASSWORD'] = os.getenv('ADMIN_PASSWORD', 'admin')

db.init_app(app)


# Подключаем blueprint админки
app.register_blueprint(admin_bp)


@app.route('/')
def index():
    return render_template('index.html')


@app.route('/about')
def about():
    return render_template('about.html')

@app.route('/booking', methods=['GET', 'POST'])
def booking():
    """Страница бронирования столика."""
    if request.method == 'POST':
        name = request.form.get('name', '').strip()
        phone = request.form.get('phone', '').strip()
        date = request.form.get('date', '').strip()
        time = request.form.get('time', '').strip()
        guests = request.form.get('guests', '2').strip()
        comment = request.form.get('comment', '').strip()

        # Простая валидация
        errors = []
        if not name:
            errors.append('Укажите имя')
        if not phone:
            errors.append('Укажите телефон')
        if not date:
            errors.append('Укажите дату')
        if not time:
            errors.append('Укажите время')

        if errors:
            for error in errors:
                flash(error, 'error')
            return render_template(
                'booking.html',
                form_data={'name': name, 'phone': phone, 'date': date, 'time': time, 'guests': guests, 'comment': comment}
            )

        # Сохраняем в БД
        try:
            guests_int = int(guests) if guests else 2
        except ValueError:
            guests_int = 2

        new_booking = Booking(
            name=name,
            phone=phone,
            date=date,
            time=time,
            guests=guests_int,
            comment=comment,
        )
        db.session.add(new_booking)
        db.session.commit()

        # Отправляем уведомление в Telegram
        try:
            send_telegram_notification(new_booking)
        except Exception as e:
            print(f'Ошибка отправки в Telegram: {e}')

        flash('Спасибо! Ваша заявка принята. Мы свяжемся с вами в ближайшее время.', 'success')
        return redirect(url_for('booking_success'))

    # GET — показываем форму
    return render_template('booking.html', form_data={})


@app.route('/booking/success')
def booking_success():
    """Страница успешной брони."""
    return render_template('booking_success.html')

@app.route('/menu')
def menu():
    """Читаем меню из базы данных."""
    menu_data = {}

    categories = Category.query.order_by(Category.order).all()

    for category in categories:
        menu_data[category.name] = {}

        for subcategory in category.subcategories:
            items_list = []

            for item in subcategory.items:
                item_dict = {
                    'name': item.name,
                    'desc': item.description or '',
                    'volume': item.volume or '',
                    'price': item.price or 0,
                }

                if item.price_50:
                    item_dict['price_50'] = item.price_50
                if item.price_500:
                    item_dict['price_500'] = item.price_500
                if item.price2:
                    item_dict['price2'] = item.price2
                if item.is_hit:
                    item_dict['hit'] = True

                items_list.append(item_dict)

            menu_data[category.name][subcategory.name] = items_list

    return render_template('menu.html', menu=menu_data)


if __name__ == '__main__':
    app.run(debug=True, host='0.0.0.0', port=5000)