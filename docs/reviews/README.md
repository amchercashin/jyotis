# Обзоры, планы и доказательства

Это снимки внешних и внутренних ревью, а не текущий статус продукта. Актуальное
состояние и доказательная база — [docs/07-release-plan.md](../07-release-plan.md)
и [docs/verification.md](../verification.md).

| Файл | Что это | Дата / база |
| --- | --- | --- |
| [v2.3-integration-report.md](v2.3-integration-report.md) | Отчёт интеграции 2.3: ветки, порядок мержа, ключевые коммиты, врата, ручной smoke, остаточные риски и внешние блокеры. | 14.12.2026 · `integration/v2.3-review` (`8133c51` + W4b) |
| [v2-independent-review.md](v2-independent-review.md) | Независимый обзор v2.2: ручной проход в браузере, проверка формул и кода, 10 главных проблем, план на 2–3 недели. 11 скриншотов — в [assets/v2-independent/](assets/v2-independent/). | 14.12.2026 · `3c3fc51` |
| [v2-remediation-plan.md](v2-remediation-plan.md) | План доработки по итогам обзора и **фактические итоги** W1–W5b: что закрыто, school-допущения и остатки, внешние блокеры. | 14.12.2026 · `3c3fc51` → `integration/v2.3-review` |
| [v01-self-review.md](v01-self-review.md) | Саморевью v0.1: сверка 4 карт и найденные P0/P1/P2. Исторический документ. | 03.12.2026 · `0bdb1a3` |
| [v01-opus-review.md](v01-opus-review.md) | Внешнее техническое и UX-ревью v0.1. Исторический документ. | 03.12.2026 · `0bdb1a3` |

Скриншоты `assets/v2-independent/` показывают состояние **до** исправлений:
это доказательства найденных дефектов, а не обещание, что они уже закрыты.
W1–W5b влиты в `integration/v2.3-review`; врата, ручной smoke и остаточные риски
зафиксированы в [v2.3-integration-report.md](v2.3-integration-report.md) и
[docs/verification.md](../verification.md). Пилот с практиками, JHora-эталон,
юридическая проверка и WTP-интервью остаются внешними блокерами.

## Как ссылаться на находки

В issues и PR указывайте ID из `v2-remediation-plan.md` (например, `C1`, `S2`, `U4`)
или раздел/пункт `v2-independent-review.md`. Это не гарантирует, что пункт уже
исправлен: проверяйте статус в docs/07 и docs/verification.
