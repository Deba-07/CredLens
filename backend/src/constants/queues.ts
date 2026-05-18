export const QUEUE_NAMES = {
  RESUME_ANALYSIS: 'resume-analysis',
  GITHUB_ANALYSIS: 'github-analysis',
  REPORT_GENERATION: 'report-generation',
  CANDIDATE_RANKING: 'candidate-ranking',
} as const;

export type QueueName = (typeof QUEUE_NAMES)[keyof typeof QUEUE_NAMES];
export const queueNames: QueueName[] = Object.values(QUEUE_NAMES);
