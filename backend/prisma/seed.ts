import 'dotenv/config';
import crypto from 'node:crypto';
import { faker } from '@faker-js/faker';
import { GradingPolicy, ReceiptNumberGenerator } from '@portal/shared';
import { PrismaProvider } from '../src/infrastructure/database/PrismaProvider';
import { PdfService } from '../src/infrastructure/pdf/PdfService';
import { PasswordHasher } from '../src/infrastructure/security/PasswordHasher';
import { LocalStorageProvider } from '../src/infrastructure/storage/LocalStorageProvider';

faker.seed(2026);

const INDIAN_FIRST_NAMES = [
  'Aarav', 'Vivaan', 'Aditya', 'Vihaan', 'Arjun', 'Sai', 'Reyansh', 'Ayaan', 'Krishna', 'Ishaan',
  'Ananya', 'Diya', 'Saanvi', 'Aadhya', 'Kiara', 'Myra', 'Pari', 'Navya', 'Riya', 'Kavya',
  'Rohan', 'Siddharth', 'Karan', 'Nikhil', 'Pranav', 'Meera', 'Neha', 'Pooja', 'Shruti', 'Tanvi',
];

const INDIAN_LAST_NAMES = [
  'Sharma', 'Verma', 'Patel', 'Reddy', 'Nair', 'Iyer', 'Kulkarni', 'Joshi', 'Gupta', 'Mehta',
  'Deshmukh', 'Bhat', 'Chatterjee', 'Banerjee', 'Kaur', 'Singh', 'Rao', 'Menon', 'Pillai', 'Das',
];

function indianName(idx: number): string {
  const first = INDIAN_FIRST_NAMES[idx % INDIAN_FIRST_NAMES.length]!;
  const last = INDIAN_LAST_NAMES[(idx * 3) % INDIAN_LAST_NAMES.length]!;
  return `${first} ${last}`;
}

