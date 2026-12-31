/**
 * TEMPORARY MOCK DATA – OPPORTUNITIES
 *
 * Includes placeholder entries for:
 *   1. Conferences
 *   2. Open Projects
 *   3. Funding Opportunities
 *
 * IMPORTANT: No backend endpoint exists for these modules yet.
 * These are clearly labelled sample entries for local UI testing only.
 * Do NOT treat sample deadlines or amounts as real live calls.
 */

export const OPPORTUNITY_CATEGORIES = [
  { key: 'conferences', label: 'Conferences', tone: 'lavender' },
  { key: 'projects', label: 'Open Projects', tone: 'aqua' },
  { key: 'funding', label: 'Funding Opportunities', tone: 'peach' },
];

export const MOCK_OPPORTUNITIES = [
  // ---------- CONFERENCES ----------
  {
    id: 'mock:conf-1',
    category: 'conferences',
    title: 'Sample Conference: Applied AI & Vision Symposium',
    organiser: 'Academic Computing Society (Sample)',
    track: 'AI_ML',
    format: 'Hybrid · Bengaluru (Sample)',
    deadline: 'TBD – Check official call',
    deadlineOrder: 30,
    eligibility: 'UG, PG, PhD students & faculty researchers',
    description:
      'Placeholder entry representing a peer-reviewed conference call covering computer vision, medical imaging, and interpretable machine learning.',
    tags: ['Paper Track', 'Poster Session', 'AI/ML'],
    highlights: [
      'Original research papers (up to 8 pages) and short workshop submissions',
      'Student poster track with mentorship feedback',
      'Mock placeholder — replace with verified venue data from backend API',
    ],
    url: null,
  },
  {
    id: 'mock:conf-2',
    category: 'conferences',
    title: 'Sample Conference: Systems & Distributed Computing Forum',
    organiser: 'Systems Research Collective (Sample)',
    track: 'CSE',
    format: 'In-person (Sample)',
    deadline: 'TBD – Check official call',
    deadlineOrder: 60,
    eligibility: 'Open to academic & independent researchers',
    description:
      'Placeholder entry for systems, security, cloud infrastructure, and operating systems venues.',
    tags: ['Systems', 'Security', 'CSE'],
    highlights: [
      'Includes reproducibility artifact evaluation track',
      'Student travel grant nominations typically announced post-acceptance',
      'Mock placeholder — replace with verified venue data from backend API',
    ],
    url: null,
  },
  {
    id: 'mock:conf-3',
    category: 'conferences',
    title: 'Sample Conference: Signal Processing & Comms Workshop',
    organiser: 'ECE Research Chapter (Sample)',
    track: 'ECE_EE',
    format: 'Virtual (Sample)',
    deadline: 'TBD – Check official call',
    deadlineOrder: 45,
    eligibility: 'Students working in signal processing, wireless, or TinyML',
    description:
      'Placeholder entry for workshops spanning wireless communications, sensor analytics, and embedded ML.',
    tags: ['Workshop', 'Signal Processing', 'ECE/EE'],
    highlights: [
      'Short 4-page work-in-progress papers welcomed',
      'Mock placeholder — replace with verified venue data from backend API',
    ],
    url: null,
  },

  // ---------- OPEN PROJECTS ----------
  {
    id: 'mock:proj-1',
    category: 'projects',
    title: 'Sample Project: Low-Resource Medical Report Summarization',
    organiser: 'Health AI Student Collective (Sample)',
    track: 'AI_ML',
    format: 'Remote · 6–8 hrs/week (Sample)',
    deadline: 'Rolling (Sample)',
    deadlineOrder: 15,
    eligibility: 'Students familiar with Python & PyTorch basics',
    description:
      'Benchmark lightweight transformer models for summarizing radiology notes in multilingual hospital settings.',
    tags: ['Python', 'PyTorch', 'NLP'],
    highlights: [
      'Assemble de-identified public benchmark subset',
      'Fine-tune and evaluate compact encoder-decoder models',
      'Mock placeholder — real project listings pending backend API',
    ],
    url: null,
  },
  {
    id: 'mock:proj-2',
    category: 'projects',
    title: 'Sample Project: Secure Federated Learning on Edge Nodes',
    organiser: 'Systems & Security Reading Group (Sample)',
    track: 'CSE',
    format: 'Hybrid · 8 hrs/week (Sample)',
    deadline: 'Rolling (Sample)',
    deadlineOrder: 20,
    eligibility: 'Interest in distributed systems, privacy, or Python',
    description:
      'Measure communication overhead and gradient-leakage mitigation strategies across simulated edge devices.',
    tags: ['Distributed Systems', 'Privacy', 'Security'],
    highlights: [
      'Build simulation testbed comparing differential privacy budgets',
      'Prepare reproducible Docker artifacts',
      'Mock placeholder — real project listings pending backend API',
    ],
    url: null,
  },
  {
    id: 'mock:proj-3',
    category: 'projects',
    title: 'Sample Project: Millimeter-Wave Beam Alignment Simulation',
    organiser: 'NextGen Comms Lab (Sample)',
    track: 'ECE_EE',
    format: 'Lab / Remote · 5–7 hrs/week (Sample)',
    deadline: 'Rolling (Sample)',
    deadlineOrder: 40,
    eligibility: 'Coursework in signals & systems, MATLAB or Python',
    description:
      'Evaluate adaptive beamforming heuristics under dynamic urban blockage models using open ray-tracing data.',
    tags: ['MATLAB', 'Signal Processing', 'Wireless'],
    highlights: [
      'Reproduce baseline codebook sweep',
      'Compare latency vs. SNR trade-offs',
      'Mock placeholder — real project listings pending backend API',
    ],
    url: null,
  },

  // ---------- FUNDING OPPORTUNITIES ----------
  {
    id: 'mock:fund-1',
    category: 'funding',
    title: 'Sample Grant: Undergraduate Research Seed Grant',
    organiser: 'Institutional Innovation Cell (Sample)',
    track: 'ALL',
    format: 'Seed Grant (Sample)',
    deadline: 'Rolling semester cycle (Sample)',
    deadlineOrder: 25,
    eligibility: 'UG / PG students paired with a faculty advisor',
    description:
      'Placeholder entry for campus-level seed grants supporting prototype hardware, compute credits, or dataset preparation.',
    tags: ['Grant', 'Prototype', 'Compute'],
    highlights: [
      'Requires a short problem statement and advisor endorsement',
      'Mock placeholder — confirm actual amount and dates with your institution',
    ],
    url: null,
  },
  {
    id: 'mock:fund-2',
    category: 'funding',
    title: 'Sample Fellowship: Summer Research Fellowship',
    organiser: 'National Science Academies (Sample)',
    track: 'ALL',
    format: 'Fellowship (Sample)',
    deadline: 'Annual cycle (Sample)',
    deadlineOrder: 50,
    eligibility: '2nd–3rd year UG & 1st year PG students',
    description:
      'Placeholder entry representing structured summer research fellowships with faculty mentorship.',
    tags: ['Fellowship', 'Summer', 'Mentorship'],
    highlights: [
      'Usually requires transcripts, statement of purpose, and referee contact',
      'Mock placeholder — confirm actual cycle and stipend on official portals',
    ],
    url: null,
  },
  {
    id: 'mock:fund-3',
    category: 'funding',
    title: 'Sample Award: Student Conference Travel Support',
    organiser: 'ACM / IEEE Student Chapter (Sample)',
    track: 'CSE',
    format: 'Travel Award (Sample)',
    deadline: 'Pre-conference window (Sample)',
    deadlineOrder: 10,
    eligibility: 'Students with an accepted peer-reviewed paper or poster',
    description:
      'Placeholder entry for partial registration and travel reimbursement grants for student authors.',
    tags: ['Travel Award', 'Publishing', 'Students'],
    highlights: [
      'Submit paper acceptance notification and estimated budget',
      'Mock placeholder — confirm actual eligibility with sponsoring chapter',
    ],
    url: null,
  },
];
