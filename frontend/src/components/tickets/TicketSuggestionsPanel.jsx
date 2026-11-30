import React, { useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardCopy,
  FileText,
  Lightbulb,
  ListChecks,
  MessageSquarePlus,
  RefreshCw,
  Search,
  Star,
  ThumbsDown,
  ThumbsUp,
  Ticket as TicketIcon,
  Gauge
} from 'lucide-react';
import toast from 'react-hot-toast';
import { knowledgeBaseService } from '../../services/knowledgeBaseService';
import { KnowledgeAttachmentPreview } from '../knowledgebase/KnowledgeAttachmentPreview';

const CONFIDENCE_STYLES = {
  strong: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  possible: 'bg-amber-50 text-amber-700 border-amber-200',
  weak: 'bg-zinc-100 text-zinc-600 border-zinc-200'
};

const PRIORITY_LABELS = { VeryHigh: 'Very High', High: 'High', Medium: 'Medium', Low: 'Low', VeryLow: 'Very Low' };

function formatDate(value) {
  if (!value) return null;
  return new Date(value).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

// Past-ticket resolutions describe what an officer did; knowledge articles are instructions.
function solutionToReply(solution) {
  const steps = (solution.steps?.length ? solution.steps : [solution.resolution]).filter(Boolean);
  const numbered = steps.map((step, index) => `${index + 1}. ${step}`);
  return solution.sourceType === 'ticket'
    ? ['Similar issues have been resolved by:', ...numbered, '', 'We will apply this fix and confirm with you once it is working.'].join('\n')
    : ['Please try the following steps:', ...numbered, '', 'If the problem continues, reply to this email and we will assist further.'].join('\n');
}

function SectionTitle({ icon, children, aside }) {
  const Icon = icon;
  return (
    <div className="flex items-center justify-between mb-2">
      <h4 className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-zinc-600">
        <Icon className="w-3.5 h-3.5 text-[#990024]" />
        {children}
      </h4>
      {aside}
    </div>
  );
}

function SolutionCard({ solution, ticketId, onUseInReply, onFeedback }) {
  const [expanded, setExpanded] = useState(false);
  const [showDocument, setShowDocument] = useState(false);
  const isTicket = solution.sourceType === 'ticket';
  const SourceIcon = isTicket ? TicketIcon : BookOpen;
  const visibleSteps = expanded ? solution.steps : solution.steps.slice(0, 3);
  const hiddenSteps = solution.steps.length - visibleSteps.length;

  const copySteps = async () => {
    try {
      await navigator.clipboard.writeText(solution.steps.length ? solution.steps.map((step, index) => `${index + 1}. ${step}`).join('\n') : solution.resolution);
      toast.success('Steps copied');
    } catch {
      toast.error('Could not copy to the clipboard');
    }
  };

  return (
    <article className={`rounded-lg border bg-white ${solution.warning ? 'border-red-200' : 'border-zinc-200'} overflow-hidden`}>
      <div className="p-4 space-y-3">
        <header className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-zinc-500">
              <SourceIcon className="w-3.5 h-3.5 shrink-0" />
              <span className="font-semibold text-zinc-700">{isTicket ? 'Past ticket' : 'Knowledge base'}</span>
              <span className="font-mono">{solution.reference}</span>
              {solution.category && <span>· {solution.category}</span>}
            </div>
            <h5 className="mt-1 text-sm font-semibold text-zinc-900 break-words">{solution.title}</h5>
          </div>
          <span
            className={`shrink-0 inline-flex items-center px-2 py-0.5 rounded-full border text-[11px] font-semibold ${CONFIDENCE_STYLES[solution.confidence]}`}
            title={`Text similarity ${solution.relevance}%`}
          >
            {solution.confidenceLabel}
          </span>
        </header>

        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-zinc-500">
          {isTicket && solution.resolvedBy && <span>Resolved by <strong className="text-zinc-700">{solution.resolvedBy}</strong></span>}
          {isTicket && solution.closedAt && <span>{formatDate(solution.closedAt)}</span>}
          {!isTicket && solution.updatedAt && <span>Updated {formatDate(solution.updatedAt)}</span>}
          {solution.requesterRating && (
            <span className="inline-flex items-center gap-0.5">
              <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
              {solution.requesterRating}/5 requester rating
            </span>
          )}
          {solution.effectiveness && <span>Fix effectiveness {solution.effectiveness}/5</span>}
        </div>

        {solution.warning && (
          <p className="flex items-start gap-1.5 rounded-md bg-red-50 border border-red-100 px-2.5 py-1.5 text-xs text-red-700">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
            <span>{solution.warning}. Use with caution.</span>
          </p>
        )}

        {visibleSteps.length > 0 ? (
          <ol className="space-y-1.5">
            {visibleSteps.map((step, index) => (
              <li key={index} className="flex gap-2 text-xs text-zinc-700 leading-relaxed">
                <span className="shrink-0 w-5 h-5 rounded-full bg-zinc-100 text-zinc-600 text-[10px] font-semibold flex items-center justify-center">{index + 1}</span>
                <span className="pt-0.5 break-words">{step}</span>
              </li>
            ))}
          </ol>
        ) : (
          !solution.attachment && <p className="text-xs text-zinc-500">No written steps; see the source for details.</p>
        )}

        {expanded && (
          <div className="space-y-2 text-xs text-zinc-600 border-t border-zinc-100 pt-3">
            {solution.problem && (
              <p><span className="font-semibold text-zinc-700">{isTicket ? 'Original problem: ' : 'Symptoms: '}</span>{solution.problem}</p>
            )}
            {solution.cause && <p><span className="font-semibold text-zinc-700">Cause: </span>{solution.cause}</p>}
            {solution.recommendations && <p><span className="font-semibold text-zinc-700">Officer's recommendation: </span>{solution.recommendations}</p>}
            {solution.affectedDevices && <p><span className="font-semibold text-zinc-700">Applies to: </span>{solution.affectedDevices}</p>}
            {solution.matchedOn?.length > 0 && (
              <div className="flex flex-wrap items-center gap-1">
                <span className="font-semibold text-zinc-700">Matched on:</span>
                {solution.matchedOn.map(term => (
                  <span key={term} className="px-1.5 py-0.5 rounded bg-zinc-100 text-zinc-600 text-[10px]">{term}</span>
                ))}
              </div>
            )}
            {solution.evidence?.length > 0 && (
              <p className="flex items-start gap-1 text-emerald-700">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                <span>{solution.evidence.join(' · ')}</span>
              </p>
            )}
          </div>
        )}

        {showDocument && solution.attachment && (
          <div className="border-t border-zinc-100 pt-3">
            <KnowledgeAttachmentPreview articleId={solution.sourceId} attachment={solution.attachment} />
          </div>
        )}
      </div>

      <footer className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 bg-zinc-50/70 border-t border-zinc-100">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => onUseInReply(solutionToReply(solution))}
            disabled={!solution.steps.length && !solution.resolution}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-[#990024] text-white text-[11px] font-semibold hover:bg-[#7d001d] disabled:opacity-40 cursor-pointer"
          >
            <MessageSquarePlus className="w-3.5 h-3.5" /> Add to reply
          </button>
          {solution.steps.length > 0 && (
            <button type="button" onClick={copySteps} className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-zinc-200 bg-white text-[11px] font-semibold text-zinc-700 hover:bg-zinc-50 cursor-pointer">
              <ClipboardCopy className="w-3.5 h-3.5" /> Copy steps
            </button>
          )}
          {solution.attachment && (
            <button type="button" onClick={() => setShowDocument(value => !value)} className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-zinc-200 bg-white text-[11px] font-semibold text-zinc-700 hover:bg-zinc-50 cursor-pointer">
              <FileText className="w-3.5 h-3.5" /> {showDocument ? 'Hide document' : 'View document'}
            </button>
          )}
          <button type="button" onClick={() => setExpanded(value => !value)} className="inline-flex items-center gap-1 px-2 py-1.5 rounded-md text-[11px] font-semibold text-zinc-600 hover:text-zinc-900 cursor-pointer">
            {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            {expanded ? 'Less' : hiddenSteps > 0 ? `Details (+${hiddenSteps} steps)` : 'Details'}
          </button>
        </div>
        <div className="flex items-center gap-1 text-[11px] text-zinc-500">
          <span className="mr-1">Helpful?</span>
          <button
            type="button"
            aria-pressed={solution.feedback.mine === true}
            onClick={() => onFeedback(ticketId, solution, true)}
            className={`inline-flex items-center gap-1 px-2 py-1 rounded-md border cursor-pointer ${solution.feedback.mine === true ? 'border-emerald-300 bg-emerald-50 text-emerald-700' : 'border-zinc-200 bg-white hover:bg-zinc-50'}`}
          >
            <ThumbsUp className="w-3 h-3" /> {solution.feedback.helpful || 0}
          </button>
          <button
            type="button"
            aria-pressed={solution.feedback.mine === false}
            onClick={() => onFeedback(ticketId, solution, false)}
            className={`inline-flex items-center gap-1 px-2 py-1 rounded-md border cursor-pointer ${solution.feedback.mine === false ? 'border-red-300 bg-red-50 text-red-700' : 'border-zinc-200 bg-white hover:bg-zinc-50'}`}
          >
            <ThumbsDown className="w-3 h-3" /> {solution.feedback.notHelpful || 0}
          </button>
        </div>
      </footer>
    </article>
  );
}

/**
 * Suggested solutions for a ticket: proven fixes from closed tickets and the knowledge base,
 * next steps, what to ask the requester, a priority check and related open tickets.
 */
export const TicketSuggestionsPanel = ({ ticket, suggestions, loading, onReload, onUseInReply, onSuggestionsChange }) => {
  const [showAll, setShowAll] = useState(false);

  const handleFeedback = async (ticketId, solution, helpful) => {
    const previous = solution.feedback;
    if (previous.mine === helpful) return;
    const next = {
      mine: helpful,
      helpful: previous.helpful + (helpful ? 1 : 0) - (previous.mine === true ? 1 : 0),
      notHelpful: previous.notHelpful + (helpful ? 0 : 1) - (previous.mine === false ? 1 : 0)
    };
    const update = feedback => onSuggestionsChange(current => ({
      ...current,
      solutions: current.solutions.map(item => (item.key === solution.key ? { ...item, feedback } : item))
    }));
    update(next);
    try {
      await knowledgeBaseService.sendSuggestionFeedback(ticketId, { sourceType: solution.sourceType, sourceId: solution.sourceId, helpful });
      toast.success(helpful ? 'Thanks: this fix will rank higher for similar tickets' : 'Thanks: this fix will rank lower for similar tickets');
    } catch (error) {
      update(previous);
      toast.error(error.message || 'Could not save feedback');
    }
  };

  const askRequester = () => {
    onUseInReply([
      'To help us resolve this as quickly as possible, please confirm:',
      ...suggestions.missingInfo.map(item => `- ${item}`)
    ].join('\n'));
  };

  const solutions = suggestions?.solutions || [];
  const visibleSolutions = showAll ? solutions : solutions.slice(0, 3);
  const incidents = suggestions?.activeIncidents;
  const priority = suggestions?.priorityAssessment;

  return (
    <section className="bg-white rounded-lg border border-zinc-200" aria-labelledby="suggested-solutions-title">
      <header className="flex items-start justify-between gap-3 px-5 py-4 border-b border-zinc-100">
        <div>
          <h3 id="suggested-solutions-title" className="flex items-center gap-2 text-sm font-bold text-zinc-900">
            <Lightbulb className="w-4 h-4 text-[#990024]" />
            Suggested Solutions
          </h3>
          <p className="mt-0.5 text-xs text-zinc-500">
            {suggestions
              ? `Searched ${suggestions.searched.tickets} resolved tickets and ${suggestions.searched.articles} knowledge articles`
              : 'Proven fixes from resolved tickets and the knowledge base'}
          </p>
        </div>
        <button
          type="button"
          onClick={onReload}
          disabled={loading}
          title="Search again"
          className="p-1.5 rounded-md text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 disabled:opacity-40 cursor-pointer"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </header>

      <div className="p-5 space-y-5">
        {loading && !suggestions && (
          <div className="space-y-3" aria-busy="true">
            <p className="flex items-center gap-2 text-xs text-zinc-500"><Search className="w-3.5 h-3.5" /> Searching past tickets and the knowledge base...</p>
            {[0, 1].map(item => <div key={item} className="h-24 rounded-lg bg-zinc-100 animate-pulse" />)}
          </div>
        )}

        {!loading && !suggestions && (
          <p className="text-xs text-zinc-500">Suggestions are not available right now. Try again with the refresh button.</p>
        )}

        {suggestions && (
          <>
            {incidents?.possibleOutage && (
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-3.5">
                <p className="flex items-start gap-2 text-xs font-semibold text-amber-800">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  Possible wider incident
                </p>
                <p className="mt-1 text-xs text-amber-800">{incidents.message}</p>
                <ul className="mt-2 grid gap-1 sm:grid-cols-2">
                  {incidents.related.slice(0, 6).map(item => (
                    <li key={item.id} className="text-[11px] text-amber-900 truncate">
                      <span className="font-mono font-semibold">{item.ticketNumber}</span> · {item.subject}
                      {item.department ? ` · ${item.department}` : ''}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {incidents?.duplicates?.length > 0 && (
              <div className="rounded-lg border border-sky-200 bg-sky-50 p-3 text-xs text-sky-900">
                <p className="font-semibold">Possible duplicate from the same requester</p>
                {incidents.duplicates.slice(0, 3).map(item => (
                  <p key={item.id} className="mt-0.5 truncate"><span className="font-mono">{item.ticketNumber}</span> · {item.subject} ({item.status === 'InProgress' ? 'In Progress' : item.status === 'OnHold' ? 'On Hold' : item.status})</p>
                ))}
              </div>
            )}

            <div>
              <SectionTitle
                icon={CheckCircle2}
                aside={suggestions.detectedTopics?.length > 0 && (
                  <div className="hidden sm:flex flex-wrap justify-end gap-1">
                    {suggestions.detectedTopics.map(topic => (
                      <span key={topic} className="px-1.5 py-0.5 rounded bg-zinc-100 text-[10px] text-zinc-600">{topic}</span>
                    ))}
                  </div>
                )}
              >
                Likely fixes
              </SectionTitle>
              <p className="text-xs text-zinc-600 mb-3">{suggestions.headline}</p>
              {solutions.length > 0 ? (
                <div className="space-y-3">
                  {visibleSolutions.map(solution => (
                    <SolutionCard
                      key={solution.key}
                      solution={solution}
                      ticketId={ticket.id}
                      onUseInReply={onUseInReply}
                      onFeedback={handleFeedback}
                    />
                  ))}
                  {solutions.length > 3 && (
                    <button type="button" onClick={() => setShowAll(value => !value)} className="text-xs font-semibold text-[#990024] hover:underline cursor-pointer">
                      {showAll ? 'Show fewer' : `Show ${solutions.length - 3} more related fix${solutions.length - 3 === 1 ? '' : 'es'}`}
                    </button>
                  )}
                </div>
              ) : (
                <div className="rounded-lg border border-dashed border-zinc-200 p-4 text-xs text-zinc-500">
                  Nothing similar has been resolved before. Follow the next steps below; when you resolve this ticket, your resolution will be suggested for similar issues.
                </div>
              )}
            </div>

            <div className="grid gap-4 lg:grid-cols-2">
              <div className="rounded-lg border border-zinc-200 p-4">
                <SectionTitle icon={ListChecks}>Next steps</SectionTitle>
                <p className="text-[11px] text-zinc-500 mb-2">{suggestions.recommendedActions.source === 'playbook' ? suggestions.recommendedActions.basedOn : `From ${suggestions.recommendedActions.basedOn}`}</p>
                <ol className="space-y-1.5">
                  {suggestions.recommendedActions.steps.map((step, index) => (
                    <li key={index} className="flex gap-2 text-xs text-zinc-700 leading-relaxed">
                      <span className="shrink-0 text-[10px] font-semibold text-zinc-400 pt-0.5 w-4">{index + 1}.</span>
                      <span>{step}</span>
                    </li>
                  ))}
                </ol>
              </div>

              <div className="space-y-4">
                <div className="rounded-lg border border-zinc-200 p-4">
                  <SectionTitle
                    icon={MessageSquarePlus}
                    aside={suggestions.missingInfo.length > 0 && (
                      <button type="button" onClick={askRequester} className="text-[11px] font-semibold text-[#990024] hover:underline cursor-pointer">Ask in reply</button>
                    )}
                  >
                    Ask the requester
                  </SectionTitle>
                  {suggestions.missingInfo.length > 0 ? (
                    <ul className="space-y-1 text-xs text-zinc-700">
                      {suggestions.missingInfo.map(item => <li key={item} className="flex gap-1.5"><span className="text-zinc-400">•</span>{item}</li>)}
                    </ul>
                  ) : (
                    <p className="text-xs text-zinc-500">The request has the key details needed.</p>
                  )}
                </div>

                <div className="rounded-lg border border-zinc-200 p-4">
                  <SectionTitle icon={Gauge}>Priority check</SectionTitle>
                  <p className="text-xs text-zinc-700">
                    Current <strong>{PRIORITY_LABELS[priority.current] || priority.current}</strong>
                    {priority.shouldReview && (
                      <> · suggested <strong className="text-[#990024]">{PRIORITY_LABELS[priority.suggested] || priority.suggested}</strong></>
                    )}
                  </p>
                  <p className="mt-0.5 text-[11px] text-zinc-500">{priority.shouldReview ? priority.reason : 'The current priority looks right.'}</p>
                </div>
              </div>
            </div>

            {!incidents?.possibleOutage && incidents?.related?.length > 0 && (
              <div>
                <SectionTitle icon={TicketIcon}>Related open tickets</SectionTitle>
                <ul className="space-y-1">
                  {incidents.related.slice(0, 3).map(item => (
                    <li key={item.id} className="text-xs text-zinc-700 truncate"><span className="font-mono text-zinc-500">{item.ticketNumber}</span> · {item.subject}</li>
                  ))}
                </ul>
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
};
