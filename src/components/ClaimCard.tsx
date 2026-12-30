import React, { useState } from 'react';
import {
  CheckCircle2,
  XCircle,
  HelpCircle,
  ExternalLink,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import type { Verdict, VerifiedClaim } from '../types';
import { getSafeHostname, isSafeExternalUrl } from '../utils/factCheckUtils';

interface ClaimCardProps {
  claim: VerifiedClaim;
  index: number;
  isSelected: boolean;
  onSelect: (claimId: string) => void;
}

const VERDICT_META: Record<
  Verdict,
  {
    label: string;
    textClass: string;
    iconClass: string;
    selectedRing: string;
    Icon: React.FC<{ className?: string }>;
  }
> = {
  supported: {
    label: 'Supported',
    textClass: 'text-[#15803D]',
    iconClass: 'text-[#15803D]',
    selectedRing: 'ring-2 ring-[#15803D]/35 border-[#15803D]/50',
    Icon: CheckCircle2,
  },
  contradicted: {
    label: 'Contradicted',
    textClass: 'text-[#B91C1C]',
    iconClass: 'text-[#B91C1C]',
    selectedRing: 'ring-2 ring-[#B91C1C]/35 border-[#B91C1C]/50',
    Icon: XCircle,
  },
  unclear: {
    label: 'Unclear',
    textClass: 'text-[#A16207]',
    iconClass: 'text-[#A16207]',
    selectedRing: 'ring-2 ring-[#A16207]/35 border-[#A16207]/50',
    Icon: HelpCircle,
  },
};

export const ClaimCard: React.FC<ClaimCardProps> = ({
  claim,
  index,
  isSelected,
  onSelect,
}) => {
  const [showAllSources, setShowAllSources] = useState(false);
  const meta = VERDICT_META[claim.verdict];
  const VerdictIcon = meta.Icon;

  const safeSources = claim.sources.filter((source) => isSafeExternalUrl(source.url));
  const citedSources = safeSources.filter((source) => source.cited);
  const otherSources = safeSources.filter((source) => !source.cited);

  const visibleSources =
    citedSources.length > 0 && !showAllSources ? citedSources : safeSources;

  return (
    <article
      id={`claim-card-${claim.id}`}
      tabIndex={-1}
      onClick={() => onSelect(claim.id)}
      className={`rounded-xl border bg-white p-5 sm:p-6 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A8A] ${
        isSelected
          ? meta.selectedRing
          : 'border-[#E3E6EC] hover:border-[#C5CBD6]'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#EEF0F4]">
        <div className="flex items-center gap-2 text-sm font-semibold">
          <span className="font-mono-tabular text-xs font-medium text-[#6B7280]">
            {String(index + 1).padStart(2, '0')}
          </span>
          <span className="text-[#D1D5DB]" aria-hidden="true">
            ·
          </span>
          <VerdictIcon className={`h-4 w-4 shrink-0 ${meta.iconClass}`} aria-hidden="true" />
          <span className={meta.textClass}>{meta.label}</span>
        </div>

        <span className="text-xs text-[#6B7280]">
          {citedSources.length > 0
            ? `${citedSources.length} cited ${citedSources.length === 1 ? 'source' : 'sources'}`
            : `${safeSources.length} returned ${safeSources.length === 1 ? 'source' : 'sources'}`}
        </span>
      </div>

      <h3 className="mt-4 text-base font-semibold leading-snug text-[#111827] break-words">
        {claim.claimText}
      </h3>

      <p className="mt-2.5 text-sm leading-relaxed text-[#525B6C] italic break-words">
        “{claim.exactQuote}”
      </p>

      <p className="mt-3 text-sm leading-relaxed text-[#252B37] break-words">
        {claim.explanation}
      </p>

      {claim.verdict === 'contradicted' && claim.correction && (
        <div className="mt-4 border-t border-[#F2D5D5] pt-3">
          <div className="text-xs font-semibold text-[#B91C1C]">
            Suggested correction
          </div>
          <p className="mt-1 text-sm leading-relaxed text-[#111827] break-words">
            {claim.correction}
          </p>
        </div>
      )}

      <div className="mt-4 border-t border-[#EEF0F4] pt-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-medium text-[#525B6C]">
            Sources from Tavily
          </span>
          <span className="text-xs text-[#6B7280] break-words max-w-full">
            Query: {claim.searchQuery}
          </span>
        </div>

        {safeSources.length === 0 ? (
          <p className="mt-2 text-xs text-[#6B7280]">
            No web links were returned for this query.
          </p>
        ) : (
          <ul className="mt-2.5 space-y-2">
            {visibleSources.map((source) => (
              <li key={source.url} className="text-sm">
                <a
                  href={source.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(e) => e.stopPropagation()}
                  className="group inline-flex max-w-full items-start gap-1.5 text-[#1E3A8A] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A8A] rounded break-words"
                >
                  <span className="font-medium leading-snug break-words">
                    {source.title}
                  </span>
                  <ExternalLink
                    className="mt-0.5 h-3.5 w-3.5 shrink-0 opacity-70 transition-opacity group-hover:opacity-100"
                    aria-hidden="true"
                  />
                </a>
                <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#6B7280]">
                  <span className="font-mono-tabular break-all">
                    {getSafeHostname(source.url)}
                  </span>
                  {source.cited && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-medium text-[#374151]">
                        Cited for verdict
                      </span>
                    </>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}

        {citedSources.length > 0 && otherSources.length > 0 && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setShowAllSources((prev) => !prev);
            }}
            className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-[#525B6C] transition-colors hover:text-[#111827] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A8A] rounded cursor-pointer"
          >
            {showAllSources ? (
              <>
                <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                Hide {otherSources.length} other returned{' '}
                {otherSources.length === 1 ? 'source' : 'sources'}
              </>
            ) : (
              <>
                <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                Show {otherSources.length} other returned{' '}
                {otherSources.length === 1 ? 'source' : 'sources'}
              </>
            )}
          </button>
        )}
      </div>
    </article>
  );
};
