/**
 * TEMPORARY MOCK DATA FOR SMART MATCHING (Approved by backend team)
 *
 * These entries are ONLY for local frontend development & visual testing while
 * the Express backend / AI matching service is not connected locally.
 * They are NOT real AI-generated recommendations.
 *
 * Shape mirrors POST /api/ai/match exactly:
 *   Array<{
 *     professor_id: string,
 *     score: number,        // 0–100 overall match percentage (single score only)
 *     reason: string,       // single textual explanation
 *     professor: Professor  // full professor object
 *   }>
 */

export const MOCK_MATCH_RECOMMENDATIONS = [
  {
    professor_id: 'mock:prof-01',
    score: 92,
    reason:
      'Strong overlap with your background in Python, PyTorch, and computer vision. Their recent lab focus on efficient medical image segmentation directly aligns with your stated goal of publishing an applied deep learning paper.',
    professor: {
      id: 'mock:prof-01',
      full_name: 'Dr. Kavitha Ramanathan',
      designation: 'Associate Professor',
      institution: 'National Institute of Technology Tiruchirappalli',
      institution_short: 'NITT',
      department_raw: 'Computer Science and Engineering',
      tracks: ['AI_ML', 'CSE'],
      research_areas: ['Computer Vision', 'Medical Imaging', 'Deep Learning', 'Explainable AI'],
      lab_name: 'Visual Intelligence & Healthcare Lab',
      email: 'kavitha.example@nitt.example.edu',
      profile_url: 'https://example.edu/faculty/kavitha-ramanathan',
      scholar_or_dblp_url: 'https://dblp.org/',
      accepting_students: true,
    },
  },
  {
    professor_id: 'mock:prof-02',
    score: 86,
    reason:
      'Your interest in natural language processing and hands-on ML project experience align well with their work on multilingual language models and low-resource evaluation benchmarks for Indian languages.',
    professor: {
      id: 'mock:prof-02',
      full_name: 'Dr. Rohan Deshmukh',
      designation: 'Assistant Professor',
      institution: 'International Institute of Information Technology Hyderabad',
      institution_short: 'IIITH',
      department_raw: 'Language Technologies Research Centre',
      tracks: ['AI_ML'],
      research_areas: ['Natural Language Processing', 'Multilingual LLMs', 'Information Retrieval'],
      lab_name: 'Open Language Systems Group',
      email: 'rohan.example@iiith.example.edu',
      profile_url: 'https://example.edu/faculty/rohan-deshmukh',
      scholar_or_dblp_url: 'https://dblp.org/',
      accepting_students: true,
    },
  },
  {
    professor_id: 'mock:prof-03',
    score: 81,
    reason:
      'Matches your combined software engineering skills and curiosity in scalable AI deployment. Their group explores model compression, edge inference, and trustworthy deployment in real-world systems.',
    professor: {
      id: 'mock:prof-03',
      full_name: 'Prof. Ananya Subramanian',
      designation: 'Professor',
      institution: 'Indian Institute of Science',
      institution_short: 'IISc',
      department_raw: 'Computer Science and Automation',
      tracks: ['AI_ML', 'CSE'],
      research_areas: ['Edge AI', 'Model Compression', 'Distributed ML', 'Systems for AI'],
      lab_name: 'Efficient Learning Systems Lab',
      email: 'ananya.example@iisc.example.edu',
      profile_url: 'https://example.edu/faculty/ananya-subramanian',
      scholar_or_dblp_url: 'https://dblp.org/',
      accepting_students: true,
    },
  },
  {
    professor_id: 'mock:prof-04',
    score: 74,
    reason:
      'Good fit on the systems side of your profile. While their primary emphasis is on privacy-preserving computation rather than pure vision, your Python and C++ foundations transfer cleanly to federated learning experiments.',
    professor: {
      id: 'mock:prof-04',
      full_name: 'Dr. Siddharth Kulkarni',
      designation: 'Associate Professor',
      institution: 'Indian Institute of Technology Madras',
      institution_short: 'IITM',
      department_raw: 'Computer Science and Engineering',
      tracks: ['CSE', 'AI_ML'],
      research_areas: ['Federated Learning', 'Privacy-Preserving ML', 'Network Security'],
      lab_name: 'Secure Distributed Computing Lab',
      email: 'siddharth.example@iitm.example.edu',
      profile_url: 'https://example.edu/faculty/siddharth-kulkarni',
      scholar_or_dblp_url: 'https://dblp.org/',
      accepting_students: true,
    },
  },
  {
    professor_id: 'mock:prof-05',
    score: 68,
    reason:
      'Relevant if you want to strengthen your theoretical foundation in optimization and graph learning. Their projects offer strong mentorship for students transitioning from coursework into formal research.',
    professor: {
      id: 'mock:prof-05',
      full_name: 'Dr. Meera Nair',
      designation: 'Assistant Professor',
      institution: 'National Institute of Technology Tiruchirappalli',
      institution_short: 'NITT',
      department_raw: 'Computer Science and Engineering',
      tracks: ['CSE', 'AI_ML'],
      research_areas: ['Graph Neural Networks', 'Combinatorial Optimization', 'Data Mining'],
      lab_name: 'Graph & Network Analytics Group',
      email: 'meera.example@nitt.example.edu',
      profile_url: 'https://example.edu/faculty/meera-nair',
      scholar_or_dblp_url: null,
      accepting_students: null,
    },
  },
  {
    professor_id: 'mock:prof-06',
    score: 62,
    reason:
      'Solid interdisciplinary overlap around sensor data processing and embedded machine learning. Consider reaching out if you enjoy bridging hardware constraints with applied ML modeling.',
    professor: {
      id: 'mock:prof-06',
      full_name: 'Prof. Vikramaditya Rao',
      designation: 'Professor',
      institution: 'Indian Institute of Technology Bombay',
      institution_short: 'IITB',
      department_raw: 'Electrical Engineering',
      tracks: ['ECE_EE', 'AI_ML'],
      research_areas: ['Signal Processing', 'TinyML', 'Smart Sensing', 'Embedded Systems'],
      lab_name: 'Intelligent Sensing & Signal Lab',
      email: 'vikram.example@iitb.example.edu',
      profile_url: 'https://example.edu/faculty/vikramaditya-rao',
      scholar_or_dblp_url: 'https://dblp.org/',
      accepting_students: false,
    },
  },
  {
    professor_id: 'mock:prof-07',
    score: 54,
    reason:
      'Partial overlap through shared C++ and systems coursework, though their main research investigates compiler optimizations and formal verification rather than machine learning applications.',
    professor: {
      id: 'mock:prof-07',
      full_name: 'Dr. Arjun Krishnan',
      designation: 'Assistant Professor',
      institution: 'Indian Institute of Technology Madras',
      institution_short: 'IITM',
      department_raw: 'Computer Science and Engineering',
      tracks: ['CSE'],
      research_areas: ['Compilers', 'Formal Verification', 'Programming Languages'],
      lab_name: 'Program Analysis & Verification Lab',
      email: 'arjun.example@iitm.example.edu',
      profile_url: 'https://example.edu/faculty/arjun-krishnan',
      scholar_or_dblp_url: 'https://dblp.org/',
      accepting_students: true,
    },
  },
  {
    professor_id: 'mock:prof-08',
    score: 46,
    reason:
      'Partial match focused on physical-layer wireless communications and MIMO hardware prototyping. Useful mainly if you are interested in pivoting toward ECE communications research.',
    professor: {
      id: 'mock:prof-08',
      full_name: 'Dr. Neha Chatterjee',
      designation: 'Associate Professor',
      institution: 'Indian Institute of Technology Bombay',
      institution_short: 'IITB',
      department_raw: 'Electrical Engineering',
      tracks: ['ECE_EE'],
      research_areas: ['Wireless Communications', '5G/6G Networks', 'Massive MIMO'],
      lab_name: 'Next-Generation Communications Lab',
      email: 'neha.example@iitb.example.edu',
      profile_url: 'https://example.edu/faculty/neha-chatterjee',
      scholar_or_dblp_url: null,
      accepting_students: null,
    },
  },
];

