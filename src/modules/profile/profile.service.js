import { notFound } from '../../http/errors.js';
import { publicUser } from '../auth/auth.service.js';

const roleFromApi = {
  Batsman: 'BATSMAN',
  Bowler: 'BOWLER',
  'All-rounder': 'ALL_ROUNDER',
  Wicketkeeper: 'WICKETKEEPER',
};
const battingFromApi = {
  'Right-handed': 'RIGHT_HANDED',
  'Left-handed': 'LEFT_HANDED',
};
const bowlingFromApi = {
  'Right-arm fast': 'RIGHT_ARM_FAST',
  'Left-arm fast': 'LEFT_ARM_FAST',
  'Right-arm medium': 'RIGHT_ARM_MEDIUM',
  'Left-arm medium': 'LEFT_ARM_MEDIUM',
  'Off-spin': 'OFF_SPIN',
  'Leg-spin': 'LEG_SPIN',
  Other: 'OTHER',
};
const levelFromApi = {
  Beginner: 'BEGINNER',
  Intermediate: 'INTERMEDIATE',
  Advanced: 'ADVANCED',
};

export class ProfileService {
  constructor(repository) {
    this.repository = repository;
  }
  async get(userId) {
    const user = await this.repository.findForUser(userId);
    if (!user) throw notFound('User not found');
    return publicUser(user);
  }
  async update(userId, input) {
    const data = {};
    if (input.displayName !== undefined) data.displayName = input.displayName;
    if (input.primaryRole !== undefined)
      data.primaryRole = roleFromApi[input.primaryRole];
    if (input.battingStyle !== undefined)
      data.battingStyle = battingFromApi[input.battingStyle];
    if (input.bowlingStyle !== undefined)
      data.bowlingStyle = bowlingFromApi[input.bowlingStyle];
    if (input.skillLevel !== undefined)
      data.skillLevel = levelFromApi[input.skillLevel];
    if (input.trainingDays !== undefined)
      data.trainingDaysPerWeek = input.trainingDays;
    if (input.trainingMinutes !== undefined)
      data.dailyTrainingMinutes = input.trainingMinutes;
    const user = await this.repository.updateForUser(userId, data);
    return publicUser(user);
  }
}
