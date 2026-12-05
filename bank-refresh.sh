#!/bin/bash
# Pull the live question bank into the tree. Run this before a release build.
set -e
cd "$(dirname "$0")"
U=https://elbotsh-instinct.github.io/family-quiz-bank/bank.json
curl -sS -o bank.json.new "$U"
python3 - <<'PYB'
import json
old=json.load(open('bank.json',encoding='utf-8')); new=json.load(open('bank.json.new',encoding='utf-8'))
def n(b): return sum(len(c[k]) for c in b['cats'] for k in ('easy','medium','hard') if k in c)
print('bank', old.get('version'), '->', new.get('version'), '| questions', n(old), '->', n(new))
PYB
mv bank.json.new bank.json
