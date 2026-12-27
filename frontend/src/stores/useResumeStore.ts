import { create } from 'zustand';
import { extractApiErrorMessage } from '@/services/authService';
import {
  deleteResumeApi,
  listResumesApi,
  setPrimaryResumeApi,
  uploadResumeApi,
} from '@/services/resumeService';
import type { ResumeDetail, ResumeSummary } from '@/types/resume';

interface ResumeState {
  resumes: ResumeSummary[];
  isLoadingList: boolean;
  isUploading: boolean;
  uploadProgress: number;
  error: string | null;
  fetchResumes: () => Promise<void>;
  uploadResume: (file: File) => Promise<ResumeDetail>;
  setPrimaryResume: (id: string) => Promise<void>;
  deleteResume: (id: string) => Promise<void>;
  syncUpdatedResume: (updated: ResumeSummary) => void;
  clearError: () => void;
}

export const useResumeStore = create<ResumeState>((set, get) => ({
  resumes: [],
  isLoadingList: false,
  isUploading: false,
  uploadProgress: 0,
  error: null,

  clearError: () => set({ error: null }),

  fetchResumes: async () => {
    set({ isLoadingList: true, error: null });
    try {
      const resumes = await listResumesApi();
      set({ resumes });
    } catch (error) {
      set({
        error: extractApiErrorMessage(error, 'Failed to load resumes.'),
      });
    } finally {
      set({ isLoadingList: false });
    }
  },

  uploadResume: async (file: File) => {
    if (get().isUploading) {
      throw new Error('An upload is already in progress.');
    }

    set({ isUploading: true, uploadProgress: 0, error: null });
    try {
      const detail = await uploadResumeApi(file, (percent) => {
        set({ uploadProgress: percent });
      });
      await get().fetchResumes();
      return detail;
    } finally {
      set({ isUploading: false, uploadProgress: 0 });
    }
  },

  setPrimaryResume: async (id: string) => {
    const updated = await setPrimaryResumeApi(id);
    set((state) => ({
      resumes: state.resumes.map((item) =>
        item.id === updated.id
          ? { ...updated, isPrimary: true }
          : { ...item, isPrimary: false },
      ),
    }));
  },

  deleteResume: async (id: string) => {
    await deleteResumeApi(id);
    await get().fetchResumes();
  },

  syncUpdatedResume: (updated: ResumeSummary) => {
    set((state) => ({
      resumes: state.resumes.map((item) =>
        item.id === updated.id ? { ...item, ...updated } : item,
      ),
    }));
  },
}));
