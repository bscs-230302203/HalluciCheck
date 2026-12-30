import React from 'react';

interface HeaderProps {
  hasResults: boolean;
  onJumpToInput: () => void;
  onJumpToResults: () => void;
  onJumpToMethod: () => void;
  onLoadSample: () => void;
  isChecking: boolean;
}

export const Header: React.FC<HeaderProps> = ({
  hasResults,
  onJumpToInput,
  onJumpToResults,
  onJumpToMethod,
  onLoadSample,
  isChecking,
}) => {
  return (
    <header className="border-b border-[#E3E6EC] bg-white">
      <div className="mx-auto flex max-w-[1160px] items-center justify-between gap-4 px-4 py-4 sm:gap-8 sm:px-6 lg:px-8">
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            onJumpToInput();
          }}
          className="font-display text-xl font-semibold tracking-tight text-[#111827] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A8A] focus-visible:ring-offset-2 rounded"
        >
          HalluciCheck
        </a>

        <nav className="hidden items-center gap-6 text-sm font-medium text-[#525B6C] sm:flex">
          <button
            type="button"
            onClick={onJumpToInput}
            className="whitespace-nowrap shrink-0 transition-colors hover:text-[#111827] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A8A] focus-visible:ring-offset-2 rounded cursor-pointer"
          >
            Check text
          </button>
          {hasResults && (
            <button
              type="button"
              onClick={onJumpToResults}
              className="whitespace-nowrap shrink-0 transition-colors hover:text-[#111827] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A8A] focus-visible:ring-offset-2 rounded cursor-pointer"
            >
              Report
            </button>
          )}
          <button
            type="button"
            onClick={onJumpToMethod}
            className="whitespace-nowrap shrink-0 transition-colors hover:text-[#111827] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A8A] focus-visible:ring-offset-2 rounded cursor-pointer"
          >
            How it works
          </button>
        </nav>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onLoadSample}
            disabled={isChecking}
            className="whitespace-nowrap shrink-0 rounded-lg border border-[#D4D8E0] bg-white px-4 py-2 text-sm font-medium text-[#111827] transition-colors hover:bg-[#F3F4F6] disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A8A] focus-visible:ring-offset-2 cursor-pointer"
          >
            Load sample
          </button>
        </div>
      </div>
    </header>
  );
};
