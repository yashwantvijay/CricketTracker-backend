import { calculateTrainingProgress } from './training.progress.js';
export { calculateTrainingProgress } from './training.progress.js';

export class TrainingService {
  constructor(repository) {
    this.repository = repository;
  }
  list(query) {
    return this.repository.list(query);
  }
  get(id) {
    return this.repository.getPlan(id);
  }
  async start(userId, planId) {
    const enrollmentId = await this.repository.start(userId, planId);
    return this.repository.currentByEnrollment(userId, enrollmentId);
  }
  current(userId) {
    return this.repository.current(userId);
  }
  async updateProgress(userId, exerciseId, input) {
    await this.repository.setProgress({
      userId,
      enrollmentId: input.enrollmentId,
      exerciseId,
      completed: input.completed,
    });
    return this.repository.currentByEnrollment(userId, input.enrollmentId);
  }
}
