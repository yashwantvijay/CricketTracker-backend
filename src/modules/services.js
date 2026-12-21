import { AuthRepository } from './auth/auth.repository.js';
import { AuthService } from './auth/auth.service.js';
import { ProfileRepository } from './profile/profile.repository.js';
import { ProfileService } from './profile/profile.service.js';
import { SessionRepository } from './sessions/session.repository.js';
import { SessionService } from './sessions/session.service.js';
import { AnalyticsRepository } from './analytics/analytics.repository.js';
import { AnalyticsService } from './analytics/analytics.service.js';
import { DrillRepository } from './drills/drill.repository.js';
import { DrillService } from './drills/drill.service.js';
import { TrainingRepository } from './training/training.repository.js';
import { TrainingService } from './training/training.service.js';

export function createServices({ prisma, config }) {
  const authRepository = new AuthRepository(prisma);
  const drillRepository = new DrillRepository(prisma);
  const sessionRepository = new SessionRepository(prisma);
  const trainingRepository = new TrainingRepository(prisma);
  return {
    auth: new AuthService({ repository: authRepository, config }),
    profile: new ProfileService(new ProfileRepository(prisma)),
    sessions: new SessionService({ repository: sessionRepository }),
    analytics: new AnalyticsService({
      repository: new AnalyticsRepository(prisma),
    }),
    drills: new DrillService(drillRepository),
    training: new TrainingService(trainingRepository),
  };
}
