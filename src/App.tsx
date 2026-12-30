import React, { useMemo, useRef, useState } from 'react';
import { AlertCircle, Loader2, SearchCheck, X } from 'lucide-react';
import { Header } from './components/Header';
import { ClaimCard } from './components/ClaimCard';
import { HighlightedAnswer } from './components/HighlightedAnswer';
import { SummaryStrip, type ClaimFilter } from './components/SummaryStrip';
import type { FactCheckResult, StreamEvent, VerifiedClaim } from './types';
import {
  MAX_INPUT_CHARS,
  SAMPLE_CHATBOT_ANSWER,
  buildMarkdownReport,
  triggerFileDownload,
} from './utils/factCheckUtils';

export default function App() {
  const [inputText, setInputText] = useState('');
  const [isChecking, setIsChecking] = useState(false);
  const [progressMessage, setProgressMessage] = useState('');
  const [progressRatio, setProgressRatio] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [streamingOriginal, setStreamingOriginal] = useState<string>('');
  const [streamingClaims, setStreamingClaims] = useState<VerifiedClaim[]>([]);
  const [streamingTotal, setStreamingTotal] = useState<number>(0);

  const [result, setResult] = useState<FactCheckResult | null>(null);
  const [activeFilter, setActiveFilter] = useState<ClaimFilter>('all');
  const [selectedClaimId, setSelectedClaimId] = useState<string | null>(null);
  const [showCorrected, setShowCorrected] = useState(false);

  const abortRef = useRef<AbortController | null>(null);
  const inputSectionRef = useRef<HTMLElement | null>(null);
  const resultsSectionRef = useRef<HTMLElement | null>(null);
  const answerPanelRef = useRef<HTMLDivElement | null>(null);
  const methodSectionRef = useRef<HTMLElement | null>(null);

  const charCount = inputText.length;
  const isOverLimit = charCount > MAX_INPUT_CHARS;
  const isEmpty = inputText.trim().length === 0;

  const scrollToElement = (el: HTMLElement | null) => {
    if (!el) return;
    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleLoadSample = () => {
    if (isChecking) return;
    setInputText(SAMPLE_CHATBOT_ANSWER);
    setErrorMessage(null);
    scrollToElement(inputSectionRef.current);
  };

  const handleClear = () => {
    if (isChecking) return;
    setInputText('');
    setErrorMessage(null);
  };

  const handleCancelCheck = () => {
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
    setIsChecking(false);
    setProgressMessage('');
    setProgressRatio(0);
  };

  const handleCheckFacts = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();

    if (isChecking) return;
    if (isEmpty) {
      setErrorMessage('Please paste a chatbot answer before running a fact-check.');
      return;
    }
    if (isOverLimit) {
      setErrorMessage(
        `Please shorten the answer to ${MAX_INPUT_CHARS.toLocaleString()} characters or fewer.`,
      );
      return;
    }

    if (abortRef.current) {
      abortRef.current.abort();
    }
    const controller = new AbortController();
    abortRef.current = controller;

    setErrorMessage(null);
    setResult(null);
    setStreamingOriginal(inputText);
    setStreamingClaims([]);
    setStreamingTotal(0);
    setActiveFilter('all');
    setSelectedClaimId(null);
    setShowCorrected(false);
    setIsChecking(true);
    setProgressMessage('Starting fact-check…');
    setProgressRatio(8);

    try {
      const response = await fetch('/api/check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: inputText }),
        signal: controller.signal,
      });

      if (!response.ok) {
        let serverError = `Fact-check request failed (HTTP ${response.status}).`;
        try {
          const payload = (await response.json()) as { error?: unknown };
          if (payload && typeof payload.error === 'string' && payload.error.trim()) {
            serverError = payload.error;
          }
        } catch {
          // Keep default error text if response body isn't JSON
        }
        setErrorMessage(serverError);
        setIsChecking(false);
        setProgressMessage('');
        setProgressRatio(0);
        return;
      }

      if (!response.body) {
        setErrorMessage('Unable to read verification stream from the server. Please try again.');
        setIsChecking(false);
        setProgressMessage('');
        setProgressRatio(0);
        return;
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let streamFinished = false;

      const processEvent = (event: StreamEvent) => {
        if (event.type === 'progress') {
          setProgressMessage(event.message);
          if (event.stage === 'extracting') {
            setProgressRatio(12);
          } else if (event.total && event.current) {
            const base = 18;
            const span = 76;
            const stageOffset = event.stage === 'judging' ? 0.5 : 0;
            const fraction = Math.min(1, (event.current - 1 + stageOffset) / event.total);
            setProgressRatio(Math.round(base + fraction * span));
          } else if (event.stage === 'finalizing') {
            setProgressRatio(96);
          }
        } else if (event.type === 'claims_extracted') {
          setStreamingTotal(event.claims.length);
          if (event.claims.length > 0) {
            setProgressRatio(20);
            setProgressMessage(
              `Extracted ${event.claims.length} factual ${event.claims.length === 1 ? 'claim' : 'claims'}. Searching sources…`,
            );
          }
        } else if (event.type === 'claim_verified') {
          setStreamingClaims((prev) => [...prev, event.claim]);
          const pct = Math.round(20 + (event.completed / Math.max(1, event.total)) * 75);
          setProgressRatio(Math.min(95, pct));
        } else if (event.type === 'complete') {
          streamFinished = true;
          setResult(event.result);
          setStreamingClaims([]);
          setStreamingTotal(0);
          setProgressRatio(100);
          setProgressMessage('');
          setIsChecking(false);
          setTimeout(() => {
            scrollToElement(resultsSectionRef.current);
          }, 80);
        } else if (event.type === 'error') {
          streamFinished = true;
          setErrorMessage(event.message);
          setProgressMessage('');
          setProgressRatio(0);
          setIsChecking(false);
        }
      };

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() ?? '';

        for (const line of lines) {
          const trimmedLine = line.trim();
          if (!trimmedLine) continue;
          try {
            const event = JSON.parse(trimmedLine) as StreamEvent;
            processEvent(event);
          } catch {
            // Skip malformed chunk lines safely
          }
        }
      }

      if (buffer.trim()) {
        try {
          const trailingEvent = JSON.parse(buffer.trim()) as StreamEvent;
          processEvent(trailingEvent);
        } catch {
          // Ignore incomplete trailing buffer
        }
      }

      if (!streamFinished && !controller.signal.aborted) {
        setErrorMessage('The fact-check stream ended unexpectedly. Please try again.');
        setIsChecking(false);
        setProgressMessage('');
        setProgressRatio(0);
      }
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        return;
      }
      setErrorMessage(
        'Could not reach the HalluciCheck server. Please check your connection and try again.',
      );
      setIsChecking(false);
      setProgressMessage('');
      setProgressRatio(0);
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
      }
    }
  };

  const handleSelectClaimFromText = (claimId: string) => {
    setSelectedClaimId(claimId);
    if (activeFilter !== 'all') {
      const target = result?.claims.find((c) => c.id === claimId);
      if (target && target.verdict !== activeFilter) {
        setActiveFilter('all');
      }
    }
    setTimeout(() => {
      const cardEl = document.getElementById(`claim-card-${claimId}`);
      if (cardEl) {
        cardEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
        cardEl.focus({ preventScroll: true });
      }
    }, 40);
  };

  const handleGenerateCorrected = () => {
    setShowCorrected(true);
    setTimeout(() => {
      scrollToElement(answerPanelRef.current);
    }, 50);
  };

  const handleDownloadReport = () => {
    if (!result) return;
    const markdown = buildMarkdownReport(result);
    const stamp = new Date(result.checkedAt).toISOString().slice(0, 10);
    triggerFileDownload(markdown, `hallucicheck-report-${stamp}.md`, 'text/markdown;charset=utf-8');
  };

  const visibleClaims = useMemo(() => {
    if (!result) return [];
    if (activeFilter === 'all') return result.claims;
    return result.claims.filter((claim) => claim.verdict === activeFilter);
  }, [result, activeFilter]);

  return (
    <div id="top" className="min-h-screen flex flex-col bg-[#F7F8FA] text-[#111827]">
      <Header
        hasResults={result !== null}
        onJumpToInput={() => scrollToElement(inputSectionRef.current)}
        onJumpToResults={() => scrollToElement(resultsSectionRef.current)}
        onJumpToMethod={() => scrollToElement(methodSectionRef.current)}
        onLoadSample={handleLoadSample}
        isChecking={isChecking}
      />

      <main className="mx-auto w-full max-w-[1160px] flex-1 px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
        <section ref={inputSectionRef} aria-label="Answer input" className="mx-auto max-w-[820px]">
          <div className="mb-6 sm:mb-8">
            <h1 className="font-display text-3xl font-semibold tracking-tight text-[#111827] text-balance sm:text-4xl lg:text-[2.65rem] lg:leading-[1.12]">
              Verify chatbot answers against live web sources
            </h1>
            <p className="mt-3 max-w-[62ch] text-[15px] leading-relaxed text-[#525B6C] sm:text-base">
              Paste an AI-generated response below. HalluciCheck extracts up to 8 factual claims, searches the web with Tavily, and marks each statement as supported, contradicted, or unclear.
            </p>
          </div>

          <form
            onSubmit={handleCheckFacts}
            className="rounded-xl border border-[#E3E6EC] bg-white p-4 sm:p-5"
          >
            <label
              htmlFor="chatbot-answer"
              className="block text-sm font-medium text-[#111827]"
            >
              Chatbot answer to fact-check
            </label>

            <textarea
              id="chatbot-answer"
              value={inputText}
              onChange={(e) => {
                setInputText(e.target.value);
                if (errorMessage) setErrorMessage(null);
              }}
              placeholder="Paste a chatbot answer here (up to 5,000 characters)…"
              rows={7}
              disabled={isChecking}
              aria-invalid={isOverLimit}
              aria-describedby="char-counter input-helper"
              className="mt-2.5 w-full resize-y rounded-lg border border-[#D4D8E0] bg-[#FAFBFD] px-3.5 py-3 text-[15px] leading-relaxed text-[#111827] placeholder:text-[#7A8394] transition-colors focus:border-[#1E3A8A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]/20 disabled:cursor-not-allowed disabled:opacity-70"
            />

            <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                <span
                  id="char-counter"
                  className={`font-mono-tabular font-medium ${
                    isOverLimit
                      ? 'text-[#B91C1C]'
                      : charCount >= MAX_INPUT_CHARS * 0.9
                        ? 'text-[#A16207]'
                        : 'text-[#525B6C]'
                  }`}
                >
                  {charCount.toLocaleString()} / {MAX_INPUT_CHARS.toLocaleString()} characters
                </span>
                <span className="text-[#D1D5DB]" aria-hidden="true">
                  ·
                </span>
                <span id="input-helper" className="text-[#6B7280]">
                  Pasted text is analyzed strictly as data.
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {!isEmpty && !isChecking && (
                  <button
                    type="button"
                    onClick={handleClear}
                    className="min-h-[40px] whitespace-nowrap shrink-0 rounded-lg px-3.5 py-2 text-sm font-medium text-[#525B6C] transition-colors hover:bg-[#F3F4F6] hover:text-[#111827] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A8A]"
                  >
                    Clear
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleLoadSample}
                  disabled={isChecking}
                  className="min-h-[40px] whitespace-nowrap shrink-0 rounded-lg border border-[#D4D8E0] bg-white px-4 py-2 text-sm font-medium text-[#111827] transition-colors hover:bg-[#F3F4F6] disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A8A]"
                >
                  Sample answer
                </button>

                <button
                  type="submit"
                  disabled={isChecking || isEmpty || isOverLimit}
                  className="inline-flex min-h-[40px] items-center justify-center gap-2 whitespace-nowrap shrink-0 rounded-lg bg-[#111827] px-5 py-2 text-sm font-medium text-white transition-colors hover:bg-[#1F2937] disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A8A] focus-visible:ring-offset-2"
                >
                  {isChecking ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      Checking…
                    </>
                  ) : (
                    <>
                      <SearchCheck className="h-4 w-4" aria-hidden="true" />
                      Check facts
                    </>
                  )}
                </button>
              </div>
            </div>
          </form>

          {errorMessage && (
            <div
              role="alert"
              className="mt-4 flex items-start justify-between gap-3 rounded-xl border border-[#F2C6C6] bg-[#FEF2F2] px-4 py-3.5 text-sm text-[#7F1D1D]"
            >
              <div className="flex items-start gap-2.5">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#B91C1C]" aria-hidden="true" />
                <p className="leading-relaxed break-words">{errorMessage}</p>
              </div>
              <button
                type="button"
                onClick={() => setErrorMessage(null)}
                aria-label="Dismiss error"
                className="rounded p-1 text-[#991B1B] transition-colors hover:bg-[#FEE2E2] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B91C1C]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          )}

          {isChecking && (
            <div
              role="status"
              aria-live="polite"
              className="mt-4 rounded-xl border border-[#E3E6EC] bg-white px-5 py-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 text-sm font-medium text-[#111827]">
                  <Loader2 className="h-4 w-4 animate-spin text-[#1E3A8A] shrink-0" aria-hidden="true" />
                  <span>{progressMessage || 'Checking claims…'}</span>
                </div>

                <div className="flex items-center gap-3">
                  <span className="font-mono-tabular text-xs text-[#6B7280]">
                    {progressRatio}%
                  </span>
                  <button
                    type="button"
                    onClick={handleCancelCheck}
                    className="whitespace-nowrap shrink-0 rounded-md border border-[#D4D8E0] px-2.5 py-1 text-xs font-medium text-[#525B6C] transition-colors hover:bg-[#F3F4F6] hover:text-[#111827] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A8A]"
                  >
                    Cancel
                  </button>
                </div>
              </div>

              <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-[#EEF0F4]">
                <div
                  style={{ width: `${Math.max(4, progressRatio)}%` }}
                  className="h-full rounded-full bg-[#1E3A8A] transition-all duration-300"
                />
              </div>

              {streamingTotal > 0 && (
                <p className="mt-2 text-xs text-[#6B7280] tabular-nums">
                  {streamingClaims.length} of {streamingTotal} claims verified so far
                </p>
              )}
            </div>
          )}
        </section>

        {isChecking && streamingClaims.length > 0 && (
          <section aria-label="Claims verified so far" className="mt-10">
            <h2 className="font-display text-xl font-semibold text-[#111827]">
              Verified claims arriving
            </h2>
            <p className="mt-1 text-sm text-[#525B6C]">
              Results appear below as Tavily search and verification finish for each claim.
            </p>
            <div className="mt-5 grid gap-4 lg:grid-cols-2">
              {streamingClaims.map((claim, idx) => (
                <ClaimCard
                  key={claim.id}
                  claim={claim}
                  index={idx}
                  isSelected={false}
                  onSelect={() => {}}
                />
              ))}
            </div>
            {streamingOriginal && (
              <p className="mt-3 text-xs text-[#6B7280]">
                The highlighted original text and corrected answer will appear once all claims finish.
              </p>
            )}
          </section>
        )}

        {result && (
          <section ref={resultsSectionRef} aria-label="Fact-check results" className="mt-10 sm:mt-12">
            {result.claims.length === 0 ? (
              <div className="mx-auto max-w-[820px] rounded-xl border border-[#E3E6EC] bg-white p-6 text-center sm:p-8">
                <h2 className="font-display text-2xl font-semibold text-[#111827]">
                  No verifiable factual claims found
                </h2>
                <p className="mx-auto mt-2 max-w-[52ch] text-sm leading-relaxed text-[#525B6C]">
                  This text looks like opinions, general advice, or phrasing without concrete facts to search. Paste a more specific answer or try the sample answer to see a full report.
                </p>
                <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={handleLoadSample}
                    className="min-h-[40px] whitespace-nowrap rounded-lg bg-[#111827] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#1F2937] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A8A]"
                  >
                    Load sample answer
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadReport}
                    className="min-h-[40px] whitespace-nowrap rounded-lg border border-[#D4D8E0] bg-white px-4 py-2 text-sm font-medium text-[#111827] transition-colors hover:bg-[#F3F4F6] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A8A]"
                  >
                    Download report
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-6">
                <SummaryStrip
                  summary={result.summary}
                  checkedAt={result.checkedAt}
                  activeFilter={activeFilter}
                  onFilterChange={setActiveFilter}
                  showCorrected={showCorrected}
                  onGenerateCorrected={handleGenerateCorrected}
                  onDownloadReport={handleDownloadReport}
                />

                <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start lg:gap-8">
                  <div ref={answerPanelRef} className="lg:col-span-5 lg:sticky lg:top-6">
                    <HighlightedAnswer
                      originalText={result.originalText}
                      claims={result.claims}
                      selectedClaimId={selectedClaimId}
                      onSelectClaim={handleSelectClaimFromText}
                      showCorrected={showCorrected}
                      onToggleView={(mode) => setShowCorrected(mode === 'corrected')}
                    />
                  </div>

                  <div className="lg:col-span-7 space-y-4">
                    <div className="flex items-baseline justify-between gap-2">
                      <h2 className="font-display text-xl font-semibold text-[#111827]">
                        Claim breakdown
                      </h2>
                      <span className="text-xs text-[#6B7280] tabular-nums">
                        Showing {visibleClaims.length} of {result.claims.length}
                      </span>
                    </div>

                    {visibleClaims.length === 0 ? (
                      <div className="rounded-xl border border-[#E3E6EC] bg-white p-6 text-center text-sm text-[#525B6C]">
                        No claims match the selected filter.
                      </div>
                    ) : (
                      visibleClaims.map((claim) => {
                        const originalIndex = result.claims.findIndex((c) => c.id === claim.id);
                        return (
                          <ClaimCard
                            key={claim.id}
                            claim={claim}
                            index={originalIndex}
                            isSelected={selectedClaimId === claim.id}
                            onSelect={setSelectedClaimId}
                          />
                        );
                      })
                    )}
                  </div>
                </div>
              </div>
            )}
          </section>
        )}

        <section
          ref={methodSectionRef}
          aria-label="How HalluciCheck works"
          className="mt-14 border-t border-[#E3E6EC] pt-10 sm:mt-16"
        >
          <h2 className="font-display text-2xl font-semibold tracking-tight text-[#111827]">
            How it works
          </h2>
          <div className="mt-6 grid grid-cols-1 gap-8 md:grid-cols-3">
            <div>
              <span className="font-mono-tabular text-xs font-medium text-[#6B7280]">
                01
              </span>
              <h3 className="mt-2 text-base font-semibold text-[#111827]">
                Extract factual claims
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-[#525B6C]">
                Gemini isolates up to 8 verifiable statements with exact quotes and search queries while skipping opinions and filler.
              </p>
            </div>
            <div>
              <span className="font-mono-tabular text-xs font-medium text-[#6B7280]">
                02
              </span>
              <h3 className="mt-2 text-base font-semibold text-[#111827]">
                Search live web sources
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-[#525B6C]">
                For each claim, the server queries Tavily and collects up to 5 returned web results. Only returned links are shown.
              </p>
            </div>
            <div>
              <span className="font-mono-tabular text-xs font-medium text-[#6B7280]">
                03
              </span>
              <h3 className="mt-2 text-base font-semibold text-[#111827]">
                Judge strictly from evidence
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-[#525B6C]">
                Every claim is marked supported, contradicted, or unclear using only those results. If no returned source backs a verdict, it becomes unclear.
              </p>
            </div>
          </div>
        </section>
      </main>

      <footer className="mt-10 border-t border-[#E3E6EC] bg-white">
        <div className="mx-auto flex max-w-[1160px] flex-col gap-2 px-4 py-5 text-xs text-[#6B7280] sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <span>HalluciCheck · No accounts, no saved history.</span>
          <span>Always verify high-stakes facts directly with primary sources.</span>
        </div>
      </footer>
    </div>
  );
}
