/**
 * CSE Semester 5 (ODD, July–December 2026, Academic Year 2026-2027) setup, from the
 * official weekly class schedules CSE_5_A/B/C.pdf, plus the 2027 holiday list.
 *
 *   npm run db:seed-cse5
 *
 * Creates/updates (idempotent, never deletes students):
 *  - Sections A1/A2, B1/B2, C1/C2 → semester 5, academic year 2026-2027 (group 1 / group 2)
 *  - One teacher account per teacher (initials): pdcse@tmsl.com / pdcse@123, covering every
 *    section they teach. Older per-section accounts (pdcsca@gmail.com …) are merged into it.
 *  - One course per subject per section (e.g. PCC-CS502-5A), instructor + lab co-instructors
 *  - Enrolls every student of the section (both groups) in all its courses
 *  - Weekly timetable slots per group
 *  - 2027 holidays (national, West Bengal state, sectional, university)
 */
import 'dotenv/config';
import type { HolidayCategory } from '@prisma/client';
import { PrismaProvider } from '../src/infrastructure/database/PrismaProvider';
import { PasswordHasher } from '../src/infrastructure/security/PasswordHasher';

const ACADEMIC_YEAR = '2026-2027';
const SEMESTER = 5;
const START = new Date('2026-07-15T00:00:00.000Z');
const END = new Date('2026-12-31T00:00:00.000Z');

const THEORY_WEIGHTS = { assignments: 10, quizzes: 10, internal: 10, final: 70 };
const LAB_WEIGHTS = { assignments: 20, quizzes: 0, internal: 40, final: 40 };

const SUBJECTS: Record<string, { name: string; credits: number; lab?: boolean; description: string }> = {
  'ESC-501': { name: 'Software Engineering', credits: 3, description: 'Software process models, requirements, design, testing and project management.' },
  'ESC-591': { name: 'Software Engineering Lab', credits: 2, lab: true, description: 'Hands-on SRS, UML modelling, design and testing exercises.' },
  'HSMC-501': { name: 'Introduction to Industrial Management (Humanities III)', credits: 3, description: 'Industrial organisation, productivity, quality and operations management.' },
  'MC-CS501A': { name: 'Constitution of India', credits: 0, description: 'Mandatory non-credit course on the Constitution of India.' },
  'PCC-CS501': { name: 'Compiler Design', credits: 3, description: 'Lexical analysis, parsing, semantic analysis, code generation and optimisation.' },
  'PCC-CS502': { name: 'Operating Systems', credits: 3, description: 'Processes, scheduling, synchronisation, memory management, file systems.' },
  'PCC-CS503': { name: 'Object Oriented Programming', credits: 3, description: 'Classes, objects, inheritance, polymorphism and OOP design in Java.' },
  'PCC-CS592': { name: 'Operating Systems Lab', credits: 2, lab: true, description: 'Shell programming, process and thread management, IPC and scheduling labs.' },
  'PCC-CS593': { name: 'Object Oriented Programming Lab', credits: 2, lab: true, description: 'Java programming laboratory.' },
  'PEC-IT501B': { name: 'Artificial Intelligence', credits: 3, description: 'Search, knowledge representation, reasoning and introductory machine learning.' },
};

type Day = 'MON' | 'TUE' | 'WED' | 'THU' | 'FRI';
const DAY_NUM: Record<Day, number> = { MON: 1, TUE: 2, WED: 3, THU: 4, FRI: 5 };

/** [day, groups, start, end, subject code, room, teachers] */
type Entry = [Day, Array<1 | 2>, string, string, string, string, string[]];
const B: Array<1 | 2> = [1, 2];

