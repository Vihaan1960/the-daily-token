import type { Issue, SectionKey } from '../src/lib/types';
import { draftToPages, materialCapacity, materialPages, type Draft, type Material, type MaterialCluster } from './draft';
import { BUDGETS, CAPACITY, UPDATE_LOAD, STORY_EXTRA, UPDATE_EXTRA } from '../src/lib/schema';

/**
 * Specimen edition for `npm run generate -- --mock`: placeholder copy at realistic lengths,
 * laid out by the same draft → pages code as a real edition (so the coverage and link checks
 * run too). Nothing here reports a real event; companies are unnamed and links point at the
 * outlets' home pages.
 */
const OUT: Record<string, string> = {
  'TLDR AI': 'https://tldr.tech/ai',
  'The Verge': 'https://www.theverge.com/ai-artificial-intelligence',
  Techmeme: 'https://www.techmeme.com',
  'Hacker News': 'https://news.ycombinator.com',
  TechCrunch: 'https://techcrunch.com/category/artificial-intelligence/',
  'MIT Technology Review': 'https://www.technologyreview.com/topic/artificial-intelligence/',
  'Hugging Face': 'https://huggingface.co/blog',
  'Simon Willison': 'https://simonwillison.net',
  'The Rundown AI': 'https://www.therundown.ai',
  'AI News (smol.ai)': 'https://news.smol.ai',
};

type Place = 'lead' | 'front' | SectionKey | 'quick';
interface Spec {
  place: Place;
  kind: 'story' | 'update';
  kicker?: string;
  headline: string;
  deck?: string;
  body: string; // story body or update text
  out: string[];
  section?: SectionKey; // for quick
  sixty?: string;
}

