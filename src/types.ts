export type Verdict = 'supported' | 'contradicted' | 'unclear';

export interface SourceItem {
  title: string;
  url: string;
  content: string;
  cited: boolean;
}

export interface ExtractedClaim {
  id: string;
  exactQuote: string;
  claimText: string;
  searchQuery: string;
}

export interface VerifiedClaim extends ExtractedClaim {
  verdict: Verdict;
  explanation: string;
  correction: string;
  sources: SourceItem[];
}

export interface FactCheckSummary {
  total: number;
  supported: number;
  contradicted: number;
  unclear: number;
  supportPercentage: number;
}

export interface FactCheckResult {
  originalText: string;
  claims: VerifiedClaim[];
  summary: FactCheckSummary;
  checkedAt: string;
}

export type StreamEvent =
  | {
      type: 'progress';
      stage: 'extracting' | 'searching' | 'judging' | 'finalizing';
      message: string;
      current?: number;
      total?: number;
    }
  | {
      type: 'claims_extracted';
      claims: ExtractedClaim[];
    }
  | {
      type: 'claim_verified';
      claim: VerifiedClaim;
      completed: number;
      total: number;
    }
  | {
      type: 'complete';
      result: FactCheckResult;
    }
  | {
      type: 'error';
      message: string;
    };
