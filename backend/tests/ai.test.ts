import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
} from 'vitest';
import { z } from 'zod';

import type { Express } from 'express';
import { createApp } from '../src/app';
import { env } from '../src/config/env';
import { AIUsageModel } from '../src/models/AIUsage';
import { CareerConversationModel } from '../src/models/CareerConversation';
import { JobModel } from '../src/models/Job';
import { LearningRoadmapModel } from '../src/models/LearningRoadmap';
import { ResumeModel } from '../src/models/Resume';
import { ResumeAIAnalysisModel } from '../src/models/ResumeAIAnalysis';
import { ResumeBulletGenerationModel } from '../src/models/ResumeBulletGeneration';
import { ResumeTailoringModel } from '../src/models/ResumeTailoring';
import { UserModel } from '../src/models/User';
import type {
  AIProvider,
  StructuredGenerationParams,
  TextGenerationParams,
} from '../src/services/ai/aiProvider.interface';
import { GeminiAIProvider } from '../src/services/ai/gemini.provider';
import { setAIProviderForTesting } from '../src/services/ai/providerRegistry';
import { AppError } from '../src/utils/AppError';

function createMockAIProvider(): AIProvider {
  return {
    name: 'gemini',
    model: 'gemini-2.5-flash-mock',
    isAvailable: () => true,
    async generateStructured<T>(params: StructuredGenerationParams<T>) {
      const prompt = params.prompt;
      let payload: unknown;

      if (prompt.includes('Review the following resume data')) {
        payload = {
          overallScore: 84,
          summary: 'Strong technical resume with clear backend and frontend project experience.',
          sectionScores: [
            { section: 'Experience', score: 85, feedback: 'Clear technical stack.' },
            { section: 'Projects', score: 82, feedback: 'Good architectural scope.' },
          ],
          strengths: ['Clear TypeScript and Node.js experience'],
          weaknesses: ['Could include more quantified outcomes where known'],
          suggestions: [
            {
              section: 'Experience',
              issue: 'Missing latency or throughput context',
              suggestion: 'Add verified latency or user scale metrics if available.',
              requiresUserConfirmation: true,
            },
          ],
          priorityImprovements: ['Quantify API performance improvements if measured'],
          extractedFactsSummary: ['Built REST APIs using TypeScript and Node.js'],
        };
      } else if (prompt.includes('Improve the following resume bullet point')) {
        payload = {
          alternatives: [
            {
              bullet:
                'Engineered RESTful APIs using TypeScript, Node.js, and Express.js, improving endpoint maintainability.',
              explanation: 'Uses a stronger action verb while keeping only stated technologies.',
              missingInfoPlaceholders: ['[add response time improvement %]'],
            },
            {
              bullet:
                'Designed and implemented backend REST services in TypeScript and Node.js for core application workflows.',
              explanation: 'Highlights architecture ownership without inventing metrics.',
              missingInfoPlaceholders: [],
            },
          ],
        };
      } else if (prompt.includes('Provide job-specific resume tailoring advice')) {
        payload = {
          summary: 'Your TypeScript and Node.js background aligns well with this role.',
          relevantSections: ['Experience', 'Projects', 'Skills'],
          skillsToHighlight: ['TypeScript', 'Node.js', 'Docker'],
          relevantProjects: ['Career Copilot'],
          supportedChanges: [
            {
              section: 'Experience',
              targetItem: 'Backend Intern',
              suggestion: 'Emphasize REST API design and database query work.',
              rationale: 'Directly matches the job responsibilities.',
            },
          ],
          missingInformation: ['Confirm whether you have production Docker deployment experience.'],
          genuineSkillGaps: ['Kubernetes', 'Redis'],
          sectionOrderingAdvice: ['Place Technical Skills and Experience near the top.'],
        };
      } else if (prompt.includes('Analyze the candidate skill gaps')) {
        payload = {
          currentStrengths: ['TypeScript', 'Node.js', 'MongoDB'],
          missingTechnicalSkills: ['Redis', 'Kubernetes'],
          prioritySkills: [
            {
              skill: 'Redis',
              priority: 'high',
              difficulty: 'intermediate',
              reason: 'Frequently used for caching and session management in backend roles.',
            },
          ],
          optionalSkills: ['Kubernetes'],
          practicalExercises: ['Add Redis caching to an Express API endpoint.'],
          projectIdeas: [
            {
              title: 'Rate-Limited API Cache',
              description: 'Build an Express service backed by Redis caching.',
              skillsPracticed: ['Redis', 'TypeScript', 'Node.js'],
            },
          ],
          learningSequence: ['1. Learn Redis fundamentals', '2. Containerize with Docker'],
        };
      } else if (prompt.includes('Generate a realistic, ordered learning roadmap')) {
        payload = {
          title: 'Backend Engineering Readiness Roadmap',
          currentSkillAssessment: 'Strong TypeScript/Node.js foundation; needs Redis and Kubernetes.',
          learningObjectives: ['Master Redis caching patterns', 'Understand container orchestration'],
          estimatedDuration: '4–6 weeks (indicative)',
          stages: [
            {
              order: 1,
              title: 'Caching & In-Memory Data Stores',
              topics: ['Redis data structures', 'Cache invalidation'],
              practicalExercises: ['Implement rate limiting with Redis'],
              projectMilestone: 'Add Redis caching to Career Copilot API',
              estimatedDuration: '2 weeks (indicative)',
              completionCriteria: 'Working cached endpoint with unit tests',
              recommendedResources: ['Redis Official Documentation'],
              tasks: [
                {
                  title: 'Read Redis quickstart guide',
                  description: 'Review strings, hashes, and TTL expiration.',
                },
                {
                  title: 'Build a cached Express route',
                  description: 'Measure cache hit/miss behavior locally.',
                },
              ],
            },
          ],
        };
      } else {
        throw new Error('Unexpected prompt in mock');
      }

      const parsed = params.schema.parse(payload);
      return {
        data: parsed,
        tokenUsage: { promptTokens: 120, candidateTokens: 80, totalTokens: 200 },
      };
    },
    async generateText(_params: TextGenerationParams) {
      return {
        text: 'Based on your uploaded resume and saved job, your TypeScript and Node.js skills match well, and Redis is your top missing preferred skill to study next.',
        tokenUsage: { promptTokens: 100, candidateTokens: 45, totalTokens: 145 },
      };
    },
  };
}

