from flask_sqlalchemy import SQLAlchemy

db = SQLAlchemy()


class Category(db.Model):
    """Категория меню: БАР, ПИВО, ВИНА, КУХНЯ, НАПИТКИ"""
    __tablename__ = 'categories'

    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(100), nullable=False)
    order = db.Column(db.Integer, default=0)

    subcategories = db.relationship(
        'Subcategory',
        backref='category',
        cascade='all, delete-orphan',
        order_by='Subcategory.order'
    )

    def __repr__(self):
        return f'<Category {self.name}>'


class Subcategory(db.Model):
    """Подкатегория: Коктейли, Шоты, Разливное светлое..."""
    __tablename__ = 'subcategories'

    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(150), nullable=False)
    order = db.Column(db.Integer, default=0)
    category_id = db.Column(db.Integer, db.ForeignKey('categories.id'), nullable=False)

    items = db.relationship(
        'Item',
        backref='subcategory',
        cascade='all, delete-orphan',
        order_by='Item.id'
    )

    def __repr__(self):
        return f'<Subcategory {self.name}>'


class Item(db.Model):
    """Позиция меню: Мохито, Том Ям, Б-52..."""
    __tablename__ = 'items'

    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(200), nullable=False)
    description = db.Column(db.String(500), default='')
    volume = db.Column(db.String(100), default='')

    price = db.Column(db.Integer, default=0)
    price_50 = db.Column(db.Integer, default=0)
    price_500 = db.Column(db.Integer, default=0)
    price2 = db.Column(db.Integer, default=0)

    is_hit = db.Column(db.Boolean, default=False)

    subcategory_id = db.Column(db.Integer, db.ForeignKey('subcategories.id'), nullable=False)

    def __repr__(self):
        return f'<Item {self.name}>'


class Booking(db.Model):
    """Заявка на бронирование столика."""
    __tablename__ = 'bookings'

    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(200), nullable=False)
    phone = db.Column(db.String(50), nullable=False)
    date = db.Column(db.String(50), nullable=False)
    time = db.Column(db.String(50), nullable=False)
    guests = db.Column(db.Integer, nullable=False)
    comment = db.Column(db.Text, default='')
    created_at = db.Column(db.DateTime, default=db.func.now())
    is_processed = db.Column(db.Boolean, default=False)

    def __repr__(self):
        return f'<Booking {self.name} — {self.date} {self.time}>'