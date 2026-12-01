/**
 * Import students from the institute "Student Details" sheet (CSV or XLSX).
 *
 *   npm --workspace=@portal/backend run db:import-students -- "<path to file>" [batchYear]
 *
 * - Login id  = roll number
 * - Password  = <rollNumber>@St
 * - Idempotent: re-running updates existing students (matched by roll number).
 */
import 'dotenv/config';
import { readFileSync } from 'node:fs';
import * as XLSX from 'xlsx';
import { PrismaProvider } from '../src/infrastructure/database/PrismaProvider';
import { PasswordHasher } from '../src/infrastructure/security/PasswordHasher';

type Row = Record<string, string>;

const DEPARTMENTS: Record<string, string> = {
  CSE: 'Computer Science and Engineering',
};

function clean(v: string | undefined): string | null {
  if (v === undefined) return null;
  const s = v.replace(/\s+/g, ' ').trim();
  if (!s || s === '-' || /^n\/?a$/i.test(s)) return null;
  return s;
}

function titleCase(v: string | null): string | null {
  if (!v) return null;
  return v.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
}

function yesNo(v: string | undefined): boolean | null {
  const s = clean(v)?.toLowerCase();
  if (s === 'yes' || s === 'y') return true;
  if (s === 'no' || s === 'n') return false;
  return null;
}

function int(v: string | undefined): number | null {
  const s = clean(v);
  if (!s) return null;
  const n = parseInt(s.replace(/\D/g, ''), 10);
  return Number.isFinite(n) ? n : null;
}

function utcDate(y: number, m: number, d: number): Date | null {
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d ? dt : null;
}

/** Month/day/year — the format the spreadsheet export uses for real date cells. */
function parseMdy(v: string | undefined): Date | null {
  const m = clean(v)?.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  return m ? utcDate(+m[3]!, +m[1]!, +m[2]!) : null;
}

/**
 * DOB is typed by students as DD/MM/YYYY, DD.MM.YYYY or DD-MM-YYYY (Indian convention).
 * Falls back to month-first only when the second part cannot be a month.
 */
function parseDob(v: string | undefined): Date | null {
  const m = clean(v)?.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4}|\d{2})$/);
  if (!m) return null;
  const a = +m[1]!, b = +m[2]!;
  const y = m[3]!.length === 2 ? 2000 + +m[3]! : +m[3]!;
  return b > 12 ? utcDate(y, a, b) : utcDate(y, b, a);
}

function readRows(path: string): Row[] {
  const wb = XLSX.read(readFileSync(path), { type: 'buffer', raw: true });
  const sheet = wb.Sheets[wb.SheetNames[0]!]!;
  const raw = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '', raw: false });
  return raw.map((r) => {
    const out: Row = {};
    for (const [k, v] of Object.entries(r)) {
      out[k.trim().toLowerCase().replace(/[\s_-]+/g, '')] = String(v ?? '');
    }
    return out;
  });
}

