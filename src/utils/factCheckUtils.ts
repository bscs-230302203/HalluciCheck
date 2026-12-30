import type { FactCheckResult, VerifiedClaim } from '../types';

export const MAX_INPUT_CHARS = 5000;

/**
 * Sample chatbot answer (input only — never paired with hardcoded results).
 * Designed to contain verifiable true statements, clear errors, and a specific claim
 * so users can test the live Gemini + Tavily pipeline in one click.
 */
export const SAMPLE_CHATBOT_ANSWER = `The James Webb Space Telescope launched on December 25, 2021, from French Guiana aboard an Ariane 5 rocket. It orbits the Sun at the L1 Lagrange point, roughly 1.5 million kilometers closer to the Sun than Earth. Its primary mirror measures 6.5 meters across and is made of 18 hexagonal beryllium segments coated in a thin layer of gold.

In its first major science release, NASA revealed Webb's deepest infrared image of the universe in July 2022. Personally, I think it is the most awe-inspiring engineering achievement of the decade. Interestingly, the telescope is officially projected to run out of propellant by 2029, ending its mission after eight years.`;

export interface TextRange {
  start: number;
  end: number;
  claim: VerifiedClaim;
}

export interface HighlightSegment {
  kind: 'text' | 'claim';
  text: string;
  claim?: VerifiedClaim;
}

export interface CorrectedSegment {
  kind: 'text' | 'corrected' | 'unverified' | 'supported';
  text: string;
  originalQuote?: string;
  claimId?: string;
}

export function isSafeExternalUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function getSafeHostname(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

function findSpan(text: string, quote: string): { start: number; end: number } | null {
  if (!quote) return null;

  const exactIdx = text.indexOf(quote);
  if (exactIdx !== -1) {
    return { start: exactIdx, end: exactIdx + quote.length };
  }

  const lowerIdx = text.toLowerCase().indexOf(quote.toLowerCase());
  if (lowerIdx !== -1) {
    return { start: lowerIdx, end: lowerIdx + quote.length };
  }

  const escaped = quote.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+');
  const flexMatch = new RegExp(escaped, 'i').exec(text);
  if (flexMatch) {
    return { start: flexMatch.index, end: flexMatch.index + flexMatch[0].length };
  }

  return null;
}

export function findQuoteRanges(text: string, claims: VerifiedClaim[]): TextRange[] {
  const ranges: TextRange[] = [];

  for (const claim of claims) {
    const span = findSpan(text, claim.exactQuote);
    if (!span) continue;

    // Avoid overlapping spans so highlighted text renders cleanly
    const overlaps = ranges.some((r) => span.start < r.end && span.end > r.start);
    if (!overlaps) {
      ranges.push({ start: span.start, end: span.end, claim });
    }
  }

  ranges.sort((a, b) => a.start - b.start);
  return ranges;
}

export function buildHighlightedSegments(text: string, claims: VerifiedClaim[]): HighlightSegment[] {
  const ranges = findQuoteRanges(text, claims);
  const segments: HighlightSegment[] = [];
  let cursor = 0;

  for (const range of ranges) {
    if (range.start > cursor) {
      segments.push({ kind: 'text', text: text.slice(cursor, range.start) });
    }
    segments.push({
      kind: 'claim',
      text: text.slice(range.start, range.end),
      claim: range.claim,
    });
    cursor = range.end;
  }

  if (cursor < text.length) {
    segments.push({ kind: 'text', text: text.slice(cursor) });
  }

  return segments;
}

export function buildCorrectedAnswer(
  originalText: string,
  claims: VerifiedClaim[],
): { plainText: string; segments: CorrectedSegment[]; replacedCount: number; unverifiedCount: number } {
  const ranges = findQuoteRanges(originalText, claims);
  const segments: CorrectedSegment[] = [];
  let plainText = '';
  let cursor = 0;
  let replacedCount = 0;
  let unverifiedCount = 0;

  for (const range of ranges) {
    if (range.start > cursor) {
      const chunk = originalText.slice(cursor, range.start);
      segments.push({ kind: 'text', text: chunk });
      plainText += chunk;
    }

    const originalQuote = originalText.slice(range.start, range.end);
    const { verdict, correction, id } = range.claim;

    if (verdict === 'contradicted') {
      const replacement = correction.trim() ? correction.trim() : `${originalQuote} [Needs correction]`;
      segments.push({
        kind: 'corrected',
        text: replacement,
        originalQuote,
        claimId: id,
      });
      plainText += replacement;
      replacedCount += 1;
    } else if (verdict === 'unclear') {
      const marked = `${originalQuote} [Unverified]`;
      segments.push({
        kind: 'unverified',
        text: marked,
        originalQuote,
        claimId: id,
      });
      plainText += marked;
      unverifiedCount += 1;
    } else {
      segments.push({
        kind: 'supported',
        text: originalQuote,
        originalQuote,
        claimId: id,
      });
      plainText += originalQuote;
    }

    cursor = range.end;
  }

  if (cursor < originalText.length) {
    const tail = originalText.slice(cursor);
    segments.push({ kind: 'text', text: tail });
    plainText += tail;
  }

  return { plainText, segments, replacedCount, unverifiedCount };
}

function verdictLabel(verdict: VerifiedClaim['verdict']): string {
  if (verdict === 'supported') return 'Supported';
  if (verdict === 'contradicted') return 'Contradicted';
  return 'Unclear';
}

export function buildMarkdownReport(result: FactCheckResult): string {
  const { plainText: correctedAnswer } = buildCorrectedAnswer(result.originalText, result.claims);
  const dateLabel = new Date(result.checkedAt).toLocaleString();

  const lines: string[] = [
    '# HalluciCheck Fact-Check Report',
    '',
    `Checked on: ${dateLabel}`,
    '',
    '## Summary',
    '',
    `- **Support rate:** ${result.summary.supportPercentage}% (${result.summary.supported} of ${result.summary.total} ${result.summary.total === 1 ? 'claim' : 'claims'} supported)`,
    `- **Supported:** ${result.summary.supported}`,
    `- **Contradicted:** ${result.summary.contradicted}`,
    `- **Unclear:** ${result.summary.unclear}`,
    '',
    '## Original Answer',
    '',
    result.originalText,
    '',
  ];

  if (result.claims.length > 0) {
    lines.push('## Corrected Answer (unclear statements marked unverified)', '', correctedAnswer, '', '## Claims & Sources', '');

    result.claims.forEach((claim, index) => {
      lines.push(`### ${index + 1}. ${verdictLabel(claim.verdict)} — ${claim.claimText}`);
      lines.push('');
      lines.push(`- **Quote:** "${claim.exactQuote}"`);
      lines.push(`- **Search query:** ${claim.searchQuery}`);
      lines.push(`- **Assessment:** ${claim.explanation}`);
      if (claim.verdict === 'contradicted' && claim.correction) {
        lines.push(`- **Correction:** ${claim.correction}`);
      }

      const safeSources = claim.sources.filter((s) => isSafeExternalUrl(s.url));
      if (safeSources.length > 0) {
        lines.push('- **Sources returned by Tavily:**');
        for (const src of safeSources) {
          const citedTag = src.cited ? ' (cited)' : '';
          lines.push(`  - [${src.title}](${src.url})${citedTag}`);
        }
      } else {
        lines.push('- **Sources returned by Tavily:** None');
      }
      lines.push('');
    });
  } else {
    lines.push('## Claims', '', 'No verifiable factual claims were identified in the pasted text.', '');
  }

  return lines.join('\n');
}

export function triggerFileDownload(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
