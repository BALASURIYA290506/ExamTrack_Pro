import json
import re
import os

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
PROJECT_DIR = os.path.dirname(SCRIPT_DIR)
PRACTICAL_JSON_PATH = os.path.join(PROJECT_DIR, 'src', 'data', 'students_practical.json')
THEORY_JSON_PATH = os.path.join(PROJECT_DIR, 'src', 'data', 'students_theory.json')

with open(PRACTICAL_JSON_PATH, encoding='utf-8') as f:
    prac = json.load(f)

with open(THEORY_JSON_PATH, encoding='utf-8') as f:
    theory = json.load(f)

print('1. Practical JSON exists: True, length =', len(prac))
print('2. Theory JSON exists: True, length =', len(theory))
print('3. Practical == 8,053:', len(prac) == 8053)
print('4. Theory == 12,376:', len(theory) == 12376)

required_keys = ['Student Name', 'Register Number', 'Date', 'Slot', 'Category', 'Subject Code', 'Subject Name', 'Room / Hall']

date_pattern = re.compile(r'^\d{2}\.\d{2}\.\d{4}$')
valid_slots = {'FN', 'AN'}

# Validate Practical
prac_errors = []
for idx, r in enumerate(prac):
    for k in required_keys:
        if k not in r:
            prac_errors.append(f"Practical {idx} missing {k}")
    if r.get('Category') != 'Practical':
        prac_errors.append(f"Practical {idx} invalid category: {r.get('Category')}")
    if r.get('Slot') not in valid_slots:
        prac_errors.append(f"Practical {idx} invalid slot: {r.get('Slot')}")
    if not date_pattern.match(r.get('Date', '')):
        prac_errors.append(f"Practical {idx} invalid date: {r.get('Date')}")
    if '.' in str(r.get('Register Number', '')):
        prac_errors.append(f"Practical {idx} decimal in reg: {r.get('Register Number')}")
    if not r.get('Room / Hall'):
        prac_errors.append(f"Practical {idx} empty Room/Hall: {r}")

# Validate Theory
theory_errors = []
for idx, r in enumerate(theory):
    for k in required_keys:
        if k not in r:
            theory_errors.append(f"Theory {idx} missing {k}")
    if r.get('Category') != 'Theory':
        theory_errors.append(f"Theory {idx} invalid category: {r.get('Category')}")
    if r.get('Room / Hall') != 'TBA':
        theory_errors.append(f"Theory {idx} room not TBA: {r.get('Room / Hall')}")
    if r.get('Slot') not in valid_slots:
        theory_errors.append(f"Theory {idx} invalid slot: {r.get('Slot')}")
    if not date_pattern.match(r.get('Date', '')):
        theory_errors.append(f"Theory {idx} invalid date: {r.get('Date')}")
    if '.' in str(r.get('Register Number', '')):
        theory_errors.append(f"Theory {idx} decimal in reg: {r.get('Register Number')}")

print('5-12 Practical errors count:', len(prac_errors))
if prac_errors:
    print('Sample practical errors:', prac_errors[:5])

print('5-12 Theory errors count:', len(theory_errors))
if theory_errors:
    print('Sample theory errors:', theory_errors[:5])

# Check student distributions
p_regs = set(r['Register Number'] for r in prac)
t_regs = set(r['Register Number'] for r in theory)
both_regs = p_regs.intersection(t_regs)
p_only = p_regs - t_regs
t_only = t_regs - p_regs

print(f'Total unique students in practical: {len(p_regs)}')
print(f'Total unique students in theory: {len(t_regs)}')
print(f'Students with both: {len(both_regs)}, sample: {list(both_regs)[:3]}')
print(f'Students with practical only: {len(p_only)}, sample: {list(p_only)[:3]}')
print(f'Students with theory only: {len(t_only)}, sample: {list(t_only)[:3]}')