/**
 * Filters and ranks the temporary mock recommendations using the same
 * query parameters as POST /api/ai/match.
 */
export async function fetchMockProfessorMatches(
  { track, institution, q, limit = 30 } = {},
  signal,
  delayMs = 450
) {
  await new Promise((resolve, reject) => {
    const timer = window.setTimeout(resolve, delayMs);
    if (signal) {
      signal.addEventListener(
        'abort',
        () => {
          window.clearTimeout(timer);
          reject(new DOMException('Aborted', 'AbortError'));
        },
        { once: true }
      );
    }
  });

  const trackNorm = (track || '').trim().toUpperCase();
  const instNorm = (institution || '').trim().toLowerCase();
  const queryNorm = (q || '').trim().toLowerCase();

  const filtered = MOCK_MATCH_RECOMMENDATIONS.filter((entry) => {
    const prof = entry.professor;

    if (trackNorm && !(prof.tracks || []).some((t) => t.toUpperCase() === trackNorm)) {
      return false;
    }

    if (instNorm) {
      const shortMatch = (prof.institution_short || '').toLowerCase().includes(instNorm);
      const nameMatch = (prof.institution || '').toLowerCase().includes(instNorm);
      if (!shortMatch && !nameMatch) return false;
    }

    if (queryNorm) {
      const haystack = [
        prof.full_name,
        prof.designation,
        prof.institution,
        prof.institution_short,
        prof.lab_name,
        ...(prof.research_areas || []),
        entry.reason,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(queryNorm)) return false;
    }

    return true;
  });

  return filtered
    .slice()
    .sort((a, b) => (b.score ?? 0) - (a.score ?? 0))
    .slice(0, Math.max(1, Math.min(50, Number(limit) || 30)));
}
