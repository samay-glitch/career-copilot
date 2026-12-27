import { create } from 'zustand';
import { extractApiErrorMessage } from '@/services/authService';
import {
  deleteJobApi,
  listJobsApi,
  updateJobStatusApi,
} from '@/services/jobService';
import type { JobStatus, JobSummary } from '@/types/job';

interface JobState {
  jobs: JobSummary[];
  isLoading: boolean;
  error: string | null;
  fetchJobs: () => Promise<void>;
  updateStatus: (id: string, status: JobStatus) => Promise<void>;
  deleteJob: (id: string) => Promise<void>;
}

export const useJobStore = create<JobState>((set) => ({
  jobs: [],
  isLoading: false,
  error: null,

  fetchJobs: async () => {
    set({ isLoading: true, error: null });
    try {
      const jobs = await listJobsApi();
      set({ jobs });
    } catch (error) {
      set({
        error: extractApiErrorMessage(error, 'Failed to load saved jobs.'),
      });
    } finally {
      set({ isLoading: false });
    }
  },

  updateStatus: async (id: string, status: JobStatus) => {
    const updated = await updateJobStatusApi(id, status);
    set((state) => ({
      jobs: state.jobs.map((job) => (job.id === updated.id ? updated : job)),
    }));
  },

  deleteJob: async (id: string) => {
    await deleteJobApi(id);
    set((state) => ({
      jobs: state.jobs.filter((job) => job.id !== id),
    }));
  },
}));
