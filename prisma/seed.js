import 'dotenv/config';
import { createPrismaClient } from '../src/db/prisma.js';

const definitions = [
  [
    'good-length-line',
    'Good length line',
    'BOWLING',
    'Repeat a stock ball at a consistent line and length.',
    'BEGINNER',
  ],
  [
    'yorker-accuracy',
    'Yorker accuracy',
    'BOWLING',
    'Aim at a marked block near the batter’s feet.',
    'INTERMEDIATE',
  ],
  [
    'line-length-practice',
    'Line and length practice',
    'BOWLING',
    'Alternate line and length targets while keeping a repeatable action.',
    'BEGINNER',
  ],
  [
    'spin-variation-practice',
    'Spin variation practice',
    'BOWLING',
    'Practice controlled changes of spin, flight and pace.',
    'INTERMEDIATE',
  ],
  [
    'defensive-batting',
    'Defensive batting',
    'BATTING',
    'Practice a balanced defensive shape and soft hands.',
    'BEGINNER',
  ],
  [
    'front-foot-drives',
    'Front foot drives',
    'BATTING',
    'Practice balanced front-foot drives through a target gate.',
    'BEGINNER',
  ],
  [
    'decision-batting',
    'Decision batting',
    'BATTING',
    'Choose a shot based on the line and length of each ball.',
    'INTERMEDIATE',
  ],
  [
    'back-foot-shots',
    'Back-foot shots',
    'BATTING',
    'Practice controlled back-foot punches and cuts.',
    'BEGINNER',
  ],
  [
    'catching-basics',
    'Catching',
    'FIELDING',
    'Build soft hands and a stable catching position.',
    'BEGINNER',
  ],
  [
    'ground-fielding',
    'Ground fielding',
    'FIELDING',
    'Move through the ball and gather with a balanced base.',
    'BEGINNER',
  ],
  [
    'low-catches',
    'Low catches',
    'FIELDING',
    'Practice low catches with a stable base and hands close to the ground.',
    'BEGINNER',
  ],
  [
    'high-catches',
    'High catches',
    'FIELDING',
    'Track high balls early and catch with relaxed hands.',
    'BEGINNER',
  ],
  [
    'throwing-accuracy',
    'Throwing accuracy',
    'FIELDING',
    'Throw through a target gate from a fielding pickup.',
    'INTERMEDIATE',
  ],
];

const plans = [
  {
    code: 'beginner-foundations',
    title: 'Build your basics',
    level: 'BEGINNER',
    durationWeeks: 3,
    sessionsPerWeek: 3,
    focus: 'Build reliable movement and solid fundamentals.',
    days: [
      {
        title: 'Foundation session',
        exercises: [
          ['Dynamic warm-up', 8],
          ['Throwing rhythm', 10],
          ['Batting stance and balance', 15],
          ['Catching basics', 10],
        ],
      },
      { title: 'Rest day', rest: true },
      {
        title: 'Batting and movement',
        exercises: [
          ['Dynamic warm-up', 8],
          ['Defensive batting', 15],
          ['Front foot drives', 15],
          ['Low catches', 10],
        ],
      },
      { title: 'Rest day', rest: true },
      {
        title: 'Bowling and fielding',
        exercises: [
          ['Line and length practice', 18],
          ['Ground fielding', 12],
          ['Throwing accuracy', 10],
        ],
      },
      { title: 'Rest day', rest: true },
      { title: 'Rest and recovery', rest: true },
    ],
  },
  {
    code: 'intermediate-match-skills',
    title: 'Sharper match skills',
    level: 'INTERMEDIATE',
    durationWeeks: 4,
    sessionsPerWeek: 4,
    focus: 'Improve repeatability across batting, bowling and fielding.',
    days: [
      {
        title: 'Skill session',
        exercises: [
          ['Mobility warm-up', 10],
          ['Target bowling', 18],
          ['Decision batting', 20],
          ['Ground fielding', 12],
        ],
      },
    ],
  },
  {
    code: 'advanced-match-intensity',
    title: 'Match intensity block',
    level: 'ADVANCED',
    durationWeeks: 6,
    sessionsPerWeek: 5,
    focus: 'Sharpen execution under realistic practice pressure.',
    days: [
      {
        title: 'Match intensity session',
        exercises: [
          ['Activation and sprint prep', 12],
          ['Variation bowling', 24],
          ['Scenario batting', 25],
          ['High intensity fielding', 16],
        ],
      },
    ],
  },
];

async function main() {
  if (!process.env.DATABASE_URL)
    throw new Error('DATABASE_URL is required to seed PostgreSQL');
  const prisma = createPrismaClient(process.env.DATABASE_URL);
  try {
    await prisma.$connect();
    for (const [
      systemKey,
      name,
      category,
      description,
      difficulty,
    ] of definitions) {
      await prisma.drillDefinition.upsert({
        where: { systemKey },
        create: {
          systemKey,
          name,
          category,
          description,
          difficulty,
          isSystem: true,
        },
        update: { name, category, description, difficulty, isSystem: true },
      });
    }
    for (const plan of plans) {
      const days = plan.days.map((day, index) => ({
        dayNumber: index + 1,
        title: day.title,
        isRestDay: Boolean(day.rest),
        description: day.rest ? 'Rest, hydrate, and recover.' : 'Complete the listed activities in order.',
        exercises: day.rest ? undefined : {
          create: day.exercises.map(([name, durationMinutes], order) => ({
            order: order + 1,
            name,
            durationMinutes,
            description: `Practice ${name.toLowerCase()} with controlled technique.`,
            instructions: 'Warm up first, use safe equipment, and stop if you feel pain.',
          })),
        },
      }));
      await prisma.trainingPlan.upsert({
        where: { code: plan.code },
        create: { ...plan, days: { create: days } },
        update: {
          title: plan.title,
          level: plan.level,
          durationWeeks: plan.durationWeeks,
          sessionsPerWeek: plan.sessionsPerWeek,
          focus: plan.focus,
        },
      });
    }
  } finally {
    await prisma.$disconnect();
  }
}

main().catch(error => {
  process.stderr.write(`Database seed failed: ${error.message}\n`);
  process.exitCode = 1;
});
