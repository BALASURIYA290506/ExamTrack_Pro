import os
import json
import openpyxl

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
PROJECT_DIR = os.path.dirname(SCRIPT_DIR)
XLSX_PATH = os.path.join(PROJECT_DIR, 'Updated Proforma & Timetable.xlsx')
PRACTICAL_JSON_PATH = os.path.join(PROJECT_DIR, 'src', 'data', 'students_practical.json')
THEORY_JSON_PATH = os.path.join(PROJECT_DIR, 'src', 'data', 'students_theory.json')

def clean_reg_no(reg):
    if reg is None:
        return ''
    if isinstance(reg, float):
        if reg.is_integer():
            return str(int(reg))
        return str(reg).strip()
    if isinstance(reg, int):
        return str(reg)
    return str(reg).strip()

def clean_location(loc):
    if loc is None:
        return ''
    if isinstance(loc, float):
        if loc.is_integer():
            return str(int(loc))
        return str(loc).strip()
    if isinstance(loc, int):
        return str(loc)
    return str(loc).strip()

def process_practical(wb):
    sheet_name = 'UPDATED-PRATICAL-EXTERNAL'
    ws = wb[sheet_name]
    records = []
    skipped = 0

    for i, row in enumerate(ws.iter_rows(values_only=True)):
        if i == 0:
            # Header
            continue
        if all(cell is None for cell in row):
            skipped += 1
            continue

        reg, name, dt, sess, subj_code, blended, subj_name, loc = row[:8]

        if reg is None or str(reg).strip() == '':
            skipped += 1
            continue

        record = {
            "Student Name": str(name).strip() if name is not None else '',
            "Register Number": clean_reg_no(reg),
            "Date": str(dt).strip() if dt is not None else '',
            "Slot": str(sess).strip() if sess is not None else '',
            "Category": "Practical",
            "Subject Code": str(subj_code).strip() if subj_code is not None else '',
            "Subject Name": str(subj_name).strip() if subj_name is not None else '',
            "Room / Hall": clean_location(loc)
        }
        records.append(record)

    return records, skipped

def process_theory(wb):
    sheet_name = 'Theory-External'
    ws = wb[sheet_name]
    records = []
    skipped = 0

    for i, row in enumerate(ws.iter_rows(values_only=True)):
        if i == 0:
            # Header
            continue
        if all(cell is None for cell in row):
            skipped += 1
            continue

        reg, name, subj_code, subj_name, dt, sess, dept = row[:7]

        if reg is None or str(reg).strip() == '':
            skipped += 1
            continue

        record = {
            "Student Name": str(name).strip() if name is not None else '',
            "Register Number": clean_reg_no(reg),
            "Date": str(dt).strip() if dt is not None else '',
            "Slot": str(sess).strip() if sess is not None else '',
            "Category": "Theory",
            "Subject Code": str(subj_code).strip() if subj_code is not None else '',
            "Subject Name": str(subj_name).strip() if subj_name is not None else '',
            "Room / Hall": "TBA"
        }
        records.append(record)

    return records, skipped

def main():
    print(f"Loading workbook from {XLSX_PATH}...")
    wb = openpyxl.load_workbook(XLSX_PATH, read_only=True, data_only=True)
    print(f"Sheet names in workbook: {wb.sheetnames}")

    # Process Practical
    print("Processing UPDATED-PRATICAL-EXTERNAL...")
    practical_records, p_skipped = process_practical(wb)
    print(f"Loaded {len(practical_records)} practical records (skipped {p_skipped})")

    # Process Theory
    print("Processing Theory-External...")
    theory_records, t_skipped = process_theory(wb)
    print(f"Loaded {len(theory_records)} theory records (skipped {t_skipped})")

    # Save JSON files
    os.makedirs(os.path.dirname(PRACTICAL_JSON_PATH), exist_ok=True)

    print(f"Saving {PRACTICAL_JSON_PATH}...")
    with open(PRACTICAL_JSON_PATH, 'w', encoding='utf-8') as f:
        json.dump(practical_records, f, indent=2, ensure_ascii=False)

    print(f"Saving {THEORY_JSON_PATH}...")
    with open(THEORY_JSON_PATH, 'w', encoding='utf-8') as f:
        json.dump(theory_records, f, indent=2, ensure_ascii=False)

    print("Generation complete!")
    print(f"Practical records: {len(practical_records)}")
    print(f"Theory records:    {len(theory_records)}")
    print(f"Total records:     {len(practical_records) + len(theory_records)}")

if __name__ == '__main__':
    main()
