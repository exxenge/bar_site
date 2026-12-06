"""
Скрипт обновляет названия и описания в базе.
Запускается ОДИН РАЗ — исправляет опечатки.
"""

from create_db import create_app
from models import db, Item


def update_menu():
    app = create_app()

    with app.app_context():
        print('🔧 Начинаем обновление меню...\n')

        # ============================================================
        # 1. БРЮГ → БРЮТ (в описаниях)
        # ============================================================
        items = Item.query.all()
        updated = 0

        for item in items:
            changed = False

            # брют вместо брюг
            if item.description and 'брюг' in item.description.lower():
                item.description = item.description.replace('брюг', 'брют').replace('Брюг', 'Брют')
                print(f'  ✓ {item.name}: "брюг" → "брют"')
                changed = True

            # Баллантайнс → Балантайс
            if item.name and 'Баллантайнс' in item.name:
                item.name = item.name.replace('Баллантайнс', 'Балантайс')
                print(f'  ✓ "{item.name}" исправлено')
                changed = True

            # Оргазм — убрать "рафаэлло"
            if item.name == 'Оргазм' and item.description and 'рафаэлло' in item.description.lower():
                # Убираем "рафаэлло" и лишние запятые
                desc = item.description
                desc = desc.replace(', рафаэлло', '').replace('рафаэлло, ', '').replace('рафаэлло', '')
                item.description = desc.strip().rstrip(',').strip()
                print(f'  ✓ Оргазм: убрали "рафаэлло"')
                changed = True

            # Личи Сан — "сироп личи" вместо "личи"
            if item.name == 'Личи Сан':
                item.description = 'ром, сироп личи, лимон'
                print(f'  ✓ Личи Сан: "личи" → "сироп личи"')
                changed = True

            # Shot's Set's — 5 шотов вместо 3
            if item.name == "Shot's Set's":
                if item.description:
                    item.description = item.description.replace('трёх шотов', 'пяти шотов').replace('трех шотов', 'пяти шотов').replace('3 шотов', '5 шотов')
                print(f"  ✓ Shot's Set's: 3 шота → 5 шотов")
                changed = True

            if changed:
                updated += 1

        db.session.commit()

        print(f'\n📊 Обновлено позиций: {updated}')
        print('=' * 50)
        print('✅ ГОТОВО!')
        print('=' * 50)


if __name__ == '__main__':
    update_menu()