const ROUTINE: Record<'A' | 'B' | 'C', Entry[]> = {
  A: [
    ['MON', B, '09:50', '11:30', 'MC-CS501A', '6004', ['PK']],
    ['MON', B, '11:30', '13:10', 'ESC-501', '5011', ['PD']],
    ['MON', [1], '14:00', '17:20', 'PCC-CS592', 'LAB-8', ['UC', 'AD']],
    ['MON', [2], '14:00', '17:20', 'ESC-591', '13003', ['SUD', 'AP']],
    ['TUE', B, '12:20', '13:10', 'PCC-CS501', '13015', ['NP']],
    ['TUE', B, '13:10', '14:50', 'PCC-CS503', '5011', ['UD']],
    ['TUE', B, '14:50', '17:20', 'HSMC-501', '6011', ['GP']],
    ['WED', B, '10:40', '12:20', 'PCC-CS502', '5011', ['SC']],
    ['WED', B, '12:20', '13:10', 'ESC-501', '5011', ['PD']],
    ['WED', B, '14:00', '14:50', 'PCC-CS503', '6004', ['UD']],
    ['WED', B, '14:50', '16:30', 'PEC-IT501B', '6016', ['SUD']],
    ['THU', [1], '09:50', '13:10', 'PCC-CS593', '6018', ['UD', 'TD']],
    ['THU', [2], '09:50', '13:10', 'PCC-CS592', 'LAB-8', ['UC', 'AD']],
    ['THU', B, '14:00', '15:40', 'PCC-CS501', '6004', ['NP']],
    ['THU', B, '15:40', '16:30', 'PCC-CS502', '6012', ['SC']],
    ['FRI', [1], '09:50', '13:10', 'ESC-591', 'LAB-5', ['SUD', 'AP']],
    ['FRI', [2], '09:50', '13:10', 'PCC-CS593', '6018', ['UD', 'TD']],
    ['FRI', B, '13:10', '14:00', 'PEC-IT501B', '6011', ['SUD']],
  ],
  B: [
    ['MON', [1], '09:50', '13:10', 'PCC-CS592', 'LAB-8', ['MKN', 'DP']],
    ['MON', [2], '09:50', '13:10', 'ESC-591', 'LAB-9', ['AP', 'PD', 'SA']],
    ['MON', B, '14:50', '17:20', 'HSMC-501', '6004', ['GP']],
    ['TUE', B, '10:40', '11:30', 'PCC-CS501', '5011', ['NP']],
    ['TUE', B, '11:30', '13:10', 'ESC-501', '5011', ['PD']],
    ['TUE', B, '14:00', '14:50', 'PEC-IT501B', '6016', ['NC']],
    ['WED', B, '10:40', '11:30', 'PCC-CS502', '6016', ['MKN']],
    ['WED', B, '11:30', '13:10', 'PEC-IT501B', '6016', ['NC']],
    ['WED', [1], '14:00', '17:20', 'PCC-CS593', '6018', ['AC', 'KM']],
    ['WED', [2], '14:00', '17:20', 'PCC-CS592', 'LAB-8', ['MKN', 'DP']],
    ['THU', B, '09:50', '11:30', 'PCC-CS501', '6016', ['NP']],
    ['THU', B, '11:30', '13:10', 'PCC-CS502', '6012', ['MKN']],
    ['THU', B, '14:00', '14:50', 'ESC-501', '5011', ['PD']],
    ['THU', B, '14:50', '15:40', 'PCC-CS503', '5011', ['AC']],
    ['FRI', B, '09:50', '11:30', 'MC-CS501A', '6004', ['PK']],
    ['FRI', B, '11:30', '13:10', 'PCC-CS503', '5011', ['AC']],
    ['FRI', [1], '14:00', '17:20', 'ESC-591', 'LAB-9', ['AP', 'MT', 'PD']],
    ['FRI', [2], '14:00', '17:20', 'PCC-CS593', '6018', ['AC', 'KM']],
  ],
  C: [
    ['MON', B, '10:40', '11:30', 'PCC-CS501', '6016', ['NP']],
    ['MON', B, '11:30', '13:10', 'PEC-IT501B', '6012', ['NC']],
    ['MON', B, '14:00', '15:40', 'PCC-CS503', '5011', ['UD']],
    ['TUE', B, '11:30', '13:10', 'PCC-CS502', '6016', ['MKN']],
    ['TUE', [1], '14:00', '17:20', 'ESC-591', 'LAB-9', ['AP', 'MT', 'PD']],
    ['TUE', [2], '14:00', '17:20', 'PCC-CS592', 'LAB-8', ['MKN', 'DP']],
    ['WED', [1], '09:50', '13:10', 'PCC-CS593', '6018', ['UD', 'KM']],
    ['WED', [2], '09:50', '13:10', 'ESC-591', 'LAB-9', ['AP', 'PD', 'MT']],
    ['WED', B, '14:00', '14:50', 'ESC-501', '5011', ['PD']],
    ['WED', B, '14:50', '15:40', 'PCC-CS503', '6004', ['UD']],
    ['THU', B, '09:50', '11:30', 'MC-CS501A', '6004', ['PK']],
    ['THU', B, '11:30', '13:10', 'ESC-501', '5011', ['PD']],
    ['THU', [1], '14:00', '17:20', 'PCC-CS592', 'LAB-8', ['MKN', 'DP']],
    ['THU', [2], '14:00', '17:20', 'PCC-CS593', '6018', ['UD', 'KM']],
    ['FRI', B, '10:40', '11:30', 'PCC-CS502', '6016', ['MKN']],
    ['FRI', B, '11:30', '13:10', 'PCC-CS501', '6011', ['NP']],
    ['FRI', B, '14:00', '14:50', 'PEC-IT501B', '5011', ['NC']],
    ['FRI', B, '14:50', '17:20', 'HSMC-501', '6004', ['GP']],
  ],
};

/* ---------------------------------------------------------------- holidays 2027 */
// Sources: DoPT OM 12/2/2023-JCA dt 16.07.2026 (central gazetted holidays) and
// Govt. of West Bengal Finance Dept. order No. 4418-F(P2) dt 03.12.2026, which MAKAUT follows,
// plus the university's own extra holiday (Maulana Abul Kalam Azad's birthday).
type H = [string, string, HolidayCategory, string?];
const HOLIDAYS_2027: H[] = [
  // National (Central Government gazetted holidays)
  ['2027-01-26', 'Republic Day', 'NATIONAL'],
  ['2027-03-10', 'Id-ul-Fitr', 'NATIONAL', 'Date may change with the sighting of the moon'],
  ['2027-03-23', 'Holi', 'NATIONAL', 'Day after Doljatra'],
  ['2027-03-26', 'Good Friday', 'NATIONAL'],
  ['2027-04-15', 'Ram Navami', 'NATIONAL'],
  ['2027-04-19', 'Mahavir Jayanti', 'NATIONAL'],
  ['2027-05-17', 'Id-ul-Zuha (Bakrid)', 'NATIONAL', 'Date may change with the sighting of the moon'],
  ['2027-05-20', 'Buddha Purnima', 'NATIONAL', 'Also the Birthday of Pandit Raghunath Murmu'],
  ['2027-06-16', 'Muharram', 'NATIONAL', 'Date may change with the sighting of the moon'],
  ['2027-08-15', 'Independence Day', 'NATIONAL'],
  ['2027-08-15', "Milad-un-Nabi (Prophet Mohammad's Birthday)", 'NATIONAL'],
  ['2027-08-25', 'Janmashtami', 'NATIONAL'],
  ['2027-10-02', "Mahatma Gandhi's Birthday", 'NATIONAL'],
  ['2027-10-09', 'Dussehra (Vijaya Dashami)', 'NATIONAL'],
  ['2027-10-29', 'Diwali (Deepavali)', 'NATIONAL', 'Also the additional day for Kali Puja in West Bengal'],
  ['2027-11-14', "Guru Nanak's Birthday", 'NATIONAL', "Also Parshwanath's Rathajatra"],
  ['2027-12-25', 'Christmas Day', 'NATIONAL'],
  // West Bengal state holidays (List I, NI Act)
  ['2027-01-01', "New Year's Day", 'STATE'],
  ['2027-01-12', 'Birthday of Swami Vivekananda', 'STATE'],
  ['2027-01-23', "Netaji's Birthday", 'STATE'],
  ['2027-02-11', 'Saraswati Puja (Sree Panchami)', 'STATE'],
  ['2027-03-22', 'Doljatra', 'STATE'],
  ['2027-04-14', 'Birthday of Dr. B. R. Ambedkar', 'STATE'],
  ['2027-04-15', "Bengali New Year's Day (Nababarsha)", 'STATE'],
  ['2027-05-01', 'May Day', 'STATE'],
  ['2027-07-06', 'Birthday of Dr. Syama Prasad Mookerjee', 'STATE'],
  ['2027-09-29', 'Mahalaya', 'STATE'],
  ['2027-10-06', 'Durga Puja, Maha Saptami', 'STATE'],
  ['2027-10-07', 'Durga Puja, Maha Astami', 'STATE'],
  ['2027-10-08', 'Durga Puja, Maha Nabami', 'STATE'],
  ['2027-10-15', 'Lakshmi Puja', 'STATE'],
  ['2027-10-28', 'Kali Puja', 'STATE'],
  ['2027-11-04', 'Chhat Puja', 'STATE'],
  // West Bengal state holidays (List II, State Government order)
  ['2027-02-20', 'Birthday of Bir Chilarai', 'STATE', 'North Bengal districts only'],
  ['2027-03-06', 'Shivaratri', 'STATE'],
  ['2027-07-05', 'Rathayatra', 'STATE'],
  ['2027-07-13', 'Birthday of Poet Bhanu Bhakt', 'STATE', 'Darjeeling and Kalimpong districts only'],
  ['2027-08-17', 'Rakhi Bandhan', 'STATE', 'Also Maa Manasa Puja (Bankura and Purulia)'],
  ['2027-09-17', 'Viswakarma Puja', 'STATE'],
  ['2027-10-05', 'Durga Puja, Maha Shashthi', 'STATE'],
  ['2027-10-11', 'Additional Day for Durga Puja', 'STATE'],
  ['2027-11-05', 'Additional Day for Chhat Puja', 'STATE'],
  ['2027-11-15', 'Birthday of Birsa Munda', 'STATE'],
  // West Bengal holidays that fall on a Sunday
  ['2027-01-24', 'Shab-e-Barat', 'STATE', 'Falls on a Sunday'],
  ['2027-02-14', 'Birthday of Thakur Panchanan Barma', 'STATE', 'Falls on a Sunday'],
  ['2027-04-04', 'Birthday of Shri Shri Harichand Thakur', 'STATE', 'Falls on a Sunday'],
  ['2027-05-09', 'Birthday of Rabindranath Tagore', 'STATE', 'Falls on a Sunday'],
  ['2027-08-15', 'Fateha-Dwaz-Daham', 'STATE', 'Falls on a Sunday'],
  ['2027-10-10', 'Durga Puja, Dasami', 'STATE', 'Falls on a Sunday'],
  ['2027-10-31', 'Bhratridwitiya', 'STATE', 'Falls on a Sunday'],
  // Sectional holidays
  ['2027-01-15', "Prakash Purab of Guru Gobind Singh Ji", 'SECTIONAL', 'For Sikh students and staff'],
  ['2027-02-20', 'Birthday of Guru Rabidas', 'SECTIONAL', 'For followers of Guru Rabidas'],
  ['2027-03-27', 'Easter Saturday', 'SECTIONAL', 'For Christians only'],
  ['2027-06-30', 'Hul Diwas', 'SECTIONAL', 'For Adibasi / Santhal students and staff'],
  // University (MAKAUT) extra holiday
  ['2027-11-11', 'Birthday of Maulana Abul Kalam Azad', 'UNIVERSITY', 'MAKAUT university holiday'],
];

async function main() {
  const prisma = new PrismaProvider().client;
  const hasher = new PasswordHasher();

  const dept = await prisma.department.upsert({
    where: { code: 'CSE' },
    update: { name: 'Computer Science and Engineering' },
    create: { code: 'CSE', name: 'Computer Science and Engineering' },
  });

  // Sections: A1 = Sec A group 1, A2 = Sec A group 2, ...
  const sectionId: Record<string, string> = {};
  for (const sec of ['A', 'B', 'C'] as const) {
    for (const g of [1, 2]) {
      const name = `${sec}${g}`;
      const existing = await prisma.section.findFirst({ where: { departmentId: dept.id, name } });
      const s = existing
        ? await prisma.section.update({ where: { id: existing.id }, data: { semester: SEMESTER, academicYear: ACADEMIC_YEAR } })
        : await prisma.section.create({ data: { departmentId: dept.id, name, semester: SEMESTER, academicYear: ACADEMIC_YEAR } });
      sectionId[name] = s.id;
    }
  }
  await prisma.studentProfile.updateMany({
    where: { sectionId: { in: Object.values(sectionId) } },
    data: { semester: SEMESTER, session: ACADEMIC_YEAR },
  });
  console.log('Sections ready: A1 A2 B1 B2 C1 C2 (semester 5, 2026-2027)');

  // Teachers: one account per initials (shared across sections A/B/C)
  const teacherId: Record<string, string> = {};
  const credentials: string[] = [];
  const allInitials = [...new Set(Object.values(ROUTINE).flatMap((entries) => entries.flatMap((e) => e[6])))].sort();
  for (const ini of allInitials) {
    const handle = `${ini.toLowerCase()}cse`;
    const email = `${handle}@tmsl.com`;
    const password = `${handle}@123`;
    const passwordHash = await hasher.hash(password);
    const user = await prisma.user.upsert({
      where: { email },
      update: { passwordHash, role: 'INSTRUCTOR', status: 'ACTIVE', departmentId: dept.id, name: `${ini} (CSE)` },
      create: { email, passwordHash, name: `${ini} (CSE)`, role: 'INSTRUCTOR', status: 'ACTIVE', departmentId: dept.id },
    });
    for (const sec of Object.keys(ROUTINE)) teacherId[`${ini}|${sec}`] = user.id;
    const sections = Object.entries(ROUTINE)
      .filter(([, entries]) => entries.some((e) => e[6].includes(ini)))
      .map(([sec]) => `5${sec}`)
      .join(', ');
    credentials.push(`${email.padEnd(20)} ${password.padEnd(12)} ${sections}`);
  }
  console.log(`Teacher accounts ready: ${credentials.length}`);

  // Courses per section
  let courseCount = 0;
  let enrollCount = 0;
  let slotCount = 0;
  for (const [sec, entries] of Object.entries(ROUTINE) as Array<['A' | 'B' | 'C', Entry[]]>) {
    const studentIds = (
      await prisma.studentProfile.findMany({
        where: { sectionId: { in: [sectionId[`${sec}1`]!, sectionId[`${sec}2`]!] } },
        select: { userId: true },
      })
    ).map((s) => s.userId);

    const codes = [...new Set(entries.map((e) => e[4]))];
    const courseIdByCode: Record<string, string> = {};
    for (const code of codes) {
      const subj = SUBJECTS[code]!;
      // Teachers in routine order: first listed leads, the rest co-teach (labs)
      const teachers = [...new Set(entries.filter((e) => e[4] === code).flatMap((e) => e[6]))];
      const lead = teacherId[`${teachers[0]}|${sec}`]!;
      const co = teachers.slice(1).map((t) => ({ id: teacherId[`${t}|${sec}`]! }));
      const data = {
        name: subj.name,
        description: `${subj.description} CSE Semester 5, Section ${sec}.`,
        credits: subj.credits,
        semester: SEMESTER,
        academicYear: ACADEMIC_YEAR,
        departmentId: dept.id,
        instructorId: lead,
        isOpenForEnrollment: false,
        startDate: START,
        endDate: END,
        gradingWeights: subj.lab ? LAB_WEIGHTS : THEORY_WEIGHTS,
      };
      const course = await prisma.course.upsert({
        where: { code: `${code}-5${sec}` },
        update: { ...data, coInstructors: { set: co } },
        create: { code: `${code}-5${sec}`, ...data, coInstructors: { connect: co } },
      });
      courseIdByCode[code] = course.id;
      courseCount++;

      const res = await prisma.enrollment.createMany({
        data: studentIds.map((studentId) => ({ studentId, courseId: course.id })),
        skipDuplicates: true,
      });
      enrollCount += res.count;
    }

    // Timetable: replace this section's slots with the routine
    const groupSections = [sectionId[`${sec}1`]!, sectionId[`${sec}2`]!];
    await prisma.timetableSlot.deleteMany({ where: { sectionId: { in: groupSections } } });
    const slots = entries.flatMap(([day, groups, start, end, code, room]) =>
      groups.map((g) => ({
        sectionId: sectionId[`${sec}${g}`]!,
        courseId: courseIdByCode[code]!,
        dayOfWeek: DAY_NUM[day],
        startTime: start,
        endTime: end,
        room: /^\d+$/.test(room) ? `Room ${room}` : room,
      })),
    );
    slotCount += (await prisma.timetableSlot.createMany({ data: slots })).count;
  }
  console.log(`Courses: ${courseCount}, new enrollments: ${enrollCount}, timetable slots: ${slotCount}`);

  // Merge the old per-section accounts (pdcsca@gmail.com …) into the new ones, then remove them.
  // Courses were already reassigned above; move anything else they own so nothing is lost.
  const oldAccounts = await prisma.user.findMany({
    where: { role: 'INSTRUCTOR', email: { endsWith: '@gmail.com' } },
    select: { id: true, email: true },
  });
  let merged = 0;
  for (const old of oldAccounts) {
    const m = old.email.match(/^([a-z]+)csc[abc]@gmail\.com$/);
    const target = m ? teacherId[`${m[1]!.toUpperCase()}|A`] : undefined;
    if (!target) continue;
    await prisma.$transaction(
      async (tx) => {
        await tx.course.updateMany({ where: { instructorId: old.id }, data: { instructorId: target } });
        const coCourses = await tx.course.findMany({ where: { coInstructors: { some: { id: old.id } } }, select: { id: true } });
        for (const c of coCourses) {
          await tx.course.update({
            where: { id: c.id },
            data: { coInstructors: { disconnect: { id: old.id }, connect: { id: target } } },
          });
        }
        await tx.material.updateMany({ where: { uploadedById: old.id }, data: { uploadedById: target } });
        await tx.submission.updateMany({ where: { gradedById: old.id }, data: { gradedById: target } });
        await tx.attendance.updateMany({ where: { markedById: old.id }, data: { markedById: target } });
        await tx.announcement.updateMany({ where: { authorId: old.id }, data: { authorId: target } });
        await tx.notification.updateMany({ where: { userId: old.id }, data: { userId: target } });
        await tx.auditLog.updateMany({ where: { actorId: old.id }, data: { actorId: target } });
        await tx.user.delete({ where: { id: old.id } });
      },
      { maxWait: 10_000, timeout: 30_000 },
    );
    merged++;
  }
  if (merged) console.log(`Merged ${merged} old per-section teacher accounts into the new logins`);

  // Holidays 2027
  let hCount = 0;
  for (const [d, name, category, description] of HOLIDAYS_2027) {
    const date = new Date(`${d}T00:00:00.000Z`);
    await prisma.holiday.upsert({
      where: { date_name: { date, name } },
      update: { category, description: description ?? null, year: 2027 },
      create: { date, name, category, description: description ?? null, year: 2027 },
    });
    hCount++;
  }
  console.log(`Holidays 2027: ${hCount}`);

  console.log('\nTeacher logins (email / password):');
  console.log(credentials.map((c) => `  ${c}`).join('\n'));
  await prisma.$disconnect();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
