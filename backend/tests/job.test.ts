import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import type { Express } from 'express';
import { createApp } from '../src/app';
import { JobModel } from '../src/models/Job';
import { JobAnalysisModel } from '../src/models/JobAnalysis';
import { ResumeModel } from '../src/models/Resume';
import { UserModel } from '../src/models/User';
import { parseJobDescription } from '../src/services/jobParser.service';
import { matchResumeToJob } from '../src/services/matching.service';

const SAMPLE_JD = `
Software Engineering Intern — Backend & Platform

What You Will Do:
- Design and build scalable REST APIs using TypeScript, Node.js, and Express.js.
- Collaborate with product engineers to optimize MongoDB and PostgreSQL queries.

Requirements:
- Currently pursuing a Bachelor's degree in Computer Science or related field.
- 1+ years of hands-on experience with TypeScript, JS, Node.js, and SQL.
- Familiarity with Docker and Git.

Preferred Qualifications:
- Experience with React, Redis, or Kubernetes.
- Prior internship experience in cloud infrastructure.
`;

describe('Job Description Intelligence & Matching API (/api/v1/jobs)', () => {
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

  async function createResumeForUser(
    userId: string,
    overrides: Partial<{
      originalFileName: string;
      skills: string[];
      educationDegree: string;
      educationField: string;
      experienceDesc: string;
      omitSections: boolean;
    }> = {},
  ) {
    const skills = overrides.skills ?? ['TypeScript', 'JavaScript', 'Node.js', 'MongoDB', 'Docker', 'Git'];
    return ResumeModel.create({
      userId,
      originalFileName: overrides.originalFileName ?? 'samay_resume.pdf',
      storedFileName: `${new mongoose.Types.ObjectId().toString()}.pdf`,
      fileType: 'pdf',
      mimeType: 'application/pdf',
      fileSize: 12000,
      storageKey: `${new mongoose.Types.ObjectId().toString()}.pdf`,
      extractedText: overrides.omitSections
        ? ''
        : `${skills.join(' ')} REST APIs Express.js PostgreSQL SQL Bachelor Computer Science`,
      parsedData: overrides.omitSections
        ? {
            personalInfo: {},
            education: [],
            experience: [],
            projects: [],
            skills: {
              languages: [],
              frameworks: [],
              libraries: [],
              databases: [],
              tools: [],
              other: [],
            },
            isManuallyEdited: false,
          }
        : {
            personalInfo: { fullName: 'Samay Patel' },
            education: [
              {
                institution: 'State University',
                degree: overrides.educationDegree ?? 'B.S.',
                fieldOfStudy: overrides.educationField ?? 'Computer Science',
              },
            ],
            experience: [
              {
                organization: 'CloudScale',
                role: 'Backend Intern',
                duration: '2025',
                description:
                  overrides.experienceDesc ??
                  'Built scalable REST APIs using TypeScript, Node.js, Express.js, and optimized MongoDB and PostgreSQL queries.',
              },
            ],
            projects: [],
            skills: {
              languages: skills,
              frameworks: [],
              libraries: [],
              databases: [],
              tools: [],
              other: [],
            },
            isManuallyEdited: false,
          },
      parsingStatus: 'completed',
      isPrimary: true,
    });
  }

  beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create();
    await mongoose.connect(mongoServer.getUri());
    app = createApp();
  });

  afterAll(async () => {
    await mongoose.disconnect();
    await mongoServer.stop();
  });

  beforeEach(async () => {
    await UserModel.deleteMany({});
    await JobModel.deleteMany({});
    await ResumeModel.deleteMany({});
    await JobAnalysisModel.deleteMany({});
  });

  describe('Job Management & Ownership', () => {
    it('creates, lists, retrieves, updates, changes status, and deletes a job', async () => {
      const { token } = await registerUser('jobowner@example.com');

      const createRes = await request(app)
        .post('/api/v1/jobs')
        .set('Authorization', `Bearer ${token}`)
        .send({
          title: 'Backend Software Intern',
          company: 'Acme Cloud',
          location: 'Remote',
          jobType: 'internship',
          applicationUrl: 'https://acme.example.com/jobs/1',
          description: SAMPLE_JD,
        });

      expect(createRes.status).toBe(201);
      const job = createRes.body.data.job;
      expect(job.title).toBe('Backend Software Intern');
      expect(job.status).toBe('saved');
      expect(job.extractedRequirements.requiredSkills).toContain('TypeScript');
      expect(job.extractedRequirements.preferredSkills).toContain('React');

      const listRes = await request(app)
        .get('/api/v1/jobs?search=Acme')
        .set('Authorization', `Bearer ${token}`);
      expect(listRes.status).toBe(200);
      expect(listRes.body.data.jobs).toHaveLength(1);

      const detailRes = await request(app)
        .get(`/api/v1/jobs/${job.id}`)
        .set('Authorization', `Bearer ${token}`);
      expect(detailRes.status).toBe(200);
      expect(detailRes.body.data.job.description).toContain('REST APIs');

      const patchRes = await request(app)
        .patch(`/api/v1/jobs/${job.id}`)
        .set('Authorization', `Bearer ${token}`)
        .send({ location: 'San Francisco, CA' });
      expect(patchRes.status).toBe(200);
      expect(patchRes.body.data.job.location).toBe('San Francisco, CA');

      const statusRes = await request(app)
        .patch(`/api/v1/jobs/${job.id}/status`)
        .set('Authorization', `Bearer ${token}`)
        .send({ status: 'interested' });
      expect(statusRes.status).toBe(200);
      expect(statusRes.body.data.job.status).toBe('interested');

      const delRes = await request(app)
        .delete(`/api/v1/jobs/${job.id}`)
        .set('Authorization', `Bearer ${token}`);
      expect(delRes.status).toBe(200);
    });

    it('rejects invalid job data, missing fields, and unauthenticated requests', async () => {
      const unauth = await request(app).get('/api/v1/jobs');
      expect(unauth.status).toBe(401);

      const { token } = await registerUser('invalidjob@example.com');
      const badRes = await request(app)
        .post('/api/v1/jobs')
        .set('Authorization', `Bearer ${token}`)
        .send({
          title: 'A',
          company: '',
          applicationUrl: 'javascript:alert(1)',
          description: 'Too short',
        });

      expect(badRes.status).toBe(400);
      expect(badRes.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('enforces ownership so another user cannot read, update, or delete a job', async () => {
      const owner = await registerUser('owner1@example.com');
      const other = await registerUser('other1@example.com');

      const createRes = await request(app)
        .post('/api/v1/jobs')
        .set('Authorization', `Bearer ${owner.token}`)
        .send({
          title: 'Platform Intern',
          company: 'CloudCo',
          description: SAMPLE_JD,
        });

      const jobId = createRes.body.data.job.id as string;

      await request(app)
        .get(`/api/v1/jobs/${jobId}`)
        .set('Authorization', `Bearer ${other.token}`)
        .expect(404);

      await request(app)
        .patch(`/api/v1/jobs/${jobId}`)
        .set('Authorization', `Bearer ${other.token}`)
        .send({ title: 'Hijacked' })
        .expect(404);

      await request(app)
        .delete(`/api/v1/jobs/${jobId}`)
        .set('Authorization', `Bearer ${other.token}`)
        .expect(404);
    });
  });

  describe('Job Description Parser', () => {
    it('extracts required/preferred skills, qualifications, experience, responsibilities, and deduplicates aliases', () => {
      const parsed = parseJobDescription(SAMPLE_JD);

      expect(parsed.requiredSkills).toEqual(
        expect.arrayContaining(['TypeScript', 'JavaScript', 'Node.js', 'SQL', 'Docker', 'Git']),
      );
      // JS alias should normalize to JavaScript without duplicating
      expect(
        parsed.requiredSkills.filter((s) => s.toLowerCase() === 'javascript'),
      ).toHaveLength(1);
      expect(parsed.preferredSkills).toEqual(
        expect.arrayContaining(['React', 'Redis', 'Kubernetes']),
      );
      expect(parsed.qualifications.length).toBeGreaterThan(0);
      expect(parsed.experienceRequirements.length).toBeGreaterThan(0);
      expect(parsed.responsibilities.length).toBeGreaterThan(0);
    });

    it('handles unstructured or empty job descriptions gracefully', () => {
      const emptyParsed = parseJobDescription('');
      expect(emptyParsed.requiredSkills).toEqual([]);
      expect(emptyParsed.keywords).toEqual([]);

      const unstructured = parseJobDescription(
        'Looking for a motivated builder familiar with Python and PostgreSQL.',
      );
      expect(unstructured.requiredSkills).toEqual(
        expect.arrayContaining(['Python', 'PostgreSQL']),
      );
      expect(unstructured.responsibilities).toEqual([]);
    });
  });

  describe('Deterministic Matching Engine', () => {
    it('scores full, partial, and zero matches accurately between 0 and 100', () => {
      const jobReq = parseJobDescription(SAMPLE_JD);

      const fullMatch = matchResumeToJob(
        {
          personalInfo: {},
          education: [{ degree: 'B.S.', fieldOfStudy: 'Computer Science' }],
          experience: [
            {
              role: 'Backend Intern',
              organization: 'TechCo',
              description:
                'Built scalable REST APIs using TypeScript, Node.js, Express.js, and optimized MongoDB and PostgreSQL queries. 1+ years experience with Docker and Git.',
            },
          ],
          projects: [],
          skills: {
            languages: ['TypeScript', 'JavaScript', 'SQL'],
            frameworks: ['React', 'Express.js'],
            libraries: ['Node.js'],
            databases: ['MongoDB', 'PostgreSQL', 'Redis'],
            tools: ['Docker', 'Git', 'Kubernetes'],
            other: ['REST APIs'],
          },
          isManuallyEdited: false,
        },
        'TypeScript JavaScript SQL React Express.js Node.js MongoDB PostgreSQL Redis Docker Git Kubernetes REST APIs Bachelor Computer Science',
        jobReq,
      );

      expect(fullMatch.overallScore).toBeGreaterThanOrEqual(80);
      expect(fullMatch.overallScore).toBeLessThanOrEqual(100);
      expect(fullMatch.missingRequiredSkills).toEqual([]);

      const partialMatch = matchResumeToJob(
        {
          personalInfo: {},
          education: [{ degree: 'B.S.', fieldOfStudy: 'Computer Science' }],
          experience: [],
          projects: [],
          skills: {
            languages: ['TypeScript', 'TS', 'ts'], // duplicates should not inflate score
            frameworks: [],
            libraries: [],
            databases: [],
            tools: [],
            other: [],
          },
          isManuallyEdited: false,
        },
        'TypeScript',
        jobReq,
      );

      expect(partialMatch.overallScore).toBeGreaterThan(0);
      expect(partialMatch.overallScore).toBeLessThan(fullMatch.overallScore);
      expect(partialMatch.matchedSkills).toEqual(['TypeScript']);
      expect(partialMatch.missingRequiredSkills.length).toBeGreaterThan(0);

      const zeroSkillMatch = matchResumeToJob(
        {
          personalInfo: {},
          education: [],
          experience: [],
          projects: [],
          skills: {
            languages: [],
            frameworks: [],
            libraries: [],
            databases: [],
            tools: [],
            other: [],
          },
          isManuallyEdited: false,
        },
        '',
        jobReq,
      );

      expect(zeroSkillMatch.overallScore).toBeGreaterThanOrEqual(0);
      expect(zeroSkillMatch.scoreBreakdown.requiredSkills.score).toBe(0);
    });

    it('handles empty job descriptions without crashing', () => {
      const emptyReq = parseJobDescription('');
      const result = matchResumeToJob(
        {
          personalInfo: {},
          education: [],
          experience: [],
          projects: [],
          skills: {
            languages: ['TypeScript'],
            frameworks: [],
            libraries: [],
            databases: [],
            tools: [],
            other: [],
          },
          isManuallyEdited: false,
        },
        'TypeScript',
        emptyReq,
      );

      expect(result.overallScore).toBeGreaterThanOrEqual(0);
      expect(result.overallScore).toBeLessThanOrEqual(100);
    });
  });

  describe('Analysis API Security & History', () => {
    it('analyzes owned resume against owned job, preserves history, and blocks cross-user access', async () => {
      const userA = await registerUser('usera@example.com', 'User A');
      const userB = await registerUser('userb@example.com', 'User B');

      const resumeA1 = await createResumeForUser(userA.userId, {
        originalFileName: 'resume_v1.pdf',
        skills: ['TypeScript', 'Node.js'],
      });
      const resumeA2 = await createResumeForUser(userA.userId, {
        originalFileName: 'resume_v2.pdf',
        skills: ['TypeScript', 'JavaScript', 'Node.js', 'SQL', 'Docker', 'Git', 'React'],
      });
      const resumeB = await createResumeForUser(userB.userId, {
        originalFileName: 'userb_resume.pdf',
      });

      const jobRes = await request(app)
        .post('/api/v1/jobs')
        .set('Authorization', `Bearer ${userA.token}`)
        .send({
          title: 'Backend Intern',
          company: 'ScaleTech',
          description: SAMPLE_JD,
        });
      const jobId = jobRes.body.data.job.id as string;

      // Cross-user resume analysis blocked
      const crossResumeRes = await request(app)
        .post(`/api/v1/jobs/${jobId}/analyze`)
        .set('Authorization', `Bearer ${userA.token}`)
        .send({ resumeId: resumeB._id.toString() });
      expect(crossResumeRes.status).toBe(404);

      // Cross-user job analysis blocked
      const crossJobRes = await request(app)
        .post(`/api/v1/jobs/${jobId}/analyze`)
        .set('Authorization', `Bearer ${userB.token}`)
        .send({ resumeId: resumeB._id.toString() });
      expect(crossJobRes.status).toBe(404);

      // Run two analyses for userA with different resumes
      const analysis1Res = await request(app)
        .post(`/api/v1/jobs/${jobId}/analyze`)
        .set('Authorization', `Bearer ${userA.token}`)
        .send({ resumeId: resumeA1._id.toString() });
      expect(analysis1Res.status).toBe(201);

      const analysis2Res = await request(app)
        .post(`/api/v1/jobs/${jobId}/analyze`)
        .set('Authorization', `Bearer ${userA.token}`)
        .send({ resumeId: resumeA2._id.toString() });
      expect(analysis2Res.status).toBe(201);
      expect(analysis2Res.body.data.analysis.overallScore).toBeGreaterThanOrEqual(
        analysis1Res.body.data.analysis.overallScore,
      );

      // History preserves both analyses
      const historyRes = await request(app)
        .get(`/api/v1/jobs/${jobId}/analyses`)
        .set('Authorization', `Bearer ${userA.token}`);
      expect(historyRes.status).toBe(200);
      expect(historyRes.body.data.analyses).toHaveLength(2);

      const analysisId = analysis1Res.body.data.analysis.id as string;

      // Owner can retrieve specific analysis
      const singleRes = await request(app)
        .get(`/api/v1/analyses/${analysisId}`)
        .set('Authorization', `Bearer ${userA.token}`);
      expect(singleRes.status).toBe(200);
      expect(singleRes.body.data.analysis.id).toBe(analysisId);

      // Another user cannot retrieve analysis
      await request(app)
        .get(`/api/v1/analyses/${analysisId}`)
        .set('Authorization', `Bearer ${userB.token}`)
        .expect(404);
    });
  });
});