const SPECIMEN: Spec[] = [
  {
    place: 'lead', kind: 'story', kicker: 'Specimen', headline: 'A Frontier Lab Ships a Faster Model at Half the Price',
    deck: 'The release resets what a mid-sized team pays for everyday agent work',
    body: 'A leading lab released a new mid-sized model on Tuesday and cut its price for input text by half compared with the model it replaces, while publishing benchmark results that put it level with last spring\'s flagship on coding and long-document tasks.\n\nThe change matters less for the scores than for the arithmetic. Teams that run agents all day pay mostly for the text they send in, so halving that price moves projects that were marginal into the black. Rival labs have answered every price cut this year within weeks, and the market will now watch for the next one.',
    out: ['TLDR AI', 'The Verge', 'Techmeme'], sixty: 'A frontier lab halves input prices on a new mid-sized model',
  },
  { place: 'front', kind: 'story', headline: 'Court Pauses a State AI Law Days Before It Takes Effect', body: 'A federal judge put a state law on automated hiring tools on hold while a challenge proceeds. Employers had been preparing audits; the pause leaves them unsure whether to finish.', out: ['The Verge', 'MIT Technology Review'], sixty: 'A court pauses a state law on AI hiring tools' },
  { place: 'front', kind: 'story', headline: 'Chipmaker Reports Record Data-Centre Sales', body: 'A large chip designer said data-centre revenue rose again, driven by orders for AI accelerators. It warned that power supply, not demand, now limits how fast customers can build.', out: ['Techmeme', 'TechCrunch'], sixty: 'Data-centre chip sales set another record' },
  { place: 'front', kind: 'story', headline: 'Open Model Tops a Popular Coding Leaderboard', body: 'An openly licensed model took first place on a widely watched coding benchmark for the first time. Developers can run it on their own hardware, which matters to companies that cannot send code out.', out: ['Hugging Face', 'Hacker News'], sixty: 'An open model leads a coding leaderboard' },
  { place: 'products', kind: 'story', headline: 'Assistant App Adds Memory Across Devices', body: 'A popular assistant now remembers preferences across phone and desktop, with a page to review and delete what it keeps. Privacy groups asked for clearer defaults.', out: ['The Verge'], sixty: 'An assistant remembers you across devices' },

  { place: 'models', kind: 'story', kicker: 'Release', headline: 'Lab Publishes a Smaller Model for Phones', body: 'A lab released a compact model built to run on recent phones without a network connection. It handles summaries and replies on the device, which keeps messages private and cuts serving costs.', out: ['TLDR AI', 'The Rundown AI'] },
  { place: 'models', kind: 'story', headline: 'Reasoning Model Gets a Cheaper Tier', body: 'A reasoning model is now offered in a lower-effort mode that answers faster for routine questions. Customers choose the effort per request, so simple work stops paying for long deliberation.', out: ['AI News (smol.ai)'] },
  { place: 'models', kind: 'story', headline: 'Lab Retires Two Older Models on a 90-Day Clock', body: 'A lab set retirement dates for two older models and published a migration guide. Teams with pinned versions have three months to test replacements before requests start failing.', out: ['TLDR AI'] },
  { place: 'models', kind: 'story', headline: 'Image Model Learns to Follow Layout Instructions', body: 'A new image model places text and objects where a prompt asks, a long-standing weak point. Designers testing it reported fewer retries for posters and diagrams.', out: ['The Verge'] },
  { place: 'models', kind: 'update', headline: '', body: 'A speech model added six languages and lower latency for live translation.', out: ['The Rundown AI'] },
  { place: 'models', kind: 'update', headline: '', body: 'A lab doubled rate limits for its newest model on paid plans.', out: ['AI News (smol.ai)'] },

  { place: 'products', kind: 'story', kicker: 'Search', headline: 'Search Engine Puts AI Answers Above Links by Default', body: 'A search engine now shows generated answers first for more query types, with sources listed underneath. Publishers worry about lost clicks; the company says links are getting more visits per answer.', out: ['The Verge', 'Techmeme'] },
  { place: 'products', kind: 'story', headline: 'Office Suite Adds an Agent That Edits Across Files', body: 'An office suite introduced an agent that can update a spreadsheet, a deck and a document from one request. Changes appear as suggestions, so a person approves each edit.', out: ['TechCrunch'] },
  { place: 'products', kind: 'story', headline: 'Coding Assistant Can Now Run the Tests Itself', body: 'A coding assistant gained the ability to run a project\'s test suite and fix failures before proposing a change. Early users report fewer broken pull requests and longer waits.', out: ['Hacker News', 'Simon Willison'] },
  { place: 'products', kind: 'update', headline: '', body: 'A note-taking app now transcribes meetings in fourteen languages.', out: ['The Verge'] },
  { place: 'products', kind: 'update', headline: '', body: 'A browser added an assistant side panel that can read the current tab on request.', out: ['TechCrunch'] },
  { place: 'products', kind: 'update', headline: '', body: 'A design tool lets users generate icon sets from a written style guide.', out: ['The Rundown AI'] },

  { place: 'policy', kind: 'story', kicker: 'Regulation', headline: 'Regulators Publish Draft Rules for High-Risk Systems', body: 'A regulator released draft guidance on testing and documenting high-risk AI systems, with comments due in sixty days. Companies want clearer thresholds for what counts as high risk.', out: ['MIT Technology Review'] },
  { place: 'policy', kind: 'story', headline: 'Researchers Disclose a Prompt-Injection Flaw in Email Agents', body: 'Security researchers showed that hidden text in an email could make an assistant forward messages. The vendor shipped a fix and now asks before any action that sends data out.', out: ['Simon Willison', 'Hacker News'] },
  { place: 'policy', kind: 'update', headline: '', body: 'A standards body opened a consultation on labelling AI-generated images.', out: ['MIT Technology Review'] },

  { place: 'business', kind: 'story', kicker: 'Funding', headline: 'Agent Start-Up Raises $400 Million', body: 'A start-up building agents for customer support raised $400 million at a higher valuation. It says revenue tripled this year as companies moved from pilots to production.', out: ['TechCrunch', 'Techmeme'] },
  { place: 'business', kind: 'story', headline: 'Cloud Provider Signs a Multi-Year Power Deal for Data Centres', body: 'A cloud provider agreed to buy power from new plants for a decade to supply AI data centres. Power is now the slowest part of building capacity.', out: ['Techmeme'] },
  { place: 'business', kind: 'story', headline: 'Two AI Tooling Firms Agree to Merge', body: 'Two companies that sell evaluation and monitoring tools will combine. Customers had been buying both, and the merged firm promises one dashboard.', out: ['TechCrunch'] },
  { place: 'business', kind: 'update', headline: '', body: 'A chip start-up opened a design centre and plans to hire 300 engineers.', out: ['TechCrunch'] },
  { place: 'business', kind: 'update', headline: '', body: 'A data-labelling firm cut prices for medical annotation work.', out: ['Techmeme'] },

  { place: 'buzz', kind: 'story', kicker: 'Debate', headline: 'Developers Argue Over Benchmarks That Labs Grade Themselves', body: 'A long thread questioned results that labs publish without outside checks. Several maintainers proposed shared, hidden test sets; others said private evals already serve that role.', out: ['Hacker News'] },
  { place: 'buzz', kind: 'story', headline: 'A Viral Demo Turns Out to Be Sped Up', body: 'A widely shared video of an agent booking travel was edited to look faster than it ran. The company apologised and posted the full recording.', out: ['The Verge', 'Hacker News'] },
  { place: 'buzz', kind: 'update', headline: '', body: 'Writers debated whether AI-assisted novels should carry a label.', out: ['The Verge'] },

  { place: 'open', kind: 'story', kicker: 'Open source', headline: 'Open Weights Released for a Strong Multilingual Model', body: 'A research group released weights and training notes for a model that performs well across forty languages. Smaller teams can now fine-tune it for local markets.', out: ['Hugging Face'] },
  { place: 'open', kind: 'story', headline: 'Popular Agent Framework Ships a Stable 1.0', body: 'A widely used framework for building agents reached version 1.0, freezing its main interfaces. Teams that waited for stability can now upgrade without rewrites.', out: ['Simon Willison', 'Hacker News'] },
  { place: 'open', kind: 'story', headline: 'Paper Shows Small Models Match Larger Ones on Tool Use', body: 'A study found that a small model trained on tool-call examples matched models ten times its size at calling functions correctly. The result points to cheaper agents for narrow tasks.', out: ['Hugging Face', 'AI News (smol.ai)'] },
  { place: 'open', kind: 'update', headline: '', body: 'A code-search tool added semantic search across private repositories.', out: ['Simon Willison'] },
  { place: 'open', kind: 'update', headline: '', body: 'An inference library cut memory use by a third for long prompts.', out: ['Hugging Face'] },

  ...[
    ['models', 'A lab opened its fine-tuning service to more customers.', 'TLDR AI'],
    ['models', 'A video model can now extend clips to two minutes.', 'The Verge'],
    ['products', 'A translation app added an offline mode for twelve languages.', 'The Verge'],
    ['products', 'A spreadsheet tool can now explain formulas in plain language.', 'TechCrunch'],
    ['products', 'A voice assistant learned to set reminders from forwarded emails.', 'The Rundown AI'],
    ['policy', 'A city council debated rules for AI in school admissions.', 'MIT Technology Review'],
    ['policy', 'A lab published an incident report on a misrouted model update.', 'Simon Willison'],
    ['business', 'An AI hardware firm filed to go public.', 'Techmeme'],
    ['business', 'An Indian start-up raised ₹1,200 crore for AI chips; prices quoted in € and £ too.', 'TechCrunch'],
    ['buzz', 'A thread on agents that delete files drew two thousand replies.', 'Hacker News'],
    ['open', 'A dataset of permissively licensed code doubled in size.', 'Hugging Face'],
    ['open', 'A benchmark for long-document questions published its first leaderboard.', 'AI News (smol.ai)'],
    ['open', 'A tokenizer library added support for three more scripts.', 'Hugging Face'],
  ].map(([section, text, out]) => ({ place: 'quick' as Place, kind: 'update' as const, headline: '', body: text, out: [out], section: section as SectionKey })),
];

export function publishedAtFor(date: string): string {
  return new Date(`${date}T05:00:00+05:30`).toISOString();
}

/** `stress`: fill every section page to capacity (layout test for a very busy day). */
export function buildMockIssue(date: string, number: number, opts: { stress?: boolean } = {}): Issue {
  const now = publishedAtFor(date);
  let base = SPECIMEN;
  if (opts.stress) {
    // Fill every page to its limit, never past it: the layout must hold the worst valid day.
    const STORY = Number(process.env.DT_STRESS_STORY || 85);
    const UPD = Number(process.env.DT_STRESS_UPDATE || 24);
    const words = (t: string) => t.split(/\s+/).length;
    const cost = (s: Spec) => words(s.body) + (s.kind === 'story' ? STORY_EXTRA : UPDATE_EXTRA);
    const pad = (text: string, n: number) => {
      let out = text;
      while (words(out) < n) out += ' ' + text;
      return out.split(/\s+/).slice(0, n).join(' ').replace(/[,;:]?$/, '.');
    };
    const sections: SectionKey[] = ['models', 'products', 'policy', 'business', 'buzz', 'open'];
    // stories and updates as long as a real edition writes them
    const grown = SPECIMEN.map((s) => (s.place === 'lead' || s.place === 'front' || s.place === 'quick' ? s : { ...s, body: pad(s.body, s.kind === 'story' ? STORY : UPD) }));
    const extra: Spec[] = [];
    const target = Number(process.env.DT_STRESS_LOAD || CAPACITY.section);
    for (const k of sections) {
      const pool = grown.filter((s) => s.place === k);
      let load = pool.reduce((a, s) => a + cost(s), 0);
      for (let i = 0; i < 200; i++) {
        const s = pool[i % pool.length];
        if (load + cost(s) > target) {
          if (pool.every((p) => load + cost(p) > target)) break;
          continue;
        }
        extra.push({ ...s, headline: s.headline ? `${s.headline} (${i + 2})` : '' });
        load += cost(s);
      }
    }
    const quick = grown.filter((s) => s.place === 'quick');
    const room = Math.floor(CAPACITY.quick / UPDATE_LOAD) - quick.length;
    for (let i = 0; i < room; i++) extra.push({ ...quick[i % quick.length] });
    // the front at its longest: a 150-word lead, four 80-word stories with long headlines
    base = [...grown, ...extra].map((s) =>
      s.place === 'lead'
        ? { ...s, body: pad(s.body, BUDGETS.lead.max) }
        : s.place === 'front'
          ? { ...s, headline: `${s.headline} as Rivals Weigh Their Next Move`.split(' ').slice(0, BUDGETS.headline.max).join(' '), body: pad(s.body, BUDGETS.frontStory.max) }
          : s,
    );
  }
  const specs = base.map((s, i) => ({ ...s, id: `c${i + 1}` }));
  const ordered = specs.filter((s) => s.place === 'lead' || s.place === 'front');

  const clusters: MaterialCluster[] = specs.map((s) => ({
    id: s.id,
    score: 1,
    groups: ['specimen'],
    sources: s.out.map((name) => ({ name, url: OUT[name] })),
    items: s.out.map((name) => ({ source: name, title: s.headline || s.body, url: OUT[name], publishedAt: now, snippet: s.body })),
  }));
  const material: Material = {
    date,
    gatheredAt: now,
    windowHours: 36,
    note: 'specimen',
    pages: materialPages(),
    budgets: BUDGETS,
    capacity: materialCapacity(),
    sourcesUsed: Object.entries(OUT).map(([name, url]) => ({ name, url, items: 0 })),
    sourcesFailed: [],
    clusters,
  };
  const story = (s: (typeof specs)[number]) => ({ kicker: s.kicker ?? '', headline: s.headline, deck: s.deck ?? '', body: s.body, refs: [s.id] });
  const upd = (s: (typeof specs)[number]) => ({ text: s.body, refs: [s.id] });
  const sec = (k: SectionKey) => ({
    stories: specs.filter((s) => s.place === k && s.kind === 'story').map(story),
    updates: specs.filter((s) => s.place === k && s.kind === 'update').map(upd),
  });
  const leadStory = story(ordered[0]);
  const draft: Draft = {
    front: {
      lead: leadStory,
      stories: ordered.slice(1).map(story),
      sixty: [...ordered.map((s) => ({ text: s.sixty ?? s.headline, ref: s.id })), { text: 'A security flaw in email agents is fixed', ref: specs.find((s) => s.headline.startsWith('Researchers Disclose'))!.id }, { text: 'An agent start-up raises $400 million', ref: specs.find((s) => s.headline.startsWith('Agent Start-Up'))!.id }],
    },
    models: sec('models'),
    products: sec('products'),
    policy: sec('policy'),
    business: sec('business'),
    buzz: sec('buzz'),
    open: sec('open'),
    quick: {
      updates: specs.filter((s) => s.place === 'quick').map((s) => ({ ...upd(s), section: s.section! })),
      number: { figure: '$400 million', label: 'raised by an agent start-up', context: 'One of the larger rounds for a company selling agents rather than models.', refs: [specs.find((s) => s.headline.startsWith('Agent Start-Up'))!.id] },
    },
    omitted: [],
    graphics: [
      {
        page: 'business', kind: 'callout', title: 'The Day in Money', caption: 'The largest figure reported on this page.',
        refs: [specs.find((s) => s.headline.startsWith('Agent Start-Up'))!.id],
        items: [{ label: 'raised by an agent start-up', value: '$400 million', relation: '' }],
      },
      {
        page: 'models', kind: 'grid', title: 'Who Shipped What', caption: 'Releases on this page, as described by the sources.',
        refs: specs.filter((s) => s.place === 'models').map((s) => s.id),
        items: [
          { label: 'compact model', value: 'Runs on phones with no network', relation: '' },
          { label: 'reasoning model', value: 'A lower-effort mode for routine questions', relation: '' },
          { label: 'image model', value: 'Places text and objects where asked', relation: '' },
          { label: 'speech model', value: 'Six more languages for live translation', relation: '' },
        ],
      },
      {
        page: 'products', kind: 'bars', title: 'Invented Figures Are Refused', caption: 'Specimen check: these numbers are not in the sources, so this graphic must be dropped.',
        refs: [specs.find((s) => s.place === 'products')!.id],
        items: [{ label: 'a', value: '123', relation: '' }, { label: 'b', value: '456', relation: '' }],
      },
    ],
  };
  const { pages, graphics, coverage, errors, warnings } = draftToPages(draft, material);
  if (!warnings.some((w) => w.includes('Invented Figures'))) throw new Error('the graphics check failed to refuse invented figures');
  const fatal = errors.filter((e) => e.kind !== 'length' && e.kind !== 'fill');
  if (!pages || fatal.length) throw new Error(`specimen draft is invalid:\n${fatal.map((e) => `  ${e.path}: ${e.message}`).join('\n')}`);
  return {
    date,
    number,
    publishedAt: now,
    mock: true,
    pages,
    graphics,
    meta: { generatedAt: now, model: 'specimen (no model call)', sourcesUsed: material.sourcesUsed.filter((s) => s.name in OUT), sourcesFailed: [], coverage },
  };
}
