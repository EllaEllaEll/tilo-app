# Синтетичні тестові дані

Усі файли в цій папці **вигадані**. Вони не містять персональних даних, реальних харчових записів чи резервних копій користувача. Реальні копії в репозиторій і в тестове середовище не додаються.

| Файл | Призначення |
|---|---|
| `backup-v1.2.1-synthetic.json` | Резервна копія у форматі v1.2.1 (`schemaVersion` 2): 5 продуктів, 4 записи щоденника, цілі. Для перевірки сумісності (AT-10), відновлення й репетиції оновлення PWA |
| `ai-kiwi-same.json`, `ai-pear-same.json` | Повторний імпорт ідентичних карток (BUG-004; ET-01, ET-04) |
| `ai-kiwi-same-source-differs.json` | Ідентична картка з іншим `source` (ET-02) |
| `ai-kiwi-no-grams.json` | Імпорт без ваги (ET-03) |
| `ai-kiwi-conflict-kcal.json` | Конфлікт показників (ET-05) |
| `ai-kiwi-null-vs-known.json` | Нове `null` проти відомого значення (OQ-1 A, UQ-1; AT-17, AT-19) |
| `ai-kiwi-plant-equivalent.json` | Семантично еквівалентне представлення `plant` (AT-12) |
| `ai-kiwi-group-conflict.json` | Різна `group` / `plant` (AT-12) |
| `ai-same-key-different-brand.json`, `ai-same-key-different-state.json` | Різні бренд / стан: різні ключі (AT-06) |
| `ai-duplicate-in-json-identical.json`, `ai-duplicate-in-json-conflict.json` | Однакові ключі в одному JSON (DEC-019; AT-16) |
| `ai-case-whitespace.json` | Нормалізація регістру й пробілів (AT-05); варіанти апострофів перевіряються в юніт-тесті |
| `ai-new-product.json` | Нова картка |
| `ai-source-196.json`, `ai-source-197.json` | Межа довжини `source` без префікса «ШІ: » (BUG-002; AT-01) |
| `ai-invalid-types.json` | Некоректні типи (AT-02) |
| `not-tilo.json`, `corrupted.json` | Не файл застосунку / пошкоджений JSON (ET-12) |

Файли `ai-*.json` мають формат відповіді зовнішнього ШІ (`{"items": [...]}`) і відповідають базі `backup-v1.2.1-synthetic.json`, якщо не зазначено інше. Очікувані результати для кожного сценарію визначають тести відповідних пакетів, а не ці файли.
