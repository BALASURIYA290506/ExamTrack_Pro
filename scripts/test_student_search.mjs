import { getStudentsSearchIndex } from '../src/utils/studentDataService.js';

// Helper for date conversion: DD.MM.YYYY to YYYY-MM-DD
const convertDate = (dateStr) => {
  if (!dateStr) return null;
  const parts = String(dateStr).trim().split('.');
  if (parts.length === 3) {
    const day = parts[0].padStart(2, '0');
    const month = parts[1].padStart(2, '0');
    const year = parts[2];
    return `${year}-${month}-${day}`;
  }
  return dateStr;
};

const normalizeSession = (slot) => {
  if (!slot) return '';
  const upper = String(slot).toUpperCase().replace(/\./g, '').trim();
  if (upper === 'FN' || upper === 'F N' || upper === 'FORENOON') return 'FN';
  if (upper === 'AN' || upper === 'A N' || upper === 'AFTERNOON') return 'AN';
  return upper;
};

async function test() {
  console.log('Building/retrieving index...');
  const t0 = performance.now();
  const searchIndex = await getStudentsSearchIndex();
  const t1 = performance.now();
  console.log(`Index built in ${(t1 - t0).toFixed(2)}ms. Total keys: ${searchIndex.size}`);

  const simulateSearch = (regNo) => {
    const searchValue = String(regNo || '').trim().toLowerCase();
    const filtered = searchIndex.get(searchValue) || [];
    
    const mapped = filtered.map(student => {
      const studentRegNumber = String(student['Register Number'] || '').trim();
      const slot = student['Slot'] || '';
      const dateStr = student['Date'] || '';
      const sessionNormalized = normalizeSession(slot);
      const formattedDate = convertDate(dateStr);
      return {
        studentName: student['Student Name'],
        registerNumber: studentRegNumber,
        date: formattedDate,
        originalDate: formattedDate,
        session: sessionNormalized,
        category: student['Category'],
        subjectCode: student['Subject Code'],
        subjectName: student['Subject Name'],
        roomHall: student['Room / Hall']
      };
    });

    return mapped.sort((a, b) => {
      const dateA = a.date ? new Date(a.date).getTime() : 0;
      const dateB = b.date ? new Date(b.date).getTime() : 0;
      if (dateA !== dateB) return dateA - dateB;
      if (a.session === 'FN' && b.session === 'AN') return -1;
      if (a.session === 'AN' && b.session === 'FN') return 1;
      return 0;
    });
  };

  // Test Theory only: 212225040476
  const theoryOnly = simulateSearch('212225040476');
  console.log(`\nTheory-only student (212225040476): ${theoryOnly.length} exams`);
  console.log('Categories:', [...new Set(theoryOnly.map(e => e.category))]);
  console.log('Rooms:', [...new Set(theoryOnly.map(e => e.roomHall))]);
  console.log('Sample exam:', theoryOnly[0]);

  // Test Practical only: 212223050011
  const practicalOnly = simulateSearch('212223050011');
  console.log(`\nPractical-only student (212223050011): ${practicalOnly.length} exams`);
  console.log('Categories:', [...new Set(practicalOnly.map(e => e.category))]);
  console.log('Rooms:', [...new Set(practicalOnly.map(e => e.roomHall))]);
  console.log('Sample exam:', practicalOnly[0]);

  // Test Both: 212224220107
  const both = simulateSearch('212224220107');
  console.log(`\nBoth Theory & Practical student (212224220107): ${both.length} exams`);
  console.log('Categories:', [...new Set(both.map(e => e.category))]);
  console.log('Schedule dates & sessions:');
  both.forEach(e => console.log(`  ${e.date} [${e.session}] - ${e.category} - ${e.subjectCode} - ${e.subjectName} (${e.roomHall})`));

  // Check sorting
  for (let i = 1; i < both.length; i++) {
    const prev = both[i-1];
    const curr = both[i];
    const prevTime = new Date(prev.date).getTime();
    const currTime = new Date(curr.date).getTime();
    if (prevTime > currTime) {
      throw new Error(`Sorting error: ${prev.date} before ${curr.date}`);
    }
    if (prevTime === currTime && prev.session === 'AN' && curr.session === 'FN') {
      throw new Error(`Session sorting error: ${prev.session} before ${curr.session}`);
    }
  }
  console.log('\nSorting verification passed!');
}

test().catch(err => {
  console.error(err);
  process.exit(1);
});