async function main() {
  const prismaProvider = new PrismaProvider();
  const prisma = prismaProvider.client;
  const hasher = new PasswordHasher();
  const pdfService = new PdfService();
  const storage = new LocalStorageProvider(process.env.UPLOAD_DIR || './uploads');

  console.log('Resetting existing data...');
  await prisma.auditLog.deleteMany();
  await prisma.notification.deleteMany();
  await prisma.announcement.deleteMany();
  await prisma.payment.deleteMany();
  await prisma.webhookEvent.deleteMany();
  await prisma.feeInvoice.deleteMany();
  await prisma.feeStructure.deleteMany();
  await prisma.receiptCounter.deleteMany();
  await prisma.examSchedule.deleteMany();
  await prisma.timetableSlot.deleteMany();
  await prisma.courseResult.deleteMany();
  await prisma.grade.deleteMany();
  await prisma.assessment.deleteMany();
  await prisma.attendance.deleteMany();
  await prisma.quizAttempt.deleteMany();
  await prisma.question.deleteMany();
  await prisma.quiz.deleteMany();
  await prisma.submission.deleteMany();
  await prisma.assignment.deleteMany();
  await prisma.material.deleteMany();
  await prisma.enrollment.deleteMany();
  await prisma.course.deleteMany();
  await prisma.studentProfile.deleteMany();
  await prisma.passwordResetToken.deleteMany();
  await prisma.refreshToken.deleteMany();
  await prisma.user.deleteMany();
  await prisma.section.deleteMany();
  await prisma.department.deleteMany();
  console.log('Data cleared. Seeding departments, sections, and users...');

  const passwordHash = await hasher.hash('Password@123');
  const now = new Date();
  const year = now.getUTCFullYear();

  // 1. Departments
  const csDept = await prisma.department.create({
    data: { name: 'Computer Science', code: 'CS' },
  });
  const cmDept = await prisma.department.create({
    data: { name: 'Commerce', code: 'CM' },
  });

  // 2. Sections (2 per department)
  const csA = await prisma.section.create({
    data: { name: 'CS-A', departmentId: csDept.id, semester: 3, academicYear: '2026-27' },
  });
  const csB = await prisma.section.create({
    data: { name: 'CS-B', departmentId: csDept.id, semester: 3, academicYear: '2026-27' },
  });
  const cmA = await prisma.section.create({
    data: { name: 'CM-A', departmentId: cmDept.id, semester: 3, academicYear: '2026-27' },
  });
  const cmB = await prisma.section.create({
    data: { name: 'CM-B', departmentId: cmDept.id, semester: 3, academicYear: '2026-27' },
  });

  // 3. Admin & Instructors
  const admin = await prisma.user.create({
    data: {
      name: 'Dr. Vikramaditya Rao',
      email: 'admin@campus.test',
      passwordHash,
      role: 'ADMIN',
      status: 'ACTIVE',
    },
  });

  const inst1 = await prisma.user.create({
    data: {
      name: 'Prof. Rajeshwari Iyer',
      email: 'instructor1@campus.test',
      passwordHash,
      role: 'INSTRUCTOR',
      status: 'ACTIVE',
      departmentId: csDept.id,
    },
  });
  const inst2 = await prisma.user.create({
    data: {
      name: 'Prof. Arvind Kulkarni',
      email: 'instructor2@campus.test',
      passwordHash,
      role: 'INSTRUCTOR',
      status: 'ACTIVE',
      departmentId: csDept.id,
    },
  });
  const inst3 = await prisma.user.create({
    data: {
      name: 'Prof. Sunita Deshmukh',
      email: 'instructor3@campus.test',
      passwordHash,
      role: 'INSTRUCTOR',
      status: 'ACTIVE',
      departmentId: cmDept.id,
    },
  });

  // 4. 30 Students (15 CS, 15 CM)
  const students = [];
  for (let i = 1; i <= 30; i++) {
    const isCs = i <= 15;
    const dept = isCs ? csDept : cmDept;
    const sec = isCs ? (i <= 8 ? csA : csB) : i <= 23 ? cmA : cmB;
    const idx = isCs ? i : i - 15;
    const rollNumber = `${isCs ? 'CS' : 'CM'}24-${String(idx).padStart(3, '0')}`;

    const student = await prisma.user.create({
      data: {
        name: indianName(i - 1),
        email: `student${i}@campus.test`,
        passwordHash,
        role: 'STUDENT',
        status: 'ACTIVE',
        departmentId: dept.id,
        studentProfile: {
          create: {
            rollNumber,
            sectionId: sec.id,
            semester: 3,
            batchYear: 2024,
            phone: `+91 98${String(10000000 + i * 12345).slice(0, 8)}`,
            address: `${faker.location.streetAddress()}, Bengaluru`,
            guardianName: indianName(i + 10),
            guardianPhone: `+91 97${String(20000000 + i * 11111).slice(0, 8)}`,
            guardianRelation: i % 2 === 0 ? 'Mother' : 'Father',
          },
        },
      },
      include: { studentProfile: true },
    });
    students.push(student);
  }

  // 5. 6 Courses (3 CS, 3 CM)
  const startDate = new Date(now.getTime() - 45 * 24 * 60 * 60 * 1000);
  const endDate = new Date(now.getTime() + 75 * 24 * 60 * 60 * 1000);
  const weights = { assignments: 20, quizzes: 20, internal: 20, final: 40 };

  const courseSpecs = [
    { code: 'CS301', name: 'Data Structures & Algorithms', credits: 4, dept: csDept.id, inst: inst1.id, sem: 3 },
    { code: 'CS302', name: 'Operating Systems', credits: 4, dept: csDept.id, inst: inst1.id, sem: 3 },
    { code: 'CS303', name: 'Database Management Systems', credits: 3, dept: csDept.id, inst: inst2.id, sem: 3 },
    { code: 'CM301', name: 'Corporate Accounting', credits: 4, dept: cmDept.id, inst: inst3.id, sem: 3 },
    { code: 'CM302', name: 'Business Economics', credits: 3, dept: cmDept.id, inst: inst3.id, sem: 3 },
    { code: 'CM303', name: 'Financial Markets', credits: 3, dept: cmDept.id, inst: inst3.id, sem: 3 },
  ];

  const courses = [];
  for (const spec of courseSpecs) {
    const c = await prisma.course.create({
      data: {
        code: spec.code,
        name: spec.name,
        description: `Core undergraduate course covering ${spec.name} fundamentals and applied problem solving.`,
        credits: spec.credits,
        semester: spec.sem,
        academicYear: '2026-27',
        departmentId: spec.dept,
        instructorId: spec.inst,
        isOpenForEnrollment: true,
        capacity: 60,
        startDate,
        endDate,
        gradingWeights: weights,
      },
    });
    courses.push(c);
  }

  // 6. Enrollments + Materials + Assignments + Quizzes + Assessments + Attendance + Exams
  for (const course of courses) {
    const deptStudents = students.filter((s) => s.departmentId === course.departmentId);
    await prisma.enrollment.createMany({
      data: deptStudents.map((s) => ({
        studentId: s.id,
        courseId: course.id,
        status: 'ACTIVE' as const,
      })),
    });

    // 2 Materials (1 real PDF + 1 Link)
    const pdfBuf = await pdfService.renderSimpleDocument(
      `${course.code}: ${course.name}`,
      `Lecture Notes — Unit 1\n\nWelcome to ${course.name}. This syllabus covers core concepts, weekly labs, and assessments.`,
    );
    const matKey = `materials/${crypto.randomUUID()}.pdf`;
    await storage.save(matKey, pdfBuf);

    await prisma.material.create({
      data: {
        courseId: course.id,
        title: `${course.code} Unit 1 Lecture Notes`,
        description: 'Official PDF handout for Unit 1.',
        kind: 'FILE',
        fileKey: matKey,
        fileName: `${course.code}-unit1.pdf`,
        mimeType: 'application/pdf',
        sizeBytes: pdfBuf.byteLength,
        uploadedById: course.instructorId,
      },
    });

    await prisma.material.create({
      data: {
        courseId: course.id,
        title: `${course.code} Reference Reading`,
        description: 'Recommended online reading list.',
        kind: 'LINK',
        url: 'https://developer.mozilla.org',
        uploadedById: course.instructorId,
      },
    });

    // 2 Assignments: 1 past due (graded), 1 upcoming (next 4 days)
    const pastDue = new Date(now.getTime() - 5 * 24 * 60 * 60 * 1000);
    const upcomingDue = new Date(now.getTime() + 4 * 24 * 60 * 60 * 1000);

    const pastAsgn = await prisma.assignment.create({
      data: {
        courseId: course.id,
        title: `${course.code} Problem Set 1`,
        description: 'Solve all 5 questions and upload a single PDF.',
        dueAt: pastDue,
        maxMarks: 20,
        latePolicy: 'ALLOW_FLAGGED',
        published: true,
      },
    });

    await prisma.assignment.create({
      data: {
        courseId: course.id,
        title: `${course.code} Case Study 2`,
        description: 'Submit your analysis before the deadline.',
        dueAt: upcomingDue,
        maxMarks: 25,
        latePolicy: 'BLOCK',
        published: true,
      },
    });

    // Graded submissions for past assignment
    const submissionRows = [];
    const assignmentGradeRows = [];
    for (let idx = 0; idx < deptStudents.length; idx++) {
      const s = deptStudents[idx]!;
      const subKey = `submissions/${crypto.randomUUID()}.pdf`;
      await storage.save(subKey, pdfBuf);
      const isLate = idx % 5 === 0;
      const marks = 13 + (idx % 7);
      submissionRows.push({
        assignmentId: pastAsgn.id,
        studentId: s.id,
        fileKey: subKey,
        fileName: `${s.studentProfile?.rollNumber}-ps1.pdf`,
        submittedAt: isLate
          ? new Date(pastDue.getTime() + 3600 * 1000)
          : new Date(pastDue.getTime() - 3600 * 1000),
        isLate,
        marks,
        feedback: 'Good work. Clear derivation.',
        gradedAt: now,
        gradedById: course.instructorId,
      });
      assignmentGradeRows.push({
        studentId: s.id,
        courseId: course.id,
        sourceType: 'ASSIGNMENT' as const,
        sourceId: pastAsgn.id,
        marks,
        maxMarks: 20,
        released: true,
      });
    }
    await prisma.submission.createMany({ data: submissionRows });
    await prisma.grade.createMany({ data: assignmentGradeRows });

    // 1 Published Quiz with 5 MCQs
    const quiz = await prisma.quiz.create({
      data: {
        courseId: course.id,
        title: `${course.code} Checkpoint Quiz`,
        instructions: '5 multiple-choice questions. 15 minutes.',
        timeLimitMinutes: 15,
        opensAt: new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000),
        closesAt: new Date(now.getTime() + 5 * 24 * 60 * 60 * 1000),
        totalMarks: 10,
        published: true,
        shuffleQuestions: false,
        questions: {
          create: [1, 2, 3, 4, 5].map((num) => ({
            text: `${course.code} Concept Question ${num}: Which statement is accurate?`,
            options: ['Option A (Correct)', 'Option B', 'Option C', 'Option D'],
            correctIndex: 0,
            marks: 2,
            order: num,
          })),
        },
      },
      include: { questions: true },
    });

    // Completed quiz attempt for first 5 students (leave others ready to take)
    for (const s of deptStudents.slice(0, 5)) {
      const answers: Record<string, number> = {};
      for (const q of quiz.questions) {
        answers[q.id] = 0;
      }
      await prisma.quizAttempt.create({
        data: {
          quizId: quiz.id,
          studentId: s.id,
          startedAt: new Date(now.getTime() - 2 * 24 * 60 * 60 * 1000),
          deadlineAt: new Date(now.getTime() - 2 * 24 * 60 * 60 * 1000 + 15 * 60 * 1000),
          submittedAt: new Date(now.getTime() - 2 * 24 * 60 * 60 * 1000 + 8 * 60 * 1000),
          answers,
          score: 10,
          status: 'SUBMITTED',
        },
      });
      await prisma.grade.create({
        data: {
          studentId: s.id,
          courseId: course.id,
          sourceType: 'QUIZ',
          sourceId: quiz.id,
          marks: 10,
          maxMarks: 10,
          released: true,
        },
      });
    }

    // 1 Internal Assessment + Marks
    const assessment = await prisma.assessment.create({
      data: {
        courseId: course.id,
        title: 'Internal Test 1',
        type: 'INTERNAL',
        maxMarks: 30,
        heldOn: new Date(now.getTime() - 10 * 24 * 60 * 60 * 1000),
      },
    });
    await prisma.grade.createMany({
      data: deptStudents.map((s, idx) => ({
        studentId: s.id,
        courseId: course.id,
        sourceType: 'ASSESSMENT' as const,
        sourceId: assessment.id,
        marks: 18 + (idx % 12),
        maxMarks: 30,
        released: true,
      })),
    });

    // 4 weeks of Attendance (20 class days); students at idx 1, 2, 3 get < 75%
    const attendanceRows: Array<{
      courseId: string;
      studentId: string;
      date: Date;
      status: 'PRESENT' | 'ABSENT' | 'LATE';
      markedById: string;
    }> = [];
    for (let dayOffset = 1; dayOffset <= 20; dayOffset++) {
      const d = new Date(now.getTime() - dayOffset * 24 * 60 * 60 * 1000);
      const dateOnly = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
      for (let idx = 0; idx < deptStudents.length; idx++) {
        const s = deptStudents[idx]!;
        let status: 'PRESENT' | 'ABSENT' | 'LATE' = 'PRESENT';
        if (idx >= 1 && idx <= 3) {
          // ~55% attendance (below 75%)
          status = dayOffset % 2 === 0 ? 'ABSENT' : dayOffset % 5 === 0 ? 'LATE' : 'PRESENT';
        } else if (dayOffset % 9 === 0 && idx % 3 === 0) {
          status = 'ABSENT';
        } else if (dayOffset % 7 === 0 && idx % 4 === 0) {
          status = 'LATE';
        }
        attendanceRows.push({
          courseId: course.id,
          studentId: s.id,
          date: dateOnly,
          status,
          markedById: course.instructorId,
        });
      }
    }
    await prisma.attendance.createMany({ data: attendanceRows });

    // Upcoming Exam Schedule
    await prisma.examSchedule.create({
      data: {
        courseId: course.id,
        type: 'MIDTERM',
        date: new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000),
        startTime: '10:00',
        endTime: '12:00',
        room: 'Hall A-101',
      },
    });
  }

  // 7. Previous Semester Finalized CourseResults (so CGPA is non-zero)
  const courseResultRows = [];
  for (let i = 0; i < students.length; i++) {
    const s = students[i]!;
    const deptCourses = courses.filter((c) => c.departmentId === s.departmentId);
    for (const c of deptCourses) {
      const pct = 72 + ((i * 7) % 24);
      const { letter, gradePoint } = GradingPolicy.toLetterGrade(pct);
      courseResultRows.push({
        studentId: s.id,
        courseId: c.id,
        totalPercent: pct,
        letter,
        gradePoint,
        credits: c.credits,
        semester: 2,
        finalizedAt: new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000),
      });
    }
  }
  await prisma.courseResult.createMany({ data: courseResultRows });

  // 8. Timetable Slots for all 4 sections
  const sections = [csA, csB, cmA, cmB];
  const slotRows = [];
  for (const sec of sections) {
    const deptCourses = courses.filter((c) => c.departmentId === sec.departmentId);
    for (let day = 1; day <= 5; day++) {
      const c1 = deptCourses[(day - 1) % deptCourses.length]!;
      const c2 = deptCourses[day % deptCourses.length]!;
      slotRows.push(
        {
          sectionId: sec.id,
          courseId: c1.id,
          dayOfWeek: day,
          startTime: '09:00',
          endTime: '10:00',
          room: `${sec.name}-101`,
        },
        {
          sectionId: sec.id,
          courseId: c2.id,
          dayOfWeek: day,
          startTime: '11:00',
          endTime: '12:00',
          room: `${sec.name}-102`,
        },
      );
    }
  }
  await prisma.timetableSlot.createMany({ data: slotRows });

  // 9. Fees & Invoices & Paid Receipts
  const semFeeCs = await prisma.feeStructure.create({
    data: {
      name: 'Semester 3 Tuition Fee (CS)',
      category: 'SEMESTER',
      amountPaise: 4500000,
      departmentId: csDept.id,
      semester: 3,
      academicYear: '2026-27',
      dueDate: new Date(now.getTime() + 15 * 24 * 60 * 60 * 1000),
      lateFinePaisePerDay: 5000,
      lateFineCapPaise: 50000,
    },
  });
  const examFeeAll = await prisma.feeStructure.create({
    data: {
      name: 'Midterm Examination Fee',
      category: 'EXAM',
      amountPaise: 250000,
      academicYear: '2026-27',
      dueDate: new Date(now.getTime() - 5 * 24 * 60 * 60 * 1000), // overdue!
      lateFinePaisePerDay: 5000,
      lateFineCapPaise: 50000,
    },
  });

  let receiptSeq = 0;
  for (let i = 0; i < students.length; i++) {
    const s = students[i]!;
    if (s.departmentId === csDept.id) {
      const isPaid = i % 2 === 0;
      const inv = await prisma.feeInvoice.create({
        data: {
          studentId: s.id,
          feeStructureId: semFeeCs.id,
          amountPaise: semFeeCs.amountPaise,
          status: isPaid ? 'PAID' : 'DUE',
          dueDate: semFeeCs.dueDate,
          paidAt: isPaid ? now : null,
        },
      });
      if (isPaid) {
        receiptSeq++;
        await prisma.payment.create({
          data: {
            invoiceId: inv.id,
            razorpayOrderId: `order_seed_${inv.id.slice(-10)}`,
            razorpayPaymentId: `pay_seed_${inv.id.slice(-10)}`,
            amountPaise: semFeeCs.amountPaise,
            status: 'CAPTURED',
            method: 'upi',
            receiptNumber: ReceiptNumberGenerator.format(year, receiptSeq),
            verifiedVia: 'CHECKOUT',
          },
        });
      }
    }

    // Exam fee: student1 has overdue invoice with late fine; even students paid
    const examPaid = i > 0 && i % 2 === 0;
    const examInv = await prisma.feeInvoice.create({
      data: {
        studentId: s.id,
        feeStructureId: examFeeAll.id,
        amountPaise: examFeeAll.amountPaise,
        status: examPaid ? 'PAID' : 'OVERDUE',
        dueDate: examFeeAll.dueDate,
        paidAt: examPaid ? now : null,
      },
    });
    if (examPaid) {
      receiptSeq++;
      await prisma.payment.create({
        data: {
          invoiceId: examInv.id,
          razorpayOrderId: `order_seed_ex_${examInv.id.slice(-8)}`,
          razorpayPaymentId: `pay_seed_ex_${examInv.id.slice(-8)}`,
          amountPaise: examFeeAll.amountPaise,
          status: 'CAPTURED',
          method: 'card',
          receiptNumber: ReceiptNumberGenerator.format(year, receiptSeq),
          verifiedVia: 'CHECKOUT',
        },
      });
    }
  }

  await prisma.receiptCounter.create({ data: { id: 1, lastNumber: receiptSeq } });

  // 10. 5 Announcements & Notifications
  const announcementsData = [
    {
      authorId: admin.id,
      title: 'Academic Calendar Update — Semester 3',
      body: 'Midterm examinations begin in two weeks. Check your Exams schedule for hall numbers.',
      audience: 'ALL' as const,
      pinned: true,
    },
    {
      authorId: admin.id,
      title: 'Library Extended Hours',
      body: 'The central library will stay open until 11:00 PM during the examination window.',
      audience: 'ALL' as const,
      pinned: false,
    },
    {
      authorId: admin.id,
      title: 'Computer Science Hackathon Registration',
      body: 'CS department students can register their teams of 3 before Friday.',
      audience: 'DEPARTMENT' as const,
      departmentId: csDept.id,
      pinned: false,
    },
    {
      authorId: admin.id,
      title: 'Commerce Industry Guest Lecture',
      body: 'Guest session on Capital Markets this Thursday at 2:00 PM.',
      audience: 'DEPARTMENT' as const,
      departmentId: cmDept.id,
      pinned: false,
    },
    {
      authorId: inst1.id,
      title: 'CS301 Lab Submission Reminder',
      body: 'Please verify your PDF uploads before the upcoming Case Study 2 deadline.',
      audience: 'COURSE' as const,
      courseId: courses[0]!.id,
      pinned: false,
    },
  ];

  for (const a of announcementsData) {
    await prisma.announcement.create({ data: a });
  }

  for (const u of [admin, inst1, students[0]!]) {
    await prisma.notification.create({
      data: {
        userId: u.id,
        type: 'AnnouncementPosted',
        title: 'Welcome to Campus Portal',
        body: 'Semester 3 schedules, assignments, and fee invoices are live.',
      },
    });
  }

  await prisma.auditLog.create({
    data: {
      actorId: admin.id,
      action: 'SYSTEM_SEED',
      entity: 'System',
      entityId: 'seed',
      after: { students: 30, courses: 6 },
    },
  });

  console.log('\n=== Seed Complete ===');
  console.log('Demo credentials (password: Password@123):');
  console.log('  Admin:      admin@campus.test');
  console.log('  Instructor: instructor1@campus.test');
  console.log('  Student:    student1@campus.test  (or Roll Number: CS24-001)');
  await prisma.$disconnect();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
