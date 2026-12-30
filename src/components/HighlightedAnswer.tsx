import React, { useMemo, useState } from 'react';
import { Check, Copy } from 'lucide-react';
import type { Verdict, VerifiedClaim } from '../types';
import {
  buildCorrectedAnswer,
  buildHighlightedSegments,
} from '../utils/factCheckUtils';

interface HighlightedAnswerProps {
  originalText: string;
  claims: VerifiedClaim[];
  selectedClaimId: string | null;
  onSelectClaim: (claimId: string) => void;
  showCorrected: boolean;
  onToggleView: (mode: 'original' | 'corrected') => void;
}

const HIGHLIGHT_STYLES: Record<Verdict, string> = {
  supported:
    'bg-[#DCFCE7] text-[#14532D] underline decoration-[#15803D]/55 decoration-1 underline-offset-4 hover:bg-[#BBF7D0]',
  contradicted:
    'bg-[#FEE2E2] text-[#7F1D1D] underline decoration-[#B91C1C]/65 decoration-2 underline-offset-4 hover:bg-[#FECACA]',
  unclear:
    'bg-[#FEF3C7] text-[#713F12] underline decoration-[#A16207]/60 decoration-dashed underline-offset-4 hover:bg-[#FDE68A]',
};

export const HighlightedAnswer: React.FC<HighlightedAnswerProps> = ({
  originalText,
  claims,
  selectedClaimId,
  onSelectClaim,
  showCorrected,
  onToggleView,
}) => {
  const [copied, setCopied] = useState(false);

  const highlightedSegments = useMemo(
    () => buildHighlightedSegments(originalText, claims),
    [originalText, claims],
  );

  const corrected = useMemo(
    () => buildCorrectedAnswer(originalText, claims),
    [originalText, claims],
  );

  const handleCopyCorrected = async () => {
    try {
      await navigator.clipboard.writeText(corrected.plainText);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <section
      aria-label={showCorrected ? 'Corrected answer' : 'Highlighted original text'}
      className="rounded-xl border border-[#E3E6EC] bg-white p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EEF0F4] pb-3.5">
        <div
          className="inline-flex items-center gap-1 rounded-lg bg-[#F3F4F6] p-1"
          role="tablist"
          aria-label="Answer view"
        >
          <button
            type="button"
            role="tab"
            aria-selected={!showCorrected}
            onClick={() => onToggleView('original')}
            className={`whitespace-nowrap shrink-0 rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A8A] ${
              !showCorrected
                ? 'bg-white text-[#111827] shadow-xs'
                : 'text-[#525B6C] hover:text-[#111827]'
            }`}
          >
            Highlighted original
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={showCorrected}
            onClick={() => onToggleView('corrected')}
            className={`whitespace-nowrap shrink-0 rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A8A] ${
              showCorrected
                ? 'bg-white text-[#111827] shadow-xs'
                : 'text-[#525B6C] hover:text-[#111827]'
            }`}
          >
            Corrected answer
          </button>
        </div>

        {showCorrected && (
          <button
            type="button"
            onClick={handleCopyCorrected}
            className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-[#D4D8E0] bg-white px-3 py-1.5 text-xs font-medium text-[#111827] transition-colors hover:bg-[#F3F4F6] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A8A]"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-[#15803D]" aria-hidden="true" />
                Copied
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                Copy text
              </>
            )}
          </button>
        )}
      </div>

      {!showCorrected ? (
        <>
          <div className="mt-4 whitespace-pre-wrap text-[15px] leading-relaxed text-[#1F2937] break-words">
            {highlightedSegments.map((segment, idx) => {
              if (segment.kind === 'text' || !segment.claim) {
                return <React.Fragment key={idx}>{segment.text}</React.Fragment>;
              }

              const claim = segment.claim;
              const isSelected = selectedClaimId === claim.id;

              return (
                <mark
                  key={`${claim.id}-${idx}`}
                  role="button"
                  tabIndex={0}
                  onClick={() => onSelectClaim(claim.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelectClaim(claim.id);
                    }
                  }}
                  title={`${claim.verdict === 'supported' ? 'Supported' : claim.verdict === 'contradicted' ? 'Contradicted' : 'Unclear'} — click to view claim details`}
                  className={`rounded-sm px-0.5 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A8A] ${HIGHLIGHT_STYLES[claim.verdict]} ${
                    isSelected ? 'ring-2 ring-[#111827]/40' : ''
                  }`}
                >
                  {segment.text}
                </mark>
              );
            })}
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-[#EEF0F4] pt-3 text-xs text-[#525B6C]">
            <span className="inline-flex items-center gap-1.5">
              <span
                className="inline-block h-2.5 w-3 rounded-[2px] bg-[#DCFCE7] border border-[#15803D]/40"
                aria-hidden="true"
              />
              Supported
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                className="inline-block h-2.5 w-3 rounded-[2px] bg-[#FEE2E2] border border-[#B91C1C]/45"
                aria-hidden="true"
              />
              Contradicted
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                className="inline-block h-2.5 w-3 rounded-[2px] bg-[#FEF3C7] border border-[#A16207]/45"
                aria-hidden="true"
              />
              Unclear
            </span>
            <span className="text-[#6B7280]">Click any highlight to jump to its card.</span>
          </div>
        </>
      ) : (
        <>
          <div className="mt-4 whitespace-pre-wrap text-[15px] leading-relaxed text-[#1F2937] break-words">
            {corrected.segments.map((segment, idx) => {
              if (segment.kind === 'corrected') {
                return (
                  <span
                    key={idx}
                    title={
                      segment.originalQuote
                        ? `Replaced original quote: "${segment.originalQuote}"`
                        : undefined
                    }
                    className="rounded-sm bg-[#DCFCE7] px-0.5 text-[#14532D] underline decoration-[#15803D]/45 underline-offset-4"
                  >
                    {segment.text}
                  </span>
                );
              }
              if (segment.kind === 'unverified') {
                return (
                  <span
                    key={idx}
                    className="rounded-sm bg-[#FEF3C7] px-0.5 text-[#713F12]"
                  >
                    {segment.text}
                  </span>
                );
              }
              return <React.Fragment key={idx}>{segment.text}</React.Fragment>;
            })}
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-1.5 border-t border-[#EEF0F4] pt-3 text-xs text-[#525B6C]">
            <span className="tabular-nums">
              {corrected.replacedCount}{' '}
              {corrected.replacedCount === 1 ? 'statement corrected' : 'statements corrected'}
            </span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">
              {corrected.unverifiedCount} marked [Unverified]
            </span>
          </div>
        </>
      )}
    </section>
  );
};
