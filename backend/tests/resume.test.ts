import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import type { Express } from 'express';
import { createApp } from '../src/app';
import { env } from '../src/config/env';
import { ResumeModel } from '../src/models/Resume';
import { UserModel } from '../src/models/User';
import { parseResumeText } from '../src/services/resumeParser.service';

function createMinimalPdfBuffer(lines: string[]): Buffer {
  const escapedLines = lines.map((line) =>
    line.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)'),
  );

  const textOps = escapedLines
    .map((line, index) => (index === 0 ? `(${line}) Tj` : `0 -14 Td (${line}) Tj`))
    .join('\n');

  const streamContent = `BT\n/F1 11 Tf\n72 740 Td\n${textOps}\nET\n`;

  const objects = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n',
    `4 0 obj\n<< /Length ${Buffer.byteLength(streamContent, 'ascii')} >>\nstream\n${streamContent}endstream\nendobj\n`,
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
  ];

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];

  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, 'ascii'));
    pdf += obj;
  }

  const xrefStart = Buffer.byteLength(pdf, 'ascii');
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i < offsets.length; i += 1) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`;

  return Buffer.from(pdf, 'ascii');
}

function buildStoredZip(entries: Array<{ name: string; content: string }>): Buffer {
  const localChunks: Buffer[] = [];
  const centralChunks: Buffer[] = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBuf = Buffer.from(entry.name, 'utf8');
    const dataBuf = Buffer.from(entry.content, 'utf8');
    const crc = zlib.crc32(dataBuf) >>> 0;

    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0);
    localHeader.writeUInt16LE(20, 4);
    localHeader.writeUInt16LE(0, 6);
    localHeader.writeUInt16LE(0, 8);
    localHeader.writeUInt16LE(0, 10);
    localHeader.writeUInt16LE(0, 12);
    localHeader.writeUInt32LE(crc, 14);
    localHeader.writeUInt32LE(dataBuf.length, 18);
    localHeader.writeUInt32LE(dataBuf.length, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28);

    localChunks.push(localHeader, nameBuf, dataBuf);

    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0);
    centralHeader.writeUInt16LE(20, 4);
    centralHeader.writeUInt16LE(20, 6);
    centralHeader.writeUInt16LE(0, 8);
    centralHeader.writeUInt16LE(0, 10);
    centralHeader.writeUInt16LE(0, 12);
    centralHeader.writeUInt16LE(0, 14);
    centralHeader.writeUInt32LE(crc, 16);
    centralHeader.writeUInt32LE(dataBuf.length, 20);
    centralHeader.writeUInt32LE(dataBuf.length, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt16LE(0, 30);
    centralHeader.writeUInt16LE(0, 32);
    centralHeader.writeUInt16LE(0, 34);
    centralHeader.writeUInt16LE(0, 36);
    centralHeader.writeUInt32LE(0, 38);
    centralHeader.writeUInt32LE(offset, 42);

    centralChunks.push(centralHeader, nameBuf);
    offset += localHeader.length + nameBuf.length + dataBuf.length;
  }

  const centralDir = Buffer.concat(centralChunks);
  const endRecord = Buffer.alloc(22);
  endRecord.writeUInt32LE(0x06054b50, 0);
  endRecord.writeUInt16LE(0, 4);
  endRecord.writeUInt16LE(0, 6);
  endRecord.writeUInt16LE(entries.length, 8);
  endRecord.writeUInt16LE(entries.length, 10);
  endRecord.writeUInt32LE(centralDir.length, 12);
  endRecord.writeUInt32LE(offset, 16);
  endRecord.writeUInt16LE(0, 20);

  return Buffer.concat([...localChunks, centralDir, endRecord]);
}

function createMinimalDocxBuffer(paragraphs: string[]): Buffer {
  const escapeXml = (s: string) =>
    s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

  const bodyXml = paragraphs
    .map((p) => `<w:p><w:r><w:t>${escapeXml(p)}</w:t></w:r></w:p>`)
    .join('');

  const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>${bodyXml}</w:body>
</w:document>`;

  const contentTypesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
</Types>`;

  const relsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`;

  return buildStoredZip([
    { name: '[Content_Types].xml', content: contentTypesXml },
    { name: '_rels/.rels', content: relsXml },
    { name: 'word/document.xml', content: documentXml },
  ]);
}

