#!/usr/bin/env bash
# Готує zip зі збіркою для ТЕСТОВОГО середовища (Cloudflare Pages Direct Upload).
# Використання: tests/make-test-bundle.sh <git-ref> [файл.zip]
# Приклад:      tests/make-test-bundle.sh main /tmp/tilo-test-v1.2.1.zip
# До архіву потрапляють лише файли застосунку (без docs, tests, .git, package.json).
# Тестову збірку ніколи не розгортати під ellaellaell.github.io. Лише синтетичні дані.
set -euo pipefail
ref="${1:?вкажи git-ref (гілка, тег або коміт)}"
out="${2:-tilo-test-$(git rev-parse --short "$ref").zip}"
git archive --format=zip -o "$out" "$ref" index.html styles.css manifest.json sw.js js icons
echo "Створено: $out"
echo "Коміт: $(git rev-parse "$ref")"
echo "VERSION у sw.js: $(git show "$ref:sw.js" | sed -n "s/^const VERSION = '\(.*\)';.*/\1/p")"
unzip -Z1 "$out" | grep -v "/$" | sort
