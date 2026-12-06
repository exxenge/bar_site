"""
Модуль админ-панели для управления меню бара.
Вход: /admin/login
Главная: /admin
"""

from functools import wraps
from flask import (
    Blueprint, render_template, request, redirect,
    url_for, session, flash, abort
)
from models import db, Category, Subcategory, Item


admin_bp = Blueprint('admin', __name__, url_prefix='/admin')


# ============================================================
# АВТОРИЗАЦИЯ
# ============================================================

def login_required(f):
    """Декоратор — защищает страницы админки от неавторизованных."""
    @wraps(f)
    def decorated_function(*args, **kwargs):
        if not session.get('admin_logged_in'):
            return redirect(url_for('admin.login'))
        return f(*args, **kwargs)
    return decorated_function


@admin_bp.route('/login', methods=['GET', 'POST'])
def login():
    """Страница входа."""
    from flask import current_app

    if request.method == 'POST':
        login_input = request.form.get('login', '').strip()
        password_input = request.form.get('password', '')

        admin_login = current_app.config.get('ADMIN_LOGIN', 'admin')
        admin_password = current_app.config.get('ADMIN_PASSWORD', 'admin')

        if login_input == admin_login and password_input == admin_password:
            session['admin_logged_in'] = True
            flash('Добро пожаловать!', 'success')
            return redirect(url_for('admin.index'))
        else:
            flash('Неверный логин или пароль', 'error')

    return render_template('admin/login.html')


@admin_bp.route('/logout')
def logout():
    """Выход из админки."""
    session.pop('admin_logged_in', None)
    flash('Вы вышли из админки', 'success')
    return redirect(url_for('admin.login'))


# ============================================================
# ГЛАВНАЯ АДМИНКИ
# ============================================================

@admin_bp.route('/')
@login_required
def index():
    """Список всех категорий и подкатегорий."""
    categories = Category.query.order_by(Category.order).all()
    return render_template('admin/index.html', categories=categories)


# ============================================================
# ПРОСМОТР ПОДКАТЕГОРИИ (список позиций)
# ============================================================

@admin_bp.route('/subcategory/<int:sub_id>')
@login_required
def subcategory(sub_id):
    """Показать все позиции в подкатегории."""
    sub = Subcategory.query.get_or_404(sub_id)
    return render_template('admin/subcategory.html', sub=sub)


# ============================================================
# РЕДАКТИРОВАНИЕ ПОЗИЦИИ
# ============================================================

@admin_bp.route('/item/<int:item_id>/edit', methods=['GET', 'POST'])
@login_required
def item_edit(item_id):
    """Редактирование позиции."""
    item = Item.query.get_or_404(item_id)

    if request.method == 'POST':
        item.name = request.form.get('name', '').strip()
        item.description = request.form.get('description', '').strip()
        item.volume = request.form.get('volume', '').strip()

        item.price = _to_int(request.form.get('price'))
        item.price_50 = _to_int(request.form.get('price_50'))
        item.price_500 = _to_int(request.form.get('price_500'))
        item.price2 = _to_int(request.form.get('price2'))

        item.is_hit = request.form.get('is_hit') == 'on'

        db.session.commit()
        flash(f'Позиция «{item.name}» сохранена', 'success')
        return redirect(url_for('admin.subcategory', sub_id=item.subcategory_id))

    return render_template('admin/item_edit.html', item=item)


# ============================================================
# ДОБАВЛЕНИЕ ПОЗИЦИИ
# ============================================================

@admin_bp.route('/subcategory/<int:sub_id>/item/add', methods=['GET', 'POST'])
@login_required
def item_add(sub_id):
    """Добавить новую позицию в подкатегорию."""
    sub = Subcategory.query.get_or_404(sub_id)

    if request.method == 'POST':
        new_item = Item(
            name=request.form.get('name', '').strip(),
            description=request.form.get('description', '').strip(),
            volume=request.form.get('volume', '').strip(),
            price=_to_int(request.form.get('price')),
            price_50=_to_int(request.form.get('price_50')),
            price_500=_to_int(request.form.get('price_500')),
            price2=_to_int(request.form.get('price2')),
            is_hit=request.form.get('is_hit') == 'on',
            subcategory_id=sub.id
        )
        db.session.add(new_item)
        db.session.commit()
        flash(f'Позиция «{new_item.name}» добавлена', 'success')
        return redirect(url_for('admin.subcategory', sub_id=sub.id))

    return render_template('admin/item_add.html', sub=sub)


# ============================================================
# УДАЛЕНИЕ ПОЗИЦИИ
# ============================================================

@admin_bp.route('/item/<int:item_id>/delete', methods=['POST'])
@login_required
def item_delete(item_id):
    """Удалить позицию."""
    item = Item.query.get_or_404(item_id)
    sub_id = item.subcategory_id
    name = item.name
    db.session.delete(item)
    db.session.commit()
    flash(f'Позиция «{name}» удалена', 'success')
    return redirect(url_for('admin.subcategory', sub_id=sub_id))


# ============================================================
# ВСПОМОГАТЕЛЬНЫЕ ФУНКЦИИ
# ============================================================

def _to_int(value):
    """Преобразует строку в int, пустая/некорректная → 0."""
    if not value:
        return 0
    try:
        return int(value)
    except (ValueError, TypeError):
        return 0