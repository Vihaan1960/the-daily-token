import type { Issue, IssuePages, SourceRef } from '../src/lib/types';

/**
 * Specimen copy for `npm run generate -- --mock`.
 * Evergreen explanatory pieces, not news: nothing here reports a real event.
 * Source links point at the publications' home pages.
 */
const SRC: Record<string, SourceRef> = {
  tldr: { name: 'TLDR AI', url: 'https://tldr.tech/ai' },
  rundown: { name: 'The Rundown', url: 'https://www.therundown.ai' },
  superhuman: { name: 'Superhuman AI', url: 'https://www.superhuman.ai' },
  neuron: { name: 'The Neuron', url: 'https://www.theneurondaily.com' },
  bens: { name: "Ben's Bites", url: 'https://www.bensbites.com' },
  smol: { name: 'AI News (smol.ai)', url: 'https://news.smol.ai' },
  techmeme: { name: 'Techmeme', url: 'https://www.techmeme.com' },
  hn: { name: 'Hacker News', url: 'https://news.ycombinator.com' },
  verge: { name: 'The Verge', url: 'https://www.theverge.com/ai-artificial-intelligence' },
  reuters: { name: 'Reuters', url: 'https://www.reuters.com/technology/' },
  hf: { name: 'Hugging Face Papers', url: 'https://huggingface.co/papers' },
  openai: { name: 'OpenAI', url: 'https://openai.com/news/' },
  anthropic: { name: 'Anthropic', url: 'https://www.anthropic.com/news' },
  deepmind: { name: 'Google DeepMind', url: 'https://deepmind.google/discover/blog/' },
  meta: { name: 'Meta AI', url: 'https://ai.meta.com/blog/' },
  importai: { name: 'Import AI', url: 'https://importai.substack.com' },
  batch: { name: 'The Batch', url: 'https://www.deeplearning.ai/the-batch/' },
  explained: { name: 'AI Explained', url: 'https://www.youtube.com/@aiexplained-official' },
};
const s = (...keys: (keyof typeof SRC)[]) => keys.map((k) => SRC[k]);

const LEAD_VARIANTS = [
  { headline: 'Context Windows Keep Growing. The Bills Keep Pace.', deck: 'Why a million tokens of room changes how you prompt, and what it still does not fix' },
  { headline: 'A Million Tokens of Room, and Still No Free Lunch', deck: 'Long prompts are now practical. Careless ones are now expensive' },
  { headline: 'Bigger Windows, Same Old Discipline', deck: 'What to put first, what to put last, and what to leave out of a very long prompt' },
  { headline: 'The Long Prompt Era Arrives With the Meter Running', deck: 'Capacity went up tenfold. Attention to what goes in it has to follow' },
];

const pages = (variant: number): IssuePages => ({
  front: {
    lead: {
      kicker: 'The Lead',
      ...LEAD_VARIANTS[variant % LEAD_VARIANTS.length],
      byline: 'By the Token Desk',
      body: `The quiet arms race of the year is not about which model is smartest. It is about how much a model can hold in its head at once. Context windows that topped out at a few thousand tokens not long ago now stretch past a million, and the practical effect is that whole codebases, contracts and quarter-long chat histories fit into a single request.

What changed is mostly engineering: cheaper attention, better caching, and pricing that rewards reusing the same long prefix. Why it matters is less obvious. A larger window does not make a model read more carefully. Recall still sags in the middle of very long prompts, and every token you send is a token you pay for, on every call.

The working advice from practitioners is consistent. Put stable material first, such as instructions, reference documents and tool definitions, so the provider can cache it. Put the question last. Ask the model to quote the passages it relied on before it answers, which keeps it honest and gives you something to check. Measure cost per finished task rather than per request, because a cheap call that needs three retries is not cheap.

For teams choosing between a long prompt and a retrieval pipeline, the answer is now usually both: retrieve generously, then let the window absorb the slack. The window got bigger. The need to think about what goes in it did not.`,
      sources: s('tldr', 'verge', 'anthropic', 'openai'),
    },
    secondary: [
      {
        kicker: 'Agents',
        headline: 'Agents Graduate From Demos to Dull, Useful Work',
        byline: 'By the Token Desk',
        body: `The agent demos of last year booked imaginary holidays. The deployments that have survived do something less photogenic: they reconcile invoices, triage support queues and open pull requests that a person still reviews.

The pattern behind the survivors is narrow scope and a hard stop. Each agent gets a short list of tools, a budget of steps, and a rule for when to hand the problem to a human. Teams report that reliability comes less from a cleverer model than from better tool descriptions and an honest log of what the agent tried.

To apply it, start with a task you already do by checklist. If you cannot write the checklist, the agent cannot follow it either.`,
        sources: s('rundown', 'neuron', 'hn'),
      },
      {
        kicker: 'Evaluation',
        headline: 'Your Private Eval Set Is Now Your Most Valuable Asset',
        byline: 'By the Token Desk',
        body: `Public leaderboards have become a poor guide to which model suits a given job. Scores cluster near the ceiling, and the tasks seldom resemble real work.

The teams that switch models with confidence keep a private set of fifty to two hundred examples drawn from their own traffic, each with a known good answer or a grading rubric. When a new model ships, they run the set, read the failures, and decide in an afternoon.

Building one is unglamorous. Sample real requests, strip personal data, write down what a correct response looks like, and keep a slice hidden so you cannot tune against it. It is the cheapest insurance in the field.`,
        sources: s('batch', 'smol', 'hf'),
      },
    ],
    briefs: [
      {
        headline: 'Structured Output Becomes Table Stakes',
        body: `Major APIs now constrain responses to a supplied JSON schema. The practical gain is fewer parsing retries. The limit: a valid shape says nothing about whether the values inside are true.`,
        sources: s('tldr', 'openai'),
      },
      {
        headline: 'Voice Latency Drops Below the Awkward Pause',
        body: `Speech models now reply quickly enough to interrupt, and be interrupted. Builders say turn-taking, not audio quality, is the hard part that remains. Test with people who talk over each other.`,
        sources: s('verge', 'superhuman'),
      },
      {
        headline: 'Open Weights Narrow the Gap on Routine Tasks',
        body: `Freely downloadable models handle summarising, extraction and classification well enough for many teams. The trade is operational: you save on tokens and inherit the pager. Budget for both.`,
        sources: s('hf', 'meta'),
      },
      {
        headline: 'Prompt Injection Remains Unsolved, Merely Managed',
        body: `No lab claims a complete defence against instructions hidden in web pages or documents. Current practice is containment: least-privilege tools, confirmation before irreversible actions, and treating fetched text as data.`,
        sources: s('anthropic', 'hn'),
      },
    ],
  },

  labs: {
    main: {
      kicker: 'Field Guide',
      headline: 'How to Read a Model Release Without the Marketing',
      deck: 'Four questions that turn a launch post into a decision',
      byline: 'By the Token Desk',
      body: `Every frontier lab now ships on a rhythm, and every launch post follows the same script: a chart that goes up, a handful of benchmark wins, and a customer quote. Reading one usefully takes about ten minutes if you know where to look.

First, find the model card or system card, not the blog post. It lists what was tested, what was not, and the known failure modes. Second, check the price per million tokens for input and output separately; output is usually five times dearer, so a chattier model can cost more at the same sticker price. Third, look for what was removed. Recent releases have dropped sampling controls, changed how thinking is configured, or retired older tool versions, and those are the changes that break running code.

Fourth, ignore any benchmark you cannot map to your own work. A two-point gain on a coding suite tells you little about contract review.

Then try it properly. Run your private evaluation set, compare cost per completed task against your current model, and read twenty failures by hand. The release notes tell you what the lab measured. Your own examples tell you what you will get.`,
      sources: s('openai', 'anthropic', 'deepmind', 'meta'),
    },
    secondary: [
      {
        kicker: 'Distillation',
        headline: 'Small Models Inherit the Hard Homework',
        body: `The most consequential releases are often the cheapest ones. Labs now distil their largest systems into small, fast models that handle the bulk of everyday requests at a fraction of the cost.

Why it matters: a pipeline that routes easy work to a small model and escalates only the hard cases can cut spend sharply without users noticing. The catch is that routing needs its own evaluation, and each model keeps a separate cache.

To try it, log a week of requests, label which ones the small model answers acceptably, and set the threshold from the data rather than from instinct.`,
        sources: s('deepmind', 'tldr'),
      },
      {
        kicker: 'Interfaces',
        headline: 'Tool Use Becomes the Default Interface',
        body: `Models are increasingly judged by how well they call functions, not how well they chat. Releases now advertise parallel tool calls, strict schemas and the ability to search a large tool catalogue on demand.

What changes for builders is where the effort goes. A tool description is a prompt: name it plainly, say when to use it, and say when not to. Return errors the model can act on rather than a bare failure.

A useful test is to hand your tool list to a colleague with no context. If they cannot tell which one to call, neither can the model.`,
        sources: s('anthropic', 'openai', 'smol'),
      },
      {
        kicker: 'Safety',
        headline: 'Safety Notes Move From Appendix to Front Matter',
        body: `System cards now open with what a model will decline to do and how those limits were tested. Labs describe classifier layers that sit beside the model and can stop a response in mid-stream.

For developers this is an engineering fact as much as a policy one. A refusal arrives as a normal response with its own stop reason, so code that only checks for errors will miss it.

Handle it on purpose: check the stop reason before reading the content, decide whether to fall back to another model, and tell the user plainly when a request was declined. Silence reads as a bug.`,
        sources: s('anthropic', 'deepmind', 'verge'),
      },
    ],
  },

  research: {
    main: {
      kicker: 'State of the Field',
      headline: 'Benchmarks Saturate. Researchers Reach for Messier Tests.',
      deck: 'When every model scores ninety-five, the last five points stop meaning much',
      byline: 'By the Token Desk',
      body: `A benchmark has a short working life. It is published, models improve against it, its questions leak into training data, and within two years the top scores bunch so tightly that the ranking is mostly noise. Much of this season's research is a response to that cycle.

The replacement tests share three traits. They are long: tasks that take a person hours, graded on whether the work was finished rather than on one answer. They are refreshed: new questions written after a model's training cutoff, so memory cannot help. And they are graded by rubric or by execution, such as whether the code runs or the spreadsheet balances, instead of by matching a string.

Why it matters outside the lab: these tests look much more like real jobs, so their results transfer better. They are also dearer to run and noisier, which means small differences should be read with suspicion.

To apply the lesson, borrow the design. When you evaluate a model for your own use, prefer a few realistic end-to-end tasks over many trivia questions, rerun them when the model changes, and report the spread across runs, not only the best one. A single run is an anecdote with a decimal point.`,
      sources: s('hf', 'importai', 'batch'),
    },
    notes: [
      {
        kicker: 'Paper of Note',
        headline: 'Sparse Autoencoders, Explained by Their Failures',
        body: `Interpretability work has leaned on sparse autoencoders to split a model's activations into readable features. A run of recent papers examines where the method breaks: features that split or merge as the dictionary grows, and concepts that never appear at all.

The useful takeaway is caution, not despair. Treat a discovered feature as a hypothesis and test it by intervening on it. If changing the feature does not change the behaviour, the label was a story.`,
        sources: s('hf', 'importai'),
      },
      {
        kicker: 'Paper of Note',
        headline: 'Synthetic Data That Admits What It Is',
        body: `Training on model-written data works better when the pipeline keeps track of provenance. Several groups report that mixing a fixed share of human text with labelled synthetic examples avoids the slow drift seen when models feed on their own output.

For practitioners the recipe is simple: tag generated examples, cap their proportion, and hold out a human-written test set that never touches the generator. Check that set first when quality slips.`,
        sources: s('hf', 'batch'),
      },
      {
        kicker: 'Paper of Note',
        headline: 'Long-Horizon Agents and the Arithmetic of Error',
        body: `If each step of a task succeeds ninety-nine times in a hundred, a hundred-step task still fails more often than it succeeds. Papers on long-running agents now focus on recovery rather than raw accuracy: checkpoints, self-verification and the ability to notice a wrong turn.

The design lesson is to give an agent a way to test its own work, such as running the code or re-reading the file, before it reports success.`,
        sources: s('hf', 'smol'),
      },
    ],
  },

  howItWorks: {
    feature: {
      kicker: 'Tutorial',
      headline: 'Prompt Caching, From First Principles',
      deck: 'The cheapest speed-up in applied AI is also the easiest to break by accident',
      byline: 'By the Token Desk',
      body: `Most applications send a model the same long preamble on every request: a system prompt, a set of tool definitions, perhaps a reference document. Prompt caching lets the provider process that preamble once, keep the result for a few minutes, and charge a fraction of the normal price each time it is reused. Requests also start answering sooner, because the expensive part of reading is already done.

The mechanism is a prefix match. The provider compares the start of your request, byte for byte, with what it has stored. If the first ten thousand tokens are identical, they are read from the cache. If a single character differs at token five hundred, everything after that point is processed again at full price. Nothing warns you when this happens; the request simply costs more.

That one rule explains nearly every caching problem. A timestamp in the system prompt changes each second and invalidates the lot. So does a tool list assembled in a different order on each call, a user's name interpolated near the top, or JSON whose keys are not sorted. None of these are errors. They are just expensive.

The fix is to order a prompt by how often each part changes. Tools come first, since they change with a deployment. The system prompt follows. Long documents come next, then the conversation so far, and finally the new question. You mark the end of the stable section with a cache breakpoint, and anything volatile goes after it.

It is worth knowing the limits. A prefix must reach a minimum length before it is cached at all, usually around a thousand tokens. Writing to the cache costs a little more than a normal read, so a prompt used once gains nothing. And caches are specific to a model: switch models mid-conversation and you start cold.

Finally, verify rather than assume. Every response reports how many input tokens were read from cache. If that number is zero on the second identical request, something near the top of your prompt is changing, and it is usually a clock.`,
      sources: s('anthropic', 'openai', 'batch'),
    },
    tryIt: {
      title: 'Try it this afternoon',
      steps: [
        'Send the same request twice and read the usage block. Cached input tokens should be zero on the first call and large on the second.',
        'If they stay at zero, diff the two request bodies. Look first for dates, random identifiers and unordered lists near the top.',
        'Move anything that varies below the breakpoint, then compare cost per task across a full day, not a single call.',
      ],
    },
  },

  industry: {
    main: {
      kicker: 'Markets',
      headline: 'The Compute Bill Comes Due, and Buyers Learn to Negotiate',
      deck: 'What procurement teams now ask for besides a lower price per token',
      byline: 'By the Token Desk',
      body: `For two years companies bought AI the way they once bought cloud storage: by the unit, at list price, with a credit card. As monthly bills move from rounding error to line item, the purchase has turned into a negotiation, and the terms being argued over say a good deal about where the industry is.

Price per token is the least of it. Buyers want committed-use discounts, but they also want the right to move that commitment to a newer model when one ships, since a twelve-month contract can span three generations. They ask for guaranteed capacity at peak hours, because a cheap model that returns overload errors on Monday morning is not cheap. And they ask where their data is processed and how long it is kept, in writing.

Vendors, for their part, are steering customers towards features that lower real cost without lowering list price: caching, batch processing at a discount for work that can wait, and smaller models for routine traffic.

The practical advice for a team without a procurement department is to measure before talking. Know your volume by model, your share of cacheable input, and how much of your workload could run overnight. Those three numbers are worth more at the table than any benchmark.`,
      sources: s('reuters', 'techmeme', 'verge'),
    },
    secondary: [
      {
        kicker: 'Enterprise',
        headline: 'Companies Standardise on Tests Before Vendors',
        body: `Large buyers have stopped choosing a single model supplier. Instead they standardise on an internal evaluation suite and an abstraction layer, then let teams pick whichever model passes.

The effect is to make switching cheap, which keeps prices honest. It also moves the hard work in-house: someone must own the test set and keep it current.

If you are setting this up, begin with the suite. An abstraction layer with nothing to measure against only makes it easier to change models at random.`,
        sources: s('techmeme', 'tldr'),
      },
      {
        kicker: 'Startups',
        headline: 'The Agent Shakeout Favours the Boring',
        body: `Funding for general-purpose agent startups has cooled, while companies selling one narrow workflow to one industry continue to raise. Investors cite the same reason: a narrow product can show a customer exactly how many hours it saved.

For founders the lesson is to pick a job with a clear before and after. For buyers it is a reminder to ask for that measurement, and to be wary of any pitch whose central claim is that the product can do anything.`,
        sources: s('techmeme', 'bens', 'rundown'),
      },
      {
        kicker: 'Hardware',
        headline: 'Chips Loosen. Power Does Not.',
        body: `The shortage of accelerators that defined the last two years has eased. The constraint has moved downstream, to electricity and the time it takes to connect a new data centre to the grid.

This matters to ordinary developers because it shapes which regions have capacity and at what price. Expect more region-specific pricing and more encouragement to run deferrable work off-peak. If your workload can wait a few hours, say so; there is usually a discount for patience.`,
        sources: s('reuters', 'verge'),
      },
    ],
  },

  community: {
    main: {
      kicker: 'The Thread',
      headline: 'Programmers Argue About Vibe Coding, Again, and Usefully This Time',
      deck: 'A long thread settles on a rule: generate freely, review as if a stranger wrote it',
      byline: 'By the Token Desk',
      body: `The week's longest discussion among working programmers began with a familiar complaint: code written by describing what you want and accepting what appears is fast to produce and miserable to maintain. What followed was more constructive than usual.

The thread converged on a distinction between throwaway and durable code. For a script you will run once, a prototype or a data-cleaning job, generating and moving on is entirely reasonable. For anything another person will have to change in six months, the consensus was that the author must be able to explain each line, whoever typed it.

Several commenters described the same working habit. Ask for a plan before any code. Ask for tests before the implementation. Keep changes small enough to read in one sitting, and reject anything you would not approve from a colleague.

The most upvoted reply was also the shortest: the model is a fast junior with perfect recall and no memory of yesterday. Manage accordingly.`,
      sources: s('hn', 'smol'),
    },
    overheard: [
      {
        headline: 'On reading diffs',
        body: `One maintainer reported that review time, not writing time, is now the bottleneck on their project. Their fix was a rule that every generated pull request must come with a three-sentence summary a human wrote. Submissions fell by half; merges did not.`,
        sources: s('hn'),
      },
      {
        headline: 'On local models',
        body: `A popular post walked through running a capable open model on a two-year-old laptop. The comments agreed it is good enough for autocomplete and private notes, and disagreed, at length, about whether the fan noise counts as a cost.`,
        sources: s('hn', 'hf'),
      },
      {
        headline: 'On prompt files',
        body: `Developers compared the instruction files they keep in their repositories for coding assistants. The shared finding: short files that state conventions and commands work; long files of stern warnings are mostly ignored, by models and people alike.`,
        sources: s('hn', 'bens'),
      },
      {
        headline: 'On learning',
        body: `A teacher asked how beginners should use assistants. The most supported answer was to have the model explain and quiz rather than write, and to type the solution by hand at least once. Understanding, it turns out, still does not download.`,
        sources: s('hn', 'neuron'),
      },
    ],
  },

  context: {
    features: [
      {
        kicker: 'Policy',
        headline: 'Why Compute Thresholds Age Badly',
        byline: 'Drawing on Import AI',
        body: `Regulators like bright lines, and the brightest available line in AI has been compute: rules that apply only to models trained with more than a set amount of processing power. The appeal is obvious. Compute can be measured, and it has tracked capability reasonably well.

The trouble is that efficiency improves every year. A capability that needed a vast training run in one generation arrives in a model a tenth the size in the next, and then on a laptop. A fixed threshold therefore covers fewer of the systems it was written for as time passes.

The alternatives under discussion tie obligations to what a model can do, as shown by standard tests, or to how widely it is deployed. Both are harder to administer. Both also describe the thing people are actually worried about.

For readers who build rather than regulate, the point is practical: compliance questions are moving from how a model was trained to how it behaves, and that is something you can test yourself.`,
        sources: s('importai'),
      },
      {
        kicker: 'Practice',
        headline: 'Teaching With Models Instead of Around Them',
        byline: 'Drawing on The Batch',
        body: `Courses that banned AI assistants two years ago have largely given up, and the more interesting ones have redesigned their assignments instead. The shift is from grading the artefact to grading the reasoning behind it.

In practice that means oral defences of written work, assignments that require a log of prompts and revisions, and exercises where students must find the errors in a model's answer. The last of these is popular because it teaches the subject and the scepticism together.

Why it matters beyond the classroom: the same approach works for training new staff. Asking a junior analyst to critique a generated draft reveals what they understand faster than asking them to write one.

To try it, take a task you normally assign, generate a plausible answer with two subtle mistakes, and ask the learner to find them. Their explanation of what is wrong is the real assessment.`,
        sources: s('batch'),
      },
      {
        kicker: 'Explainer',
        headline: 'What Reasoning Effort Actually Buys',
        byline: 'Drawing on AI Explained',
        body: `Most current models expose a dial marked effort, from low to high or beyond. It governs how much private working-out the model does before it replies, and it is billed as output whether or not you see it.

The useful mental model is a student with scratch paper. On arithmetic or a lookup, extra paper changes nothing except the time taken. On a proof, a tricky refactor or a plan with many constraints, it is the difference between a guess and an answer.

That suggests a simple policy. Run routine classification, extraction and chat at low effort. Reserve high effort for multi-step problems where a wrong answer is costly, and test the level below before paying for the level above, since gains near the top are uneven.

One caution: effort changes how hard a model thinks, not how long its reply is. If answers are too wordy, say so in the prompt.`,
        sources: s('explained', 'anthropic'),
      },
    ],
  },

  back: {
    briefs: [
      {
        headline: 'Batch Jobs: Half Price for Patience',
        body: `Work that can wait a day, such as nightly summaries or bulk classification, runs through batch endpoints at roughly half the usual rate. Few teams use them. Most have at least one job that qualifies.`,
        sources: s('openai', 'anthropic'),
      },
      {
        headline: 'Count Tokens, Do Not Guess',
        body: `Characters divided by four is a rough guide that fails on code and on languages other than English. Providers offer a free counting endpoint. Use it before a long prompt meets a hard limit.`,
        sources: s('tldr'),
      },
      {
        headline: 'Images In, Tables Out',
        body: `Vision models now read charts, receipts and screenshots reliably enough for routine extraction. Accuracy still drops on dense tables and handwriting. Keep a human check on anything that ends up in a ledger.`,
        sources: s('deepmind', 'superhuman'),
      },
      {
        headline: 'The System Prompt Is Not a Secret',
        body: `Assume users can extract any instruction you give a model. Keep credentials and business logic on your server, and write the prompt as if it will be published. Eventually it tends to be.`,
        sources: s('hn', 'verge'),
      },
      {
        headline: 'Streaming Hides Latency, Not Cost',
        body: `Showing words as they arrive makes a slow response feel quick. It does not make it cheaper, and it complicates error handling: a refusal can arrive halfway through. Plan for the partial reply.`,
        sources: s('neuron'),
      },
      {
        headline: 'Read the Deprecation Page',
        body: `Models are retired on a published schedule, often with a year's notice. Put the dates in a calendar. The most common production outage in this field is a model name that stopped existing.`,
        sources: s('openai', 'meta'),
      },
    ],
    token: {
      term: 'Logit',
      pronunciation: 'LOH-jit',
      definition: `The raw score a model assigns to every possible next token before those scores are turned into probabilities. A higher logit means a likelier token. Sampling settings such as temperature work by rescaling logits: low values sharpen the gap between candidates, high values flatten it. Seeing one is like reading a chef's notes rather than the menu.`,
    },
  },
});

/** 05:00 IST on the given calendar date, as a UTC instant. */
export function publishedAtFor(date: string): string {
  return new Date(`${date}T05:00:00+05:30`).toISOString();
}

export function buildMockIssue(date: string, number: number): Issue {
  const p = pages(number);
  const used = new Map<string, { name: string; url: string; items: number }>();
  const visit = (v: unknown) => {
    if (Array.isArray(v)) v.forEach(visit);
    else if (v && typeof v === 'object') {
      const o = v as Record<string, unknown>;
      if (typeof o.name === 'string' && typeof o.url === 'string' && Object.keys(o).length === 2) {
        const cur = used.get(o.name);
        if (cur) cur.items++;
        else used.set(o.name, { name: o.name, url: o.url as string, items: 1 });
      } else Object.values(o).forEach(visit);
    }
  };
  visit(p);
  return {
    date,
    number,
    publishedAt: publishedAtFor(date),
    mock: true,
    pages: p,
    meta: {
      generatedAt: new Date().toISOString(),
      model: 'mock (no API call)',
      sourcesUsed: [...used.values()],
      sourcesFailed: [],
    },
  };
}