async function main() {
  const file = process.argv[2];
  const batchYear = Number(process.argv[3] ?? 2024);
  if (!file) {
    console.error('Usage: tsx prisma/import-students.ts <file.csv|xlsx> [batchYear]');
    process.exit(1);
  }

  const prisma = new PrismaProvider().client;
  const hasher = new PasswordHasher();
  const rows = readRows(file).filter((r) => /^\d+$/.test(clean(r['roll']) ?? ''));
  console.log(`Found ${rows.length} student rows in ${file}`);

  const deptIds = new Map<string, string>();
  const sectionIds = new Map<string, string>();
  const seenEmails = new Map<string, string>();
  let created = 0;
  let updated = 0;
  const problems: string[] = [];
  const warnings: string[] = [];

  for (const r of rows) {
    const roll = clean(r['roll'])!;
    try {
      const name = clean(r['name'])?.replace(/\s*\(ST\s*CHG\)\s*$/i, '');
      const email = clean(r['email'])?.toLowerCase().replace(/\s/g, '');
      if (!name || !email) throw new Error('missing name or email');
      const dup = seenEmails.get(email);
      if (dup) throw new Error(`email ${email} already used by roll ${dup}`);
      seenEmails.set(email, roll);
      if (!/^[^@\s]+@[^@\s]+\.(com|in|org|net|edu|co\.in|ac\.in)$/.test(email)) {
        warnings.push(`${roll}: suspicious email "${email}"`);
      }

      // Department
      const deptCode = (clean(r['departmentname']) ?? 'CSE').toUpperCase();
      let departmentId = deptIds.get(deptCode);
      if (!departmentId) {
        const dept = await prisma.department.upsert({
          where: { code: deptCode },
          update: {},
          create: { code: deptCode, name: DEPARTMENTS[deptCode] ?? deptCode },
        });
        departmentId = dept.id;
        deptIds.set(deptCode, departmentId);
      }

      // Section
      const semester = int(r['semester']) ?? 1;
      const session = clean(r['session']) ?? `${batchYear}-${batchYear + 1}`;
      const sectionName = (clean(r['section']) ?? 'A').toUpperCase();
      const secKey = `${departmentId}|${sectionName}|${session}`;
      let sectionId = sectionIds.get(secKey);
      if (!sectionId) {
        const sec = await prisma.section.upsert({
          where: { departmentId_name_academicYear: { departmentId, name: sectionName, academicYear: session } },
          update: { semester },
          create: { departmentId, name: sectionName, academicYear: session, semester },
        });
        sectionId = sec.id;
        sectionIds.set(secKey, sectionId);
      }

      const dob = parseDob(r['dob']);
      if (clean(r['dob']) && !dob) warnings.push(`${roll}: could not parse DOB "${r['dob']}"`);

      const addressLine1 = clean(r['addressline1']);
      const addressLine2 = clean(r['addressline2']);
      const district = clean(r['district']);
      const pinCode = clean(r['pin']);
      const fatherName = clean(r['fathername']);
      const labGroup = clean(r['group'])?.replace(/\D/g, '') || null;

      const profile = {
        sectionId,
        semester,
        batchYear,
        phone: clean(r['studentphone']),
        dob,
        address: [addressLine1, addressLine2, district, pinCode].filter(Boolean).join(', ') || null,
        guardianName: fatherName,
        guardianRelation: fatherName ? 'Father' : null,
        registrationNumber: clean(r['registrationnumber']) ?? clean(r['registration']),
        collegeEnrollmentNo: clean(r['collegeenrollmentnumber']),
        universityEnrollmentNo: clean(r['universityenrollmentnumber']),
        firstName: titleCase(clean(r['firstname'])),
        middleName: titleCase(clean(r['middlename'])),
        lastName: titleCase(clean(r['lastname'])),
        gender: titleCase(clean(r['gender'])),
        bloodGroup: clean(r['bloodgroup'])?.toUpperCase() ?? null,
        category: (() => {
          const c = clean(r['category']);
          return c && c.toUpperCase() === 'GENERAL' ? 'General' : c?.toUpperCase() ?? null;
        })(),
        labGroup,
        unit: clean(r['unit']),
        programmeLevel: clean(r['programmelevel']),
        programmeName: clean(r['programmename']),
        session,
        academicStartDate: parseMdy(r['academicstartdate']),
        academicEndDate: parseMdy(r['academicenddate']),
        fatherName: titleCase(fatherName),
        fatherOccupation: titleCase(clean(r['fatheroccupation'])),
        motherName: titleCase(clean(r['mothername'])),
        motherOccupation: titleCase(clean(r['motheroccupation'])),
        addressLine1,
        addressLine2,
        district: titleCase(district),
        pinCode,
        entranceName: clean(r['entrancename'])?.toUpperCase() ?? null,
        entranceRank: int(r['entrancerank']),
        entranceRollNumber: clean(r['entrancerollnumber']),
        lateralEntry: yesNo(r['lateralentry?']),
        managementQuota: yesNo(r['managementquota?']),
        lastQualification: titleCase(clean(r['lastqualification'])),
        previousInstitute: clean(r['institutename']),
        passingYear: int(r['passingyear']),
      };

      const passwordHash = await hasher.hash(`${roll}@St`);
      const existing = await prisma.studentProfile.findUnique({ where: { rollNumber: roll } });

      const emailOwner = await prisma.user.findUnique({ where: { email } });
      if (emailOwner && emailOwner.id !== existing?.userId) {
        throw new Error(`email ${email} already belongs to another user`);
      }

      if (existing) {
        await prisma.user.update({
          where: { id: existing.userId },
          data: {
            name,
            email,
            passwordHash,
            departmentId,
            studentProfile: { update: profile },
          },
        });
        updated++;
      } else {
        await prisma.user.create({
          data: {
            name,
            email,
            passwordHash,
            role: 'STUDENT',
            status: 'ACTIVE',
            departmentId,
            studentProfile: { create: { rollNumber: roll, ...profile } },
          },
        });
        created++;
      }
    } catch (err) {
      problems.push(`${roll}: ${(err as Error).message}`);
    }
  }

  console.log(`\nCreated ${created}, updated ${updated}, failed ${problems.length}`);
  if (warnings.length) console.log(`\nWarnings:\n  ${warnings.join('\n  ')}`);
  if (problems.length) console.log(`\nFailed rows:\n  ${problems.join('\n  ')}`);
  await prisma.$disconnect();
  if (problems.length) process.exitCode = 1;
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