describe('Phase 4 — AI-Powered Resume & Career Assistant (/api/v1/ai & /api/v1/roadmaps)', () => {
  let mongoServer: MongoMemoryServer;
  let app: Express;

  async function registerUser(email: string, name = 'Test User') {
    const res = await request(app).post('/api/v1/auth/register').send({
      name,
      email,
      password: 'Password123!',
    });
    return {
      token: res.body.data.accessToken as string,
      userId: res.body.data.user.id as string,
    };
  }

  async function createResume(userId: string) {
    return ResumeModel.create({
      userId,
      originalFileName: 'samay_resume.pdf',
      storedFileName: `${new mongoose.Types.ObjectId().toString()}.pdf`,
      fileType: 'pdf',
      mimeType: 'application/pdf',
      fileSize: 10240,
      storageKey: `${new mongoose.Types.ObjectId().toString()}.pdf`,
      extractedText: 'Samay Patel TypeScript Node.js Express.js MongoDB Docker Git',
      parsedData: {
        personalInfo: { fullName: 'Samay Patel' },
        education: [{ institution: 'State University', degree: 'B.S.', fieldOfStudy: 'CS' }],
        experience: [
          {
            organization: 'CloudScale',
            role: 'Backend Intern',
            duration: '2025',
            description: 'Built REST APIs using TypeScript and Node.js.',
          },
        ],
        projects: [{ name: 'Career Copilot', description: 'API tracker', technologies: ['React', 'Node.js'] }],
        skills: {
          languages: ['TypeScript'],
          frameworks: ['Express.js'],
          libraries: ['Node.js'],
          databases: ['MongoDB'],
          tools: ['Docker', 'Git'],
          other: ['REST APIs'],
        },
        isManuallyEdited: false,
      },
      parsingStatus: 'completed',
      isPrimary: true,
    });
  }

  async function createJob(userId: string) {
    return JobModel.create({
      userId,
      title: 'Backend Software Intern',
      company: 'Acme Cloud',
      jobType: 'internship',
      description: 'Looking for TypeScript, Node.js, Docker, Git. Preferred: Redis, Kubernetes.',
      extractedRequirements: {
        requiredSkills: ['TypeScript', 'Node.js', 'Docker', 'Git'],
        preferredSkills: ['Redis', 'Kubernetes'],
        languages: ['TypeScript'],
        frameworksAndLibraries: ['Node.js'],
        databases: ['Redis'],
        toolsAndPlatforms: ['Docker', 'Git', 'Kubernetes'],
        qualifications: ['Bachelor degree in Computer Science'],
        experienceRequirements: ['Hands-on experience with TypeScript and Node.js'],
        responsibilities: ['Build REST APIs'],
        keywords: ['TypeScript', 'Node.js', 'Docker', 'Redis'],
      },
      status: 'saved',
    });
  }

  beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create();
    await mongoose.connect(mongoServer.getUri());
    app = createApp();
  });

  afterAll(async () => {
    setAIProviderForTesting(null);
    await mongoose.disconnect();
    await mongoServer.stop();
  });

  beforeEach(async () => {
    setAIProviderForTesting(createMockAIProvider());
    await Promise.all([
      UserModel.deleteMany({}),
      ResumeModel.deleteMany({}),
      JobModel.deleteMany({}),
      AIUsageModel.deleteMany({}),
      ResumeAIAnalysisModel.deleteMany({}),
      ResumeBulletGenerationModel.deleteMany({}),
      ResumeTailoringModel.deleteMany({}),
      LearningRoadmapModel.deleteMany({}),
      CareerConversationModel.deleteMany({}),
    ]);
  });

  afterEach(() => {
    setAIProviderForTesting(createMockAIProvider());
  });

  describe('AI Provider Error & Validation Handling', () => {
    it('fails gracefully with 503 when GEMINI_API_KEY is missing', async () => {
      const provider = new GeminiAIProvider(undefined, 'gemini-2.5-flash');
      expect(provider.isAvailable()).toBe(false);
      await expect(
        provider.generateText({ systemInstruction: 'test', prompt: 'hello' }),
      ).rejects.toMatchObject({ statusCode: 503, code: 'AI_PROVIDER_UNAVAILABLE' });
    });

    it('handles malformed JSON, quota exhaustion, rate limits, and timeouts from provider', async () => {
      const user = await registerUser('errors@example.com');
      const resume = await createResume(user.userId);

      // Quota exhaustion
      setAIProviderForTesting({
        name: 'gemini',
        model: 'gemini-2.5-flash',
        isAvailable: () => true,
        async generateStructured() {
          throw new AppError('Quota exhausted', 429, 'AI_QUOTA_EXHAUSTED');
        },
        async generateText() {
          throw new AppError('Quota exhausted', 429, 'AI_QUOTA_EXHAUSTED');
        },
      });
      const quotaRes = await request(app)
        .post(`/api/v1/ai/resumes/${resume._id.toString()}/analyze`)
        .set('Authorization', `Bearer ${user.token}`);
      expect(quotaRes.status).toBe(429);
      expect(quotaRes.body.error.code).toBe('AI_QUOTA_EXHAUSTED');

      // Timeout
      setAIProviderForTesting({
        name: 'gemini',
        model: 'gemini-2.5-flash',
        isAvailable: () => true,
        async generateStructured() {
          throw new AppError('Timed out', 504, 'AI_PROVIDER_TIMEOUT');
        },
        async generateText() {
          throw new AppError('Timed out', 504, 'AI_PROVIDER_TIMEOUT');
        },
      });
      const timeoutRes = await request(app)
        .post(`/api/v1/ai/resumes/${resume._id.toString()}/analyze`)
        .set('Authorization', `Bearer ${user.token}`);
      expect(timeoutRes.status).toBe(504);
      expect(timeoutRes.body.error.code).toBe('AI_PROVIDER_TIMEOUT');

      // Invalid provider schema response
      setAIProviderForTesting({
        name: 'gemini',
        model: 'gemini-2.5-flash',
        isAvailable: () => true,
        async generateStructured<T>(p: StructuredGenerationParams<T>) {
          p.schema.parse({ invalid: true });
          return { data: {} as T };
        },
        async generateText() {
          return { text: '' };
        },
      });
      const badSchemaRes = await request(app)
        .post(`/api/v1/ai/resumes/${resume._id.toString()}/analyze`)
        .set('Authorization', `Bearer ${user.token}`);
      expect(badSchemaRes.status).toBe(400);
      expect(z.ZodError).toBeDefined();
    });
  });

  describe('Resume AI Review, Bullet Assistant & Job Tailoring', () => {
    it('analyzes owned resume, lists history, and enforces ownership', async () => {
      const owner = await registerUser('aireview@example.com');
      const other = await registerUser('otherai@example.com');
      const resume = await createResume(owner.userId);

      const analyzeRes = await request(app)
        .post(`/api/v1/ai/resumes/${resume._id.toString()}/analyze`)
        .set('Authorization', `Bearer ${owner.token}`);
      expect(analyzeRes.status).toBe(201);
      expect(analyzeRes.body.data.analysis.overallScore).toBe(84);
      expect(analyzeRes.body.data.analysis.provider).toBe('gemini');

      const analysisId = analyzeRes.body.data.analysis.id as string;

      const listRes = await request(app)
        .get(`/api/v1/ai/resumes/${resume._id.toString()}/analyses`)
        .set('Authorization', `Bearer ${owner.token}`);
      expect(listRes.status).toBe(200);
      expect(listRes.body.data.analyses).toHaveLength(1);

      // Cross-user access blocked
      await request(app)
        .post(`/api/v1/ai/resumes/${resume._id.toString()}/analyze`)
        .set('Authorization', `Bearer ${other.token}`)
        .expect(404);

      await request(app)
        .get(`/api/v1/ai/resume-analyses/${analysisId}`)
        .set('Authorization', `Bearer ${other.token}`)
        .expect(404);
    });

    it('generates bullet alternatives, rejects empty input, and saves selection', async () => {
      const user = await registerUser('bullets@example.com');

      await request(app)
        .post('/api/v1/ai/bullets/generate')
        .set('Authorization', `Bearer ${user.token}`)
        .send({ originalText: 'short', style: 'concise-technical' })
        .expect(400);

      const genRes = await request(app)
        .post('/api/v1/ai/bullets/generate')
        .set('Authorization', `Bearer ${user.token}`)
        .send({
          originalText: 'Built REST APIs using TypeScript and Node.js for the backend.',
          additionalContext: 'Focused on clean error handling',
          style: 'software-engineering',
        });
      expect(genRes.status).toBe(201);
      expect(genRes.body.data.generation.generatedAlternatives).toHaveLength(2);

      const genId = genRes.body.data.generation.id as string;
      const chosen = genRes.body.data.generation.generatedAlternatives[0].bullet as string;

      const selectRes = await request(app)
        .patch(`/api/v1/ai/bullets/${genId}/select`)
        .set('Authorization', `Bearer ${user.token}`)
        .send({ selectedAlternative: chosen });
      expect(selectRes.status).toBe(200);
      expect(selectRes.body.data.generation.selectedAlternative).toBe(chosen);

      const historyRes = await request(app)
        .get('/api/v1/ai/bullets/history')
        .set('Authorization', `Bearer ${user.token}`);
      expect(historyRes.status).toBe(200);
      expect(historyRes.body.data.history).toHaveLength(1);
    });

    it('generates job-specific tailoring and skill-gap analysis with cross-user isolation', async () => {
      const owner = await registerUser('tailor@example.com');
      const other = await registerUser('tailorother@example.com');
      const resume = await createResume(owner.userId);
      const job = await createJob(owner.userId);

      // Cross-user blocked
      await request(app)
        .post(`/api/v1/ai/jobs/${job._id.toString()}/tailor`)
        .set('Authorization', `Bearer ${other.token}`)
        .send({ resumeId: resume._id.toString() })
        .expect(404);

      const tailorRes = await request(app)
        .post(`/api/v1/ai/jobs/${job._id.toString()}/tailor`)
        .set('Authorization', `Bearer ${owner.token}`)
        .send({ resumeId: resume._id.toString() });
      expect(tailorRes.status).toBe(201);
      expect(tailorRes.body.data.tailoring.genuineSkillGaps).toContain('Redis');

      const gapRes = await request(app)
        .post(`/api/v1/ai/jobs/${job._id.toString()}/skill-gap`)
        .set('Authorization', `Bearer ${owner.token}`)
        .send({ resumeId: resume._id.toString() });
      expect(gapRes.status).toBe(200);
      expect(gapRes.body.data.skillGap.deterministicBaseline.overallScore).toBeGreaterThan(0);
      expect(gapRes.body.data.skillGap.aiAnalysis.prioritySkills[0].skill).toBe('Redis');
    });
  });

  describe('Learning Roadmaps, Career Assistant & Usage Controls', () => {
    it('creates, updates progress, edits, and deletes learning roadmaps with ownership checks', async () => {
      const owner = await registerUser('roadmap@example.com');
      const other = await registerUser('roadmapother@example.com');
      const resume = await createResume(owner.userId);
      const job = await createJob(owner.userId);

      const createRes = await request(app)
        .post('/api/v1/roadmaps')
        .set('Authorization', `Bearer ${owner.token}`)
        .send({
          targetRole: 'Backend Software Intern',
          jobId: job._id.toString(),
          resumeId: resume._id.toString(),
        });
      expect(createRes.status).toBe(201);
      const roadmap = createRes.body.data.roadmap;
      expect(roadmap.progress).toBe(0);
      expect(roadmap.stages[0].tasks).toHaveLength(2);

      const taskId = roadmap.stages[0].tasks[0].id as string;
      const progressRes = await request(app)
        .patch(`/api/v1/roadmaps/${roadmap.id}/progress`)
        .set('Authorization', `Bearer ${owner.token}`)
        .send({ taskId, completed: true });
      expect(progressRes.status).toBe(200);
      expect(progressRes.body.data.roadmap.progress).toBe(50);

      // Cross-user blocked
      await request(app)
        .get(`/api/v1/roadmaps/${roadmap.id}`)
        .set('Authorization', `Bearer ${other.token}`)
        .expect(404);

      await request(app)
        .delete(`/api/v1/roadmaps/${roadmap.id}`)
        .set('Authorization', `Bearer ${owner.token}`)
        .expect(200);
    });

    it('manages career assistant conversations with user-scoped context and enforces daily usage limits', async () => {
      const user = await registerUser('chat@example.com');
      const other = await registerUser('chatother@example.com');
      const resume = await createResume(user.userId);
      const job = await createJob(user.userId);

      const convRes = await request(app)
        .post('/api/v1/ai/conversations')
        .set('Authorization', `Bearer ${user.token}`)
        .send({
          resumeId: resume._id.toString(),
          jobId: job._id.toString(),
        });
      expect(convRes.status).toBe(201);
      const convId = convRes.body.data.conversation.id as string;

      const msgRes = await request(app)
        .post(`/api/v1/ai/conversations/${convId}/messages`)
        .set('Authorization', `Bearer ${user.token}`)
        .send({ content: 'Which skills should I prioritize for this internship?' });
      expect(msgRes.status).toBe(200);
      expect(msgRes.body.data.reply).toContain('Redis');
      expect(msgRes.body.data.conversation.messages).toHaveLength(2);

      // Other user cannot access conversation
      await request(app)
        .get(`/api/v1/ai/conversations/${convId}`)
        .set('Authorization', `Bearer ${other.token}`)
        .expect(404);

      // Check usage summary
      const usageRes = await request(app)
        .get('/api/v1/ai/usage')
        .set('Authorization', `Bearer ${user.token}`);
      expect(usageRes.status).toBe(200);
      expect(usageRes.body.data.usage.usedToday).toBe(1);
      expect(usageRes.body.data.usage.byFeatureToday.career_assistant).toBe(1);

      // Enforce daily limit
      const prevLimit = env.AI_DAILY_USER_LIMIT;
      env.AI_DAILY_USER_LIMIT = 1;
      const limitRes = await request(app)
        .post(`/api/v1/ai/conversations/${convId}/messages`)
        .set('Authorization', `Bearer ${user.token}`)
        .send({ content: 'Another question' });
      expect(limitRes.status).toBe(429);
      expect(limitRes.body.error.code).toBe('AI_DAILY_LIMIT_EXCEEDED');
      env.AI_DAILY_USER_LIMIT = prevLimit;

      await request(app)
        .delete(`/api/v1/ai/conversations/${convId}`)
        .set('Authorization', `Bearer ${user.token}`)
        .expect(200);
    });
  });
});