const SAMPLE_RESUME_LINES = [
  'Aarav Sharma',
  'aarav.sharma@example.com | +1 (555) 234-5678 | Seattle, WA',
  'linkedin.com/in/aaravsharma | github.com/aaravsharma | https://aarav.dev',
  'EDUCATION',
  'State University of Technology',
  'B.S. in Computer Science | 2023 - 2027 | CGPA: 3.85/4.0',
  'EXPERIENCE',
  'Software Engineering Intern | CloudScale Inc | May 2025 - Aug 2025',
  '- Built REST APIs with Node.js, Express, TypeScript, and MongoDB',
  'PROJECTS',
  'Career Copilot | React, TypeScript, Node.js, MongoDB',
  'Built an application tracker and deterministic resume parser.',
  'SKILLS',
  'Languages: TypeScript, Python, Java, SQL',
  'Frameworks & Tools: React, Express.js, Tailwind CSS, Docker, Git, PostgreSQL',
];

describe('Resume Intelligence API (/api/v1/resumes)', () => {
  let mongoServer: MongoMemoryServer;
  let app: Express;
  let tempStorageDir: string;

  async function registerAndGetToken(email: string, name = 'Test User'): Promise<string> {
    const res = await request(app).post('/api/v1/auth/register').send({
      name,
      email,
      password: 'Password123!',
    });
    return res.body.data.accessToken as string;
  }

  beforeAll(async () => {
    tempStorageDir = await fs.mkdtemp(path.join(os.tmpdir(), 'cc-resume-test-'));
    env.RESUME_STORAGE_DIR = tempStorageDir;

    mongoServer = await MongoMemoryServer.create();
    await mongoose.connect(mongoServer.getUri());
    app = createApp();
  });

  afterAll(async () => {
    await mongoose.disconnect();
    await mongoServer.stop();
    await fs.rm(tempStorageDir, { recursive: true, force: true });
  });

  beforeEach(async () => {
    await UserModel.deleteMany({});
    await ResumeModel.deleteMany({});
  });

  describe('Upload & Validation', () => {
    it('uploads and parses a valid PDF resume', async () => {
      const token = await registerAndGetToken('pdf@example.com');
      const pdfBuffer = createMinimalPdfBuffer(SAMPLE_RESUME_LINES);

      const res = await request(app)
        .post('/api/v1/resumes')
        .set('Authorization', `Bearer ${token}`)
        .attach('resume', pdfBuffer, {
          filename: 'aarav_resume.pdf',
          contentType: 'application/pdf',
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      const resume = res.body.data.resume;
      expect(resume.originalFileName).toBe('aarav_resume.pdf');
      expect(resume.fileType).toBe('pdf');
      expect(resume.parsingStatus).toBe('completed');
      expect(resume.isPrimary).toBe(true);
      expect(resume.storageKey).toBeUndefined();
      expect(resume.storagePath).toBeUndefined();
      expect(resume.parsedData.personalInfo.email).toBe('aarav.sharma@example.com');
      expect(resume.parsedData.skills.languages).toContain('TypeScript');
    });

    it('uploads and parses a valid DOCX resume', async () => {
      const token = await registerAndGetToken('docx@example.com');
      const docxBuffer = createMinimalDocxBuffer(SAMPLE_RESUME_LINES);

      const res = await request(app)
        .post('/api/v1/resumes')
        .set('Authorization', `Bearer ${token}`)
        .attach('resume', docxBuffer, {
          filename: 'aarav_resume.docx',
          contentType:
            'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        });

      expect(res.status).toBe(201);
      expect(res.body.data.resume.fileType).toBe('docx');
      expect(res.body.data.resume.parsingStatus).toBe('completed');
      expect(res.body.data.resume.parsedData.personalInfo.fullName).toBe('Aarav Sharma');
      expect(res.body.data.resume.parsedData.education.length).toBeGreaterThan(0);
    });

    it('rejects unsupported file types', async () => {
      const token = await registerAndGetToken('unsupported@example.com');
      const res = await request(app)
        .post('/api/v1/resumes')
        .set('Authorization', `Bearer ${token}`)
        .attach('resume', Buffer.from('plain text resume'), {
          filename: 'resume.txt',
          contentType: 'text/plain',
        });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('UNSUPPORTED_FILE_TYPE');
    });

    it('rejects oversized files (> 5 MB)', async () => {
      const token = await registerAndGetToken('oversized@example.com');
      const largeBuffer = Buffer.concat([
        Buffer.from('%PDF-1.4\n'),
        Buffer.alloc(5 * 1024 * 1024 + 100, 0x20),
      ]);

      const res = await request(app)
        .post('/api/v1/resumes')
        .set('Authorization', `Bearer ${token}`)
        .attach('resume', largeBuffer, {
          filename: 'huge.pdf',
          contentType: 'application/pdf',
        });

      expect(res.status).toBe(413);
      expect(res.body.error.code).toBe('FILE_TOO_LARGE');
    });

    it('rejects corrupted PDF documents', async () => {
      const token = await registerAndGetToken('corrupted@example.com');
      const badPdf = Buffer.from('%PDF-1.4\nnot-actually-valid-pdf-objects');

      const res = await request(app)
        .post('/api/v1/resumes')
        .set('Authorization', `Bearer ${token}`)
        .attach('resume', badPdf, {
          filename: 'corrupt.pdf',
          contentType: 'application/pdf',
        });

      expect(res.status).toBe(422);
      expect(res.body.error.code).toBe('DOCUMENT_PARSE_ERROR');
    });

    it('rejects empty files and documents with no extractable text', async () => {
      const token = await registerAndGetToken('empty@example.com');

      const emptyRes = await request(app)
        .post('/api/v1/resumes')
        .set('Authorization', `Bearer ${token}`)
        .attach('resume', Buffer.alloc(0), {
          filename: 'empty.pdf',
          contentType: 'application/pdf',
        });
      expect(emptyRes.status).toBe(400);
      expect(emptyRes.body.error.code).toBe('EMPTY_FILE');

      const blankDocx = createMinimalDocxBuffer(['   ']);
      const noTextRes = await request(app)
        .post('/api/v1/resumes')
        .set('Authorization', `Bearer ${token}`)
        .attach('resume', blankDocx, {
          filename: 'blank.docx',
          contentType:
            'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        });
      expect(noTextRes.status).toBe(422);
      expect(noTextRes.body.error.code).toBe('NO_EXTRACTABLE_TEXT');
    });

    it('rejects unauthenticated requests', async () => {
      const res = await request(app).get('/api/v1/resumes');
      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
    });
  });

  describe('Ownership & Access Control', () => {
    it('allows owner access and blocks another user from reading, editing, or deleting', async () => {
      const ownerToken = await registerAndGetToken('owner@example.com', 'Owner');
      const otherToken = await registerAndGetToken('other@example.com', 'Other');

      const uploadRes = await request(app)
        .post('/api/v1/resumes')
        .set('Authorization', `Bearer ${ownerToken}`)
        .attach('resume', createMinimalDocxBuffer(SAMPLE_RESUME_LINES), {
          filename: 'owner.docx',
          contentType:
            'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        });

      const resumeId = uploadRes.body.data.resume.id as string;

      const ownerGet = await request(app)
        .get(`/api/v1/resumes/${resumeId}`)
        .set('Authorization', `Bearer ${ownerToken}`);
      expect(ownerGet.status).toBe(200);

      const otherGet = await request(app)
        .get(`/api/v1/resumes/${resumeId}`)
        .set('Authorization', `Bearer ${otherToken}`);
      expect(otherGet.status).toBe(404);

      const otherPatch = await request(app)
        .patch(`/api/v1/resumes/${resumeId}/analysis`)
        .set('Authorization', `Bearer ${otherToken}`)
        .send({ personalInfo: { fullName: 'Hijacked' } });
      expect(otherPatch.status).toBe(404);

      const otherDelete = await request(app)
        .delete(`/api/v1/resumes/${resumeId}`)
        .set('Authorization', `Bearer ${otherToken}`);
      expect(otherDelete.status).toBe(404);
    });
  });

  describe('Deterministic Parsing', () => {
    it('extracts personal info, education, experience, projects, and skills', () => {
      const parsed = parseResumeText(SAMPLE_RESUME_LINES.join('\n'));

      expect(parsed.personalInfo.fullName).toBe('Aarav Sharma');
      expect(parsed.personalInfo.email).toBe('aarav.sharma@example.com');
      expect(parsed.personalInfo.linkedinUrl).toBe('https://linkedin.com/in/aaravsharma');
      expect(parsed.personalInfo.githubUrl).toBe('https://github.com/aaravsharma');
      expect(parsed.personalInfo.portfolioUrl).toBe('https://aarav.dev');

      expect(parsed.education[0]?.institution).toContain('State University of Technology');
      expect(parsed.education[0]?.degree).toBe('B.S.');
      expect(parsed.education[0]?.startYear).toBe('2023');
      expect(parsed.education[0]?.endYear).toBe('2027');
      expect(parsed.education[0]?.grade).toBe('3.85/4.0');

      expect(parsed.experience[0]?.role).toBe('Software Engineering Intern');
      expect(parsed.experience[0]?.organization).toBe('CloudScale Inc');
      expect(parsed.experience[0]?.duration).toBe('May 2025 - Aug 2025');

      expect(parsed.projects[0]?.name).toBe('Career Copilot');
      expect(parsed.projects[0]?.technologies).toContain('React');

      expect(parsed.skills.languages).toEqual(
        expect.arrayContaining(['TypeScript', 'Python', 'Java', 'SQL']),
      );
      expect(parsed.skills.databases).toContain('MongoDB');
      expect(parsed.skills.databases).toContain('PostgreSQL');
      expect(parsed.confidence?.overall).toBeGreaterThan(0.5);
    });

    it('handles missing sections and unstructured text without inventing fields', () => {
      const parsed = parseResumeText(
        'Unstructured document mentioning TypeScript and Docker only.',
      );

      expect(parsed.personalInfo.fullName).toBeUndefined();
      expect(parsed.personalInfo.email).toBeUndefined();
      expect(parsed.education).toEqual([]);
      expect(parsed.experience).toEqual([]);
      expect(parsed.projects).toEqual([]);
      expect(parsed.skills.languages).toContain('TypeScript');
      expect(parsed.skills.tools).toContain('Docker');
    });
  });

  describe('Resume Management', () => {
    it('lists resumes, retrieves analysis, edits manually, switches primary, and deletes with file cleanup', async () => {
      const token = await registerAndGetToken('manage@example.com');
      const docx = createMinimalDocxBuffer(SAMPLE_RESUME_LINES);

      const first = await request(app)
        .post('/api/v1/resumes')
        .set('Authorization', `Bearer ${token}`)
        .attach('resume', docx, {
          filename: 'first.docx',
          contentType:
            'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        });
      const second = await request(app)
        .post('/api/v1/resumes')
        .set('Authorization', `Bearer ${token}`)
        .attach('resume', docx, {
          filename: 'second.docx',
          contentType:
            'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        });

      const firstId = first.body.data.resume.id as string;
      const secondId = second.body.data.resume.id as string;

      const listRes = await request(app)
        .get('/api/v1/resumes')
        .set('Authorization', `Bearer ${token}`);
      expect(listRes.status).toBe(200);
      expect(listRes.body.data.resumes).toHaveLength(2);

      const analysisRes = await request(app)
        .get(`/api/v1/resumes/${firstId}/analysis`)
        .set('Authorization', `Bearer ${token}`);
      expect(analysisRes.status).toBe(200);
      expect(analysisRes.body.data.parsedData.personalInfo.fullName).toBe('Aarav Sharma');

      const editRes = await request(app)
        .patch(`/api/v1/resumes/${firstId}/analysis`)
        .set('Authorization', `Bearer ${token}`)
        .send({
          personalInfo: { fullName: 'Aarav S. Sharma', location: 'San Francisco, CA' },
        });
      expect(editRes.status).toBe(200);
      expect(editRes.body.data.resume.isManuallyEdited).toBe(true);
      expect(editRes.body.data.resume.parsedData.personalInfo.fullName).toBe(
        'Aarav S. Sharma',
      );

      // Reject protected fields on analysis edit
      const tamperRes = await request(app)
        .patch(`/api/v1/resumes/${firstId}/analysis`)
        .set('Authorization', `Bearer ${token}`)
        .send({ userId: 'evil', storageKey: 'hacked' });
      expect(tamperRes.status).toBe(400);

      // Switch primary resume
      const primaryRes = await request(app)
        .patch(`/api/v1/resumes/${secondId}/primary`)
        .set('Authorization', `Bearer ${token}`);
      expect(primaryRes.status).toBe(200);
      expect(primaryRes.body.data.resume.isPrimary).toBe(true);

      const refreshedFirst = await ResumeModel.findById(firstId);
      expect(refreshedFirst?.isPrimary).toBe(false);

      // Verify stored file exists before delete and is removed after delete
      const secondDoc = await ResumeModel.findById(secondId).select('+storageKey');
      const storedPath = path.join(tempStorageDir, secondDoc!.storageKey);
      await expect(fs.stat(storedPath)).resolves.toBeDefined();

      const delRes = await request(app)
        .delete(`/api/v1/resumes/${secondId}`)
        .set('Authorization', `Bearer ${token}`);
      expect(delRes.status).toBe(200);

      await expect(fs.stat(storedPath)).rejects.toThrow();
      const promotedFirst = await ResumeModel.findById(firstId);
      expect(promotedFirst?.isPrimary).toBe(true);
    });
  });
});
