import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  Check,
  Copy,
  MessageSquare,
  Plus,
  Send,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { EmptyState } from '@/components/common/EmptyState';
import { LoadingState } from '@/components/common/LoadingState';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import {
  createConversationApi,
  deleteConversationApi,
  generateBulletsApi,
  getConversationApi,
  listBulletHistoryApi,
  listConversationsApi,
  selectBulletAlternativeApi,
  sendMessageApi,
} from '@/services/aiService';
import { extractApiErrorMessage } from '@/services/authService';
import { useJobStore } from '@/stores/useJobStore';
import { useResumeStore } from '@/stores/useResumeStore';
import type {
  BulletStyle,
  CareerConversationDetail,
  CareerConversationSummary,
  ResumeBulletGeneration,
} from '@/types/ai';
import { formatShortDate } from '@/utils/formatters';

type AssistantTab = 'bullets' | 'chat';

const STYLE_OPTIONS: Array<{ value: BulletStyle; label: string }> = [
  { value: 'concise-technical', label: 'Concise & Technical' },
  { value: 'achievement-focused', label: 'Achievement-Focused' },
  { value: 'professional', label: 'Professional' },
  { value: 'software-engineering', label: 'Software Engineering' },
  { value: 'internship-focused', label: 'Internship Application' },
];

