import React from 'react';
import { Download, FileCheck2 } from 'lucide-react';
import type { FactCheckSummary, Verdict } from '../types';

export type ClaimFilter = 'all' | Verdict;

interface SummaryStripProps {
  summary: FactCheckSummary;
  checkedAt: string;
  activeFilter: ClaimFilter;
  onFilterChange: (filter: ClaimFilter) => void;
  showCorrected: boolean;
  onGenerateCorrected: () => void;
  onDownloadReport: () => void;
}

export const SummaryStrip: React.FC<SummaryStripProps> = ({
  summary,
  checkedAt,
  activeFilter,
  onFilterChange,
  showCorrected,
  onGenerateCorrected,
  onDownloadReport,
}) => {
  const { total, supported, contradicted, unclear, supportPercentage } = summary;
  const supportedWidth = total > 0 ? (supported / total) * 100 : 0;
  const contradictedWidth = total > 0 ? (contradicted / total) * 100 : 0;
  const unclearWidth = total > 0 ? (unclear / total) * 100 : 0;

  const formattedTime = new Date(checkedAt).toLocaleTimeString([], {
    hour: 'numeric',
    minute: '2-digit',
  });

  const filters: Array<{ key: ClaimFilter; label: string; count: number }> = [
    { key: 'all', label: 'All', count: total },
    { key: 'supported', label: 'Supported', count: supported },
    { key: 'contradicted', label: 'Contradicted', count: contradicted },
    { key: 'unclear', label: 'Unclear', count: unclear },
  ];

  return (
    <section
      aria-label="Fact-check summary"
      className="rounded-xl border border-[#E3E6EC] bg-white p-5 sm:p-6"
    >
      <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <span className="font-display text-4xl font-semibold tracking-tight text-[#111827] tabular-nums sm:text-5xl">
              {supportPercentage}%
            </span>
            <span className="text-sm font-medium text-[#525B6C]">
              of claims supported
            </span>
          </div>

          <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-[#525B6C] tabular-nums">
            <span className="font-medium text-[#15803D]">{supported} supported</span>
            <span aria-hidden="true">·</span>
            <span className="font-medium text-[#B91C1C]">
              {contradicted} contradicted
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-medium text-[#A16207]">{unclear} unclear</span>
            <span aria-hidden="true">·</span>
            <span className="text-[#6B7280]">Checked at {formattedTime}</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onGenerateCorrected}
            className="inline-flex min-h-[40px] items-center gap-2 whitespace-nowrap shrink-0 rounded-lg border border-[#D4D8E0] bg-white px-4 py-2 text-sm font-medium text-[#111827] transition-colors hover:bg-[#F3F4F6] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A8A] focus-visible:ring-offset-2"
          >
            <FileCheck2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            {showCorrected ? 'Viewing corrected answer' : 'Corrected answer'}
          </button>

          <button
            type="button"
            onClick={onDownloadReport}
            className="inline-flex min-h-[40px] items-center gap-2 whitespace-nowrap shrink-0 rounded-lg bg-[#111827] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#1F2937] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A8A] focus-visible:ring-offset-2"
          >
            <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
            Download report
          </button>
        </div>
      </div>

      <div
        className="mt-5 flex h-2 w-full overflow-hidden rounded-full bg-[#EEF0F4]"
        role="img"
        aria-label={`${supported} supported, ${contradicted} contradicted, ${unclear} unclear out of ${total} claims`}
      >
        {supportedWidth > 0 && (
          <div
            style={{ width: `${supportedWidth}%` }}
            className="h-full bg-[#15803D] transition-all duration-300"
          />
        )}
        {contradictedWidth > 0 && (
          <div
            style={{ width: `${contradictedWidth}%` }}
            className="h-full bg-[#B91C1C] transition-all duration-300"
          />
        )}
        {unclearWidth > 0 && (
          <div
            style={{ width: `${unclearWidth}%` }}
            className="h-full bg-[#D97706] transition-all duration-300"
          />
        )}
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-1 border-t border-[#EEF0F4] pt-4">
        <div
          className="inline-flex flex-wrap items-center gap-1 rounded-lg bg-[#F3F4F6] p-1"
          role="tablist"
          aria-label="Filter claims by verdict"
        >
          {filters.map((item) => {
            const isActive = activeFilter === item.key;
            return (
              <button
                key={item.key}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => onFilterChange(item.key)}
                className={`whitespace-nowrap shrink-0 rounded-md px-3 py-1.5 text-xs font-medium tabular-nums transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A8A] ${
                  isActive
                    ? 'bg-white text-[#111827] shadow-xs'
                    : 'text-[#525B6C] hover:text-[#111827]'
                }`}
              >
                {item.label} ({item.count})
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
};
