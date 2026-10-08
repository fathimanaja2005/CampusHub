import type { AppState, ClassSession, Exam, Task } from '../types'
import { addDays, atTime, toLocalISO } from '../lib/datetime'

const APP_NAME = import.meta.env.VITE_APP_NAME ?? 'CampusHub'
const SEMESTER = import.meta.env.VITE_SEMESTER_LABEL ?? 'Monsoon Semester 2026'

export { APP_NAME, SEMESTER }

/**
 * Demo academic data for one student's semester. Dates are generated relative to
 * "today" so the dashboard, calendar and charts always show a coherent picture.
 */
export function buildSeedState(): AppState {
  const today = new Date()
  /** Local ISO for day-offset from today at a given time. */
  const at = (offset: number, time = '16:00') => toLocalISO(atTime(addDays(today, offset), time))

  const subjects: AppState['subjects'] = [
    {
      id: 'cs301',
      code: 'CS301',
      name: 'Database Management Systems',
      shortName: 'DBMS',
      faculty: 'Dr. R. Iyer',
      credits: 4,
      color: '#3e5c82',
      attendance: 92,
    },
    {
      id: 'cs302',
      code: 'CS302',
      name: 'Computer Networks',
      shortName: 'CN',
      faculty: 'Prof. S. Bhatt',
      credits: 3,
      color: '#4e7a6a',
      attendance: 88,
    },
    {
      id: 'ec204',
      code: 'EC204',
      name: 'Digital Communication',
      shortName: 'DC',
      faculty: 'Dr. M. Fernandes',
      credits: 3,
      color: '#7d5a6c',
      attendance: 90,
    },
    {
      id: 'cs303',
      code: 'CS303',
      name: 'Operating Systems',
      shortName: 'OS',
      faculty: 'Dr. A. Kulkarni',
      credits: 4,
      color: '#56707e',
      attendance: 85,
    },
    {
      id: 'ma301',
      code: 'MA301',
      name: 'Discrete Mathematics',
      shortName: 'MA',
      faculty: 'Dr. K. Nair',
      credits: 3,
      color: '#8a6d3b',
      attendance: 94,
    },
  ]

  const sessions: ClassSession[] = [
    // Monday
    { id: 's-mon-dc', subjectId: 'ec204', day: 1, start: '08:30', end: '09:45', room: 'EC-204', kind: 'lecture' },
    { id: 's-mon-cn', subjectId: 'cs302', day: 1, start: '10:30', end: '12:00', room: 'Lab 2', kind: 'lab' },
    { id: 's-mon-db', subjectId: 'cs301', day: 1, start: '13:30', end: '14:45', room: 'CS-105', kind: 'lecture' },
    // Tuesday
    { id: 's-tue-os', subjectId: 'cs303', day: 2, start: '09:30', end: '10:45', room: 'CS-202', kind: 'lecture' },
    { id: 's-tue-ma', subjectId: 'ma301', day: 2, start: '11:30', end: '12:45', room: 'MA-101', kind: 'lecture' },
    { id: 's-tue-db', subjectId: 'cs301', day: 2, start: '14:30', end: '15:45', room: 'CS-105', kind: 'tutorial' },
    // Wednesday
    { id: 's-wed-cn', subjectId: 'cs302', day: 3, start: '08:30', end: '09:45', room: 'CS-201', kind: 'lecture' },
    { id: 's-wed-os', subjectId: 'cs303', day: 3, start: '10:30', end: '12:00', room: 'OS Lab 1', kind: 'lab' },
    { id: 's-wed-ma', subjectId: 'ma301', day: 3, start: '15:30', end: '16:45', room: 'MA-101', kind: 'tutorial' },
    // Thursday
    { id: 's-thu-db', subjectId: 'cs301', day: 4, start: '08:30', end: '09:45', room: 'CS-105', kind: 'lecture' },
    { id: 's-thu-dc', subjectId: 'ec204', day: 4, start: '11:30', end: '12:45', room: 'EC-204', kind: 'lecture' },
    { id: 's-thu-cn', subjectId: 'cs302', day: 4, start: '13:30', end: '14:45', room: 'CS-201', kind: 'tutorial' },
    // Friday
    { id: 's-fri-ma', subjectId: 'ma301', day: 5, start: '09:30', end: '10:45', room: 'MA-101', kind: 'lecture' },
    { id: 's-fri-db', subjectId: 'cs301', day: 5, start: '11:30', end: '13:00', room: 'DB Lab 2', kind: 'lab' },
    { id: 's-fri-dc', subjectId: 'ec204', day: 5, start: '14:30', end: '15:45', room: 'EC-204', kind: 'tutorial' },
  ]

  const tasks: Task[] = [
    // — Completed assignments & tasks (feed the weekly completion chart) —
    { id: 't-dbms-a1', title: 'DBMS Assignment 1 — schema design', subjectId: 'cs301', kind: 'assignment', dueAt: at(-48, '17:00'), priority: 'medium', status: 'completed', completedAt: at(-47, '19:30') },
    { id: 't-cn-a1', title: 'CN Assignment 1 — OSI & TCP/IP layers', subjectId: 'cs302', kind: 'assignment', dueAt: at(-45, '17:00'), priority: 'medium', status: 'completed', completedAt: at(-44, '18:00') },
    { id: 't-ma-a1', title: 'MA Assignment 1 — propositional logic', subjectId: 'ma301', kind: 'assignment', dueAt: at(-42, '17:00'), priority: 'low', status: 'completed', completedAt: at(-41, '16:10') },
    { id: 't-dbms-a2', title: 'DBMS Assignment 2 — SQL practice set', subjectId: 'cs301', kind: 'assignment', dueAt: at(-41, '17:00'), priority: 'medium', status: 'completed', completedAt: at(-40, '15:40') },
    { id: 't-os-a1', title: 'OS Assignment 1 — process states', subjectId: 'cs303', kind: 'assignment', dueAt: at(-38, '17:00'), priority: 'medium', status: 'completed', completedAt: at(-37, '14:20') },
    { id: 't-dc-a1', title: 'DC Assignment 1 — signal spectrum problems', subjectId: 'ec204', kind: 'assignment', dueAt: at(-33, '17:00'), priority: 'medium', status: 'completed', completedAt: at(-33, '12:30') },
    { id: 't-ma-a2', title: 'MA Assignment 2 — graph colouring', subjectId: 'ma301', kind: 'assignment', dueAt: at(-30, '17:00'), priority: 'low', status: 'completed', completedAt: at(-29, '11:15') },
    { id: 't-dbms-a3', title: 'DBMS Assignment 3 — normalisation worksheet', subjectId: 'cs301', kind: 'assignment', dueAt: at(-27, '17:00'), priority: 'high', status: 'completed', completedAt: at(-26, '16:45') },
    { id: 't-cn-reading', title: 'Read CN Unit 4 — data link layer', subjectId: 'cs302', kind: 'reading', dueAt: at(-15, '20:00'), priority: 'low', status: 'completed', completedAt: at(-14, '21:05') },
    { id: 't-os-a2', title: 'OS Assignment 2 — threads & concurrency', subjectId: 'cs303', kind: 'assignment', dueAt: at(-17, '17:00'), priority: 'medium', status: 'completed', completedAt: at(-16, '13:50') },
    { id: 't-cn-a2', title: 'CN Assignment 2 — framing & error control', subjectId: 'cs302', kind: 'assignment', dueAt: at(-12, '17:00'), priority: 'medium', status: 'completed', completedAt: at(-11, '17:35') },
    { id: 't-os-lab3', title: 'OS Lab 3 — deadlock detection report', subjectId: 'cs303', kind: 'lab', dueAt: at(-6, '17:00'), priority: 'medium', status: 'completed', completedAt: at(-5, '10:20') },
    { id: 't-ma-a3', title: 'MA Assignment 3 — recurrence relations', subjectId: 'ma301', kind: 'assignment', dueAt: at(-5, '17:00'), priority: 'low', status: 'completed', completedAt: at(-5, '15:10') },
    { id: 't-dc-a2', title: 'DC term paper — research proposal', subjectId: 'ec204', kind: 'project', dueAt: at(-3, '17:00'), priority: 'high', status: 'completed', completedAt: at(-3, '16:20') },

    // — Overdue —
    { id: 't-os-a3', title: 'OS Assignment 3 — CPU scheduling problems', subjectId: 'cs303', kind: 'assignment', dueAt: at(-1, '17:00'), priority: 'high', status: 'in-progress', notes: 'Two problems remain from tutorial 7. Submit on the course portal.' },
    { id: 't-os-reading', title: 'Read OS Ch. 6 — scheduling algorithms', subjectId: 'cs303', kind: 'reading', dueAt: at(-2, '20:00'), priority: 'medium', status: 'todo' },

    // — Today —
    { id: 't-dbms-a4', title: 'Submit DBMS Assignment 4 — ER modelling', subjectId: 'cs301', kind: 'assignment', dueAt: at(0, '16:00'), priority: 'high', status: 'in-progress', notes: 'ER model + relational schema as one PDF on the course portal.' },
    { id: 't-cn-lab', title: 'Prepare CN routing lab pre-work', subjectId: 'cs302', kind: 'lab', dueAt: at(0, '20:00'), priority: 'medium', status: 'todo', notes: 'Routing tables exercise before the Lab 2 session.' },

    // — Upcoming —
    { id: 't-cn-a3', title: 'CN Assignment 3 — subnetting exercises', subjectId: 'cs302', kind: 'assignment', dueAt: at(2, '17:00'), priority: 'medium', status: 'in-progress' },
    { id: 't-dbms-a5', title: 'DBMS Assignment 5 — SQL joins & views', subjectId: 'cs301', kind: 'assignment', dueAt: at(6, '17:00'), priority: 'medium', status: 'todo' },
    { id: 't-os-a4', title: 'OS Assignment 4 — memory management', subjectId: 'cs303', kind: 'assignment', dueAt: at(4, '17:00'), priority: 'medium', status: 'todo' },
    { id: 't-dc-a3', title: 'DC Assignment 3 — sampling & quantisation', subjectId: 'ec204', kind: 'assignment', dueAt: at(8, '17:00'), priority: 'medium', status: 'todo' },
    { id: 't-ma-a4', title: 'MA Assignment 4 — combinatorics', subjectId: 'ma301', kind: 'assignment', dueAt: at(7, '17:00'), priority: 'low', status: 'todo' },
    { id: 't-cn-a4', title: 'CN Assignment 4 — routing algorithms', subjectId: 'cs302', kind: 'assignment', dueAt: at(9, '17:00'), priority: 'medium', status: 'todo' },
    { id: 't-os-a5', title: 'OS Assignment 5 — file systems', subjectId: 'cs303', kind: 'assignment', dueAt: at(11, '17:00'), priority: 'medium', status: 'todo' },
    { id: 't-dbms-a6', title: 'DBMS mini-project — schema + ER draft', subjectId: 'cs301', kind: 'project', dueAt: at(13, '17:00'), priority: 'high', status: 'todo', notes: 'First milestone of the mini-project: library-management schema.' },
    { id: 't-dc-revision', title: 'Revise DC sampling theorem before mid-sem', subjectId: 'ec204', kind: 'revision', dueAt: at(5, '20:00'), priority: 'medium', status: 'todo' },
    { id: 't-ma-revision', title: 'MA practice — induction & recurrences', subjectId: 'ma301', kind: 'revision', dueAt: at(10, '20:00'), priority: 'low', status: 'todo' },
  ]

  const exams: Exam[] = [
    { id: 'e-cn', subjectId: 'cs302', title: 'Computer Networks — Mid-Semester Exam', dateAt: at(5, '10:00'), venue: 'LH-3', syllabusUnits: 10, unitsStudied: 7 },
    { id: 'e-dc', subjectId: 'ec204', title: 'Digital Communication — Mid-Semester Exam', dateAt: at(7, '14:00'), venue: 'EC-001', syllabusUnits: 12, unitsStudied: 9 },
    { id: 'e-os', subjectId: 'cs303', title: 'Operating Systems — Mid-Semester Exam', dateAt: at(9, '10:00'), venue: 'LH-1', syllabusUnits: 14, unitsStudied: 8 },
    { id: 'e-dbms', subjectId: 'cs301', title: 'Database Management Systems — Mid-Semester Exam', dateAt: at(12, '09:00'), venue: 'LH-2', syllabusUnits: 15, unitsStudied: 11 },
  ]

  const announcements: AppState['announcements'] = [
    {
      id: 'a-exam',
      title: 'Mid-semester examination timetable published',
      category: 'exam',
      dateAt: at(-2, '10:00'),
      read: false,
      body: 'The mid-semester examination schedule for all five subjects is now confirmed on the exam page. Room allotments are posted on the department notice board. Bring your college ID to every exam; entry closes ten minutes after start.',
    },
    {
      id: 'a-dbms',
      title: 'DBMS Assignment 4 — submission reminder',
      category: 'assignment',
      dateAt: at(-1, '09:15'),
      read: false,
      body: 'Submit the ER model and relational schema as a single PDF on the course portal before 16:00 today. Hand-drawn diagrams must be photographed legibly. Late submissions lose one letter grade per day.',
    },
    {
      id: 'a-cn-lab',
      title: 'CN Lab 2 — bring certified lab record',
      category: 'lab',
      dateAt: at(-3, '12:30'),
      read: false,
      body: 'Students must bring the certified lab record and complete the routing-tables pre-work before the session. Pairs will be assigned at the start of the lab.',
    },
    {
      id: 'a-library',
      title: 'Library extended hours during mid-semesters',
      category: 'department',
      dateAt: at(-4, '15:00'),
      read: true,
      body: 'The central library will remain open until 22:00 from next week until the end of examinations. Reading-room passes are issued at the front counter on production of the college ID.',
    },
    {
      id: 'a-os-lab',
      title: 'OS Lab 3 report — submission window open',
      category: 'lab',
      dateAt: at(-5, '17:45'),
      read: true,
      body: 'Upload the deadlock-detection lab report to the course portal within 48 hours of your session. Reports are checked for plagiarism against previous batches.',
    },
    {
      id: 'a-fees',
      title: 'Semester fee window closes this month',
      category: 'department',
      dateAt: at(-6, '11:00'),
      read: true,
      body: 'The semester fee payment window closes on the last working day of the month. Receipts are generated automatically after payment; contact the accounts office for any discrepancy.',
    },
  ]

  return {
    subjects,
    tasks,
    sessions,
    exams,
    announcements,
    settings: {
      theme: 'system',
      weekStartsOn: 1,
      notifyDeadlines: true,
      notifyExams: true,
      showWeekends: false,
      profileVisible: true,
      keepSignedIn: true,
    },
  }
}