export function ResumeAssistantPage() {
  const [activeTab, setActiveTab] = useState<AssistantTab>('bullets');

  const resumes = useResumeStore((state) => state.resumes);
  const fetchResumes = useResumeStore((state) => state.fetchResumes);
  const jobs = useJobStore((state) => state.jobs);
  const fetchJobs = useJobStore((state) => state.fetchJobs);

  // Bullet Assistant state
  const [selectedResumeId, setSelectedResumeId] = useState('');
  const [originalText, setOriginalText] = useState('');
  const [additionalContext, setAdditionalContext] = useState('');
  const [style, setStyle] = useState<BulletStyle>('concise-technical');
  const [currentGeneration, setCurrentGeneration] =
    useState<ResumeBulletGeneration | null>(null);
  const [bulletHistory, setBulletHistory] = useState<ResumeBulletGeneration[]>([]);
  const [isGeneratingBullets, setIsGeneratingBullets] = useState(false);
  const [bulletError, setBulletError] = useState<string | null>(null);
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);

  // Career Chat state
  const [conversations, setConversations] = useState<CareerConversationSummary[]>([]);
  const [activeConv, setActiveConv] = useState<CareerConversationDetail | null>(null);
  const [chatResumeId, setChatResumeId] = useState('');
  const [chatJobId, setChatJobId] = useState('');
  const [messageInput, setMessageInput] = useState('');
  const [isLoadingChat, setIsLoadingChat] = useState(false);
  const [isSendingMsg, setIsSendingMsg] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);

  const loadInitialData = useCallback(async () => {
    await Promise.all([fetchResumes(), fetchJobs()]);
    try {
      const [bHist, convs] = await Promise.all([
        listBulletHistoryApi(),
        listConversationsApi(),
      ]);
      setBulletHistory(bHist);
      if (bHist.length > 0) {
        setCurrentGeneration(bHist[0]);
      }
      setConversations(convs);
      if (convs.length > 0) {
        const detail = await getConversationApi(convs[0].id);
        setActiveConv(detail);
      }
    } catch {
      // Non-fatal
    }
  }, [fetchResumes, fetchJobs]);

  useEffect(() => {
    void loadInitialData();
  }, [loadInitialData]);

  async function handleGenerateBullets(event: FormEvent) {
    event.preventDefault();
    setBulletError(null);

    if (originalText.trim().length < 10) {
      setBulletError('Please enter at least 10 characters to improve.');
      return;
    }

    setIsGeneratingBullets(true);
    try {
      const created = await generateBulletsApi({
        ...(selectedResumeId ? { resumeId: selectedResumeId } : {}),
        originalText: originalText.trim(),
        ...(additionalContext.trim()
          ? { additionalContext: additionalContext.trim() }
          : {}),
        style,
      });
      setCurrentGeneration(created);
      setBulletHistory((prev) => [created, ...prev]);
    } catch (err) {
      setBulletError(
        extractApiErrorMessage(err, 'Failed to generate bullet alternatives.'),
      );
    } finally {
      setIsGeneratingBullets(false);
    }
  }

  async function handleSelectBullet(bullet: string) {
    if (!currentGeneration) {
      return;
    }
    try {
      const updated = await selectBulletAlternativeApi(currentGeneration.id, bullet);
      setCurrentGeneration(updated);
      setBulletHistory((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item)),
      );
    } catch (err) {
      setBulletError(extractApiErrorMessage(err, 'Failed to save selection.'));
    }
  }

  async function handleCopyBullet(bullet: string, index: number) {
    try {
      await navigator.clipboard.writeText(bullet);
      setCopiedIndex(index);
      setTimeout(() => setCopiedIndex(null), 1500);
    } catch {
      // Clipboard fallback ignored
    }
  }

  async function handleNewConversation() {
    setChatError(null);
    setIsLoadingChat(true);
    try {
      const created = await createConversationApi({
        ...(chatResumeId ? { resumeId: chatResumeId } : {}),
        ...(chatJobId ? { jobId: chatJobId } : {}),
      });
      setActiveConv(created);
      setConversations((prev) => [
        {
          id: created.id,
          title: created.title,
          contextReferences: created.contextReferences,
          messageCount: 0,
          createdAt: created.createdAt,
          updatedAt: created.updatedAt,
        },
        ...prev,
      ]);
    } catch (err) {
      setChatError(extractApiErrorMessage(err, 'Failed to create conversation.'));
    } finally {
      setIsLoadingChat(false);
    }
  }

  async function handleSelectConversation(id: string) {
    setChatError(null);
    setIsLoadingChat(true);
    try {
      const detail = await getConversationApi(id);
      setActiveConv(detail);
      setChatResumeId(detail.contextReferences.resumeId ?? '');
      setChatJobId(detail.contextReferences.jobId ?? '');
    } catch (err) {
      setChatError(extractApiErrorMessage(err, 'Failed to load conversation.'));
    } finally {
      setIsLoadingChat(false);
    }
  }

  async function handleSendMessage(event: FormEvent) {
    event.preventDefault();
    if (!messageInput.trim() || isSendingMsg) {
      return;
    }

    setChatError(null);
    setIsSendingMsg(true);
    try {
      let targetConvId = activeConv?.id;
      if (!targetConvId) {
        const created = await createConversationApi({
          ...(chatResumeId ? { resumeId: chatResumeId } : {}),
          ...(chatJobId ? { jobId: chatJobId } : {}),
        });
        targetConvId = created.id;
      }

      const res = await sendMessageApi(targetConvId, {
        content: messageInput.trim(),
        ...(chatResumeId ? { resumeId: chatResumeId } : {}),
        ...(chatJobId ? { jobId: chatJobId } : {}),
      });
      setActiveConv(res.conversation);
      setMessageInput('');
      const updatedList = await listConversationsApi();
      setConversations(updatedList);
    } catch (err) {
      setChatError(extractApiErrorMessage(err, 'Failed to send message.'));
    } finally {
      setIsSendingMsg(false);
    }
  }

  async function handleDeleteConversation(id: string) {
    setChatError(null);
    try {
      await deleteConversationApi(id);
      const remaining = conversations.filter((c) => c.id !== id);
      setConversations(remaining);
      if (activeConv?.id === id) {
        setActiveConv(null);
      }
    } catch (err) {
      setChatError(extractApiErrorMessage(err, 'Failed to delete conversation.'));
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-2xl">
            AI Resume &amp; Career Assistant
          </h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Improve resume bullet points or ask context-aware career questions grounded in your data.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            size="sm"
            variant={activeTab === 'bullets' ? 'primary' : 'outline'}
            leftIcon={<Sparkles className="h-3.5 w-3.5" />}
            onClick={() => setActiveTab('bullets')}
          >
            Bullet Assistant
          </Button>
          <Button
            type="button"
            size="sm"
            variant={activeTab === 'chat' ? 'primary' : 'outline'}
            leftIcon={<MessageSquare className="h-3.5 w-3.5" />}
            onClick={() => setActiveTab('chat')}
          >
            Career Chat
          </Button>
        </div>
      </div>

      {activeTab === 'bullets' ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          {/* Bullet Generator Form */}
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle>Resume Bullet-Point Assistant</CardTitle>
              <CardDescription>
                Generates multiple grounded alternatives without inventing metrics or unmentioned tools
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <form onSubmit={(e) => void handleGenerateBullets(e)} className="space-y-4">
                {bulletError && (
                  <div
                    role="alert"
                    className="rounded-lg border border-rose-200/80 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-200"
                  >
                    {bulletError}
                  </div>
                )}

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-medium text-[var(--text-secondary)]">
                      Associate Resume (optional)
                    </label>
                    <select
                      value={selectedResumeId}
                      onChange={(e) => setSelectedResumeId(e.target.value)}
                      className="h-9 rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)]"
                    >
                      <option value="">None selected</option>
                      {resumes.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.originalFileName}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-medium text-[var(--text-secondary)]">
                      Writing Style
                    </label>
                    <select
                      value={style}
                      onChange={(e) => setStyle(e.target.value as BulletStyle)}
                      className="h-9 rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)]"
                    >
                      {STYLE_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-medium text-[var(--text-secondary)]">
                    Original Experience or Project Description
                  </label>
                  <textarea
                    rows={4}
                    placeholder="e.g. Worked on backend APIs in Node.js and fixed database queries for the dashboard."
                    value={originalText}
                    onChange={(e) => setOriginalText(e.target.value)}
                    className="w-full rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] p-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                  />
                </div>

                <Input
                  label="Additional Context (optional)"
                  placeholder="e.g. Used TypeScript, Express, and MongoDB; collaborated with 3 teammates"
                  value={additionalContext}
                  onChange={(e) => setAdditionalContext(e.target.value)}
                />

                <div className="flex justify-end">
                  <Button
                    type="submit"
                    variant="primary"
                    size="md"
                    isLoading={isGeneratingBullets}
                    disabled={isGeneratingBullets}
                    leftIcon={<Sparkles className="h-4 w-4" />}
                  >
                    Generate Alternatives
                  </Button>
                </div>
              </form>

              {currentGeneration && (
                <div className="space-y-3 border-t border-[var(--border-subtle)] pt-4">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-semibold text-[var(--text-primary)]">
                      Generated Alternatives
                    </p>
                    <Badge variant="neutral">{currentGeneration.style}</Badge>
                  </div>

                  {currentGeneration.generatedAlternatives.map((alt, idx) => {
                    const isSelected =
                      currentGeneration.selectedAlternative === alt.bullet;
                    return (
                      <div
                        key={idx}
                        className="rounded-lg border border-[var(--border-default)] bg-[var(--bg-canvas)] p-4 text-xs"
                      >
                        <p className="text-sm font-medium text-[var(--text-primary)]">
                          {alt.bullet}
                        </p>
                        <p className="mt-2 text-[var(--text-secondary)]">
                          {alt.explanation}
                        </p>
                        {alt.missingInfoPlaceholders.length > 0 && (
                          <div className="mt-2 flex flex-wrap items-center gap-1.5">
                            <span className="text-[11px] font-medium text-amber-700 dark:text-amber-300">
                              Optional placeholders:
                            </span>
                            {alt.missingInfoPlaceholders.map((p) => (
                              <Badge key={p} variant="warning">
                                {p}
                              </Badge>
                            ))}
                          </div>
                        )}

                        <div className="mt-3 flex flex-wrap items-center gap-2">
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            leftIcon={
                              copiedIndex === idx ? (
                                <Check className="h-3.5 w-3.5 text-emerald-600" />
                              ) : (
                                <Copy className="h-3.5 w-3.5" />
                              )
                            }
                            onClick={() => void handleCopyBullet(alt.bullet, idx)}
                          >
                            {copiedIndex === idx ? 'Copied' : 'Copy'}
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant={isSelected ? 'primary' : 'outline'}
                            onClick={() => void handleSelectBullet(alt.bullet)}
                          >
                            {isSelected ? 'Saved Selection' : 'Save Selection'}
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Bullet History */}
          <Card>
            <CardHeader>
              <CardTitle>Recent Generations</CardTitle>
              <CardDescription>Revisit past bullet improvements</CardDescription>
            </CardHeader>
            <CardContent className="divide-y divide-[var(--border-subtle)] p-0">
              {bulletHistory.length === 0 ? (
                <p className="p-5 text-xs text-[var(--text-muted)]">
                  No bullet generations yet.
                </p>
              ) : (
                bulletHistory.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setCurrentGeneration(item)}
                    className="flex w-full flex-col gap-1 px-5 py-3.5 text-left transition-colors hover:bg-[var(--bg-hover)]/50 cursor-pointer"
                  >
                    <p className="line-clamp-2 text-xs font-medium text-[var(--text-primary)]">
                      {item.originalText}
                    </p>
                    <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)]">
                      <span>{item.style}</span>
                      <span>{formatShortDate(item.createdAt)}</span>
                    </div>
                  </button>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      ) : (
        /* Conversational Career Assistant */
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-4">
          {/* Conversation List */}
          <Card className="lg:col-span-1">
            <CardHeader className="flex-row items-center justify-between">
              <CardTitle>Conversations</CardTitle>
              <Button
                type="button"
                variant="primary"
                size="sm"
                leftIcon={<Plus className="h-3.5 w-3.5" />}
                onClick={() => void handleNewConversation()}
              >
                New
              </Button>
            </CardHeader>
            <CardContent className="divide-y divide-[var(--border-subtle)] p-0">
              {conversations.length === 0 ? (
                <p className="p-4 text-xs text-[var(--text-muted)]">
                  No conversations yet.
                </p>
              ) : (
                conversations.map((conv) => (
                  <div
                    key={conv.id}
                    className="flex items-center justify-between gap-2 px-4 py-3 hover:bg-[var(--bg-hover)]/40"
                  >
                    <button
                      type="button"
                      onClick={() => void handleSelectConversation(conv.id)}
                      className="min-w-0 flex-1 text-left cursor-pointer"
                    >
                      <p className="truncate text-xs font-medium text-[var(--text-primary)]">
                        {conv.title}
                      </p>
                      <p className="text-[11px] text-[var(--text-muted)]">
                        {conv.messageCount} messages
                      </p>
                    </button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      aria-label={`Delete ${conv.title}`}
                      onClick={() => void handleDeleteConversation(conv.id)}
                    >
                      <Trash2 className="h-3.5 w-3.5 text-rose-600 dark:text-rose-400" />
                    </Button>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          {/* Chat Workspace */}
          <Card className="flex flex-col lg:col-span-3">
            <CardHeader className="gap-3">
              <div>
                <CardTitle>
                  {activeConv ? activeConv.title : 'Career Assistant Chat'}
                </CardTitle>
                <CardDescription>
                  Select resume/job context so answers are grounded in your actual records
                </CardDescription>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <select
                  value={chatResumeId}
                  onChange={(e) => setChatResumeId(e.target.value)}
                  aria-label="Context resume"
                  className="h-9 rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 text-xs text-[var(--text-primary)]"
                >
                  <option value="">No resume context</option>
                  {resumes.map((r) => (
                    <option key={r.id} value={r.id}>
                      Resume: {r.originalFileName}
                    </option>
                  ))}
                </select>
                <select
                  value={chatJobId}
                  onChange={(e) => setChatJobId(e.target.value)}
                  aria-label="Context job"
                  className="h-9 rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 text-xs text-[var(--text-primary)]"
                >
                  <option value="">No job context</option>
                  {jobs.map((j) => (
                    <option key={j.id} value={j.id}>
                      Job: {j.title} ({j.company})
                    </option>
                  ))}
                </select>
              </div>
            </CardHeader>

            <CardContent className="flex flex-1 flex-col gap-4">
              {chatError && (
                <div
                  role="alert"
                  className="rounded-lg border border-rose-200/80 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-200"
                >
                  {chatError}
                </div>
              )}

              <div className="min-h-[280px] max-h-[420px] flex-1 space-y-3 overflow-y-auto rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4">
                {isLoadingChat ? (
                  <LoadingState label="Loading conversation..." />
                ) : !activeConv || activeConv.messages.length === 0 ? (
                  <EmptyState
                    icon={<MessageSquare className="h-5 w-5" />}
                    title="Ask a career question"
                    description="Try asking: 'Which skills should I prioritize for this internship?' or 'Which of my projects is most relevant?'"
                  />
                ) : (
                  activeConv.messages.map((msg, idx) => (
                    <div
                      key={idx}
                      className={
                        msg.role === 'user'
                          ? 'ml-auto max-w-[85%] rounded-xl bg-blue-600 px-4 py-2.5 text-xs text-white'
                          : 'mr-auto max-w-[90%] rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] px-4 py-3 text-xs leading-relaxed text-[var(--text-primary)] whitespace-pre-wrap'
                      }
                    >
                      {msg.content}
                    </div>
                  ))
                )}
              </div>

              <form onSubmit={(e) => void handleSendMessage(e)} className="flex gap-2">
                <input
                  type="text"
                  placeholder="Ask about your resume, job match, or next learning steps..."
                  value={messageInput}
                  onChange={(e) => setMessageInput(e.target.value)}
                  disabled={isSendingMsg}
                  className="h-10 flex-1 rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] px-3.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                />
                <Button
                  type="submit"
                  variant="primary"
                  size="md"
                  isLoading={isSendingMsg}
                  disabled={!messageInput.trim() || isSendingMsg}
                  leftIcon={<Send className="h-3.5 w-3.5" />}
                >
                  Send
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
