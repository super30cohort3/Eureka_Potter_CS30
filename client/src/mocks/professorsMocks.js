/**
 * TEMPORARY MOCK DATA – PROFESSOR DIRECTORY
 *
 * Used strictly for local frontend testing when the backend API
 * (GET /api/professors) is unavailable or when Preview/Mock mode is selected.
 * These records are NOT live database records.
 */

export const MOCK_PROFESSORS = [
  {
    id: 'mock:dir-01',
    full_name: 'Dr. Kavitha Ramanathan',
    designation: 'Associate Professor',
    institution: 'National Institute of Technology Tiruchirappalli',
    institution_short: 'NITT',
    department_raw: 'Computer Science and Engineering',
    tracks: ['AI_ML', 'CSE'],
    research_areas: ['Computer Vision', 'Medical Imaging', 'Deep Learning', 'Explainable AI'],
    lab_name: 'Visual Intelligence & Healthcare Lab',
    email: 'kavitha.example@nitt.example.edu',
    profile_url: 'https://www.nitt.edu/',
    scholar_or_dblp_url: 'https://dblp.org/',
    accepting_students: true,
  },
  {
    id: 'mock:dir-02',
    full_name: 'Dr. Rohan Deshmukh',
    designation: 'Assistant Professor',
    institution: 'International Institute of Information Technology Hyderabad',
    institution_short: 'IIITH',
    department_raw: 'Language Technologies Research Centre',
    tracks: ['AI_ML'],
    research_areas: ['Natural Language Processing', 'Multilingual LLMs', 'Information Retrieval'],
    lab_name: 'Open Language Systems Group',
    email: 'rohan.example@iiith.example.edu',
    profile_url: 'https://www.iiit.ac.in/',
    scholar_or_dblp_url: 'https://dblp.org/',
    accepting_students: true,
  },
  {
    id: 'mock:dir-03',
    full_name: 'Prof. Ananya Subramanian',
    designation: 'Professor',
    institution: 'Indian Institute of Science',
    institution_short: 'IISc',
    department_raw: 'Computer Science and Automation',
    tracks: ['AI_ML', 'CSE'],
    research_areas: ['Edge AI', 'Model Compression', 'Distributed ML', 'Systems for AI'],
    lab_name: 'Efficient Learning Systems Lab',
    email: 'ananya.example@iisc.example.edu',
    profile_url: 'https://iisc.ac.in/',
    scholar_or_dblp_url: 'https://dblp.org/',
    accepting_students: true,
  },
  {
    id: 'mock:dir-04',
    full_name: 'Dr. Siddharth Kulkarni',
    designation: 'Associate Professor',
    institution: 'Indian Institute of Technology Madras',
    institution_short: 'IITM',
    department_raw: 'Computer Science and Engineering',
    tracks: ['CSE', 'AI_ML'],
    research_areas: ['Federated Learning', 'Privacy-Preserving ML', 'Network Security'],
    lab_name: 'Secure Distributed Computing Lab',
    email: 'siddharth.example@iitm.example.edu',
    profile_url: 'https://www.iitm.ac.in/',
    scholar_or_dblp_url: 'https://dblp.org/',
    accepting_students: true,
  },
  {
    id: 'mock:dir-05',
    full_name: 'Dr. Meera Nair',
    designation: 'Assistant Professor',
    institution: 'National Institute of Technology Tiruchirappalli',
    institution_short: 'NITT',
    department_raw: 'Computer Science and Engineering',
    tracks: ['CSE', 'AI_ML'],
    research_areas: ['Graph Neural Networks', 'Combinatorial Optimization', 'Data Mining'],
    lab_name: 'Graph & Network Analytics Group',
    email: 'meera.example@nitt.example.edu',
    profile_url: 'https://www.nitt.edu/',
    scholar_or_dblp_url: null,
    accepting_students: null,
  },
  {
    id: 'mock:dir-06',
    full_name: 'Prof. Vikramaditya Rao',
    designation: 'Professor',
    institution: 'Indian Institute of Technology Bombay',
    institution_short: 'IITB',
    department_raw: 'Electrical Engineering',
    tracks: ['ECE_EE', 'AI_ML'],
    research_areas: ['Signal Processing', 'TinyML', 'Smart Sensing', 'Embedded Systems'],
    lab_name: 'Intelligent Sensing & Signal Lab',
    email: 'vikram.example@iitb.example.edu',
    profile_url: 'https://www.iitb.ac.in/',
    scholar_or_dblp_url: 'https://dblp.org/',
    accepting_students: false,
  },
  {
    id: 'mock:dir-07',
    full_name: 'Dr. Arjun Krishnan',
    designation: 'Assistant Professor',
    institution: 'Indian Institute of Technology Madras',
    institution_short: 'IITM',
    department_raw: 'Computer Science and Engineering',
    tracks: ['CSE'],
    research_areas: ['Compilers', 'Formal Verification', 'Programming Languages'],
    lab_name: 'Program Analysis & Verification Lab',
    email: 'arjun.example@iitm.example.edu',
    profile_url: 'https://www.iitm.ac.in/',
    scholar_or_dblp_url: 'https://dblp.org/',
    accepting_students: true,
  },
  {
    id: 'mock:dir-08',
    full_name: 'Dr. Neha Chatterjee',
    designation: 'Associate Professor',
    institution: 'Indian Institute of Technology Bombay',
    institution_short: 'IITB',
    department_raw: 'Electrical Engineering',
    tracks: ['ECE_EE'],
    research_areas: ['Wireless Communications', '5G/6G Networks', 'Massive MIMO'],
    lab_name: 'Next-Generation Communications Lab',
    email: 'neha.example@iitb.example.edu',
    profile_url: 'https://www.iitb.ac.in/',
    scholar_or_dblp_url: null,
    accepting_students: null,
  },
  {
    id: 'mock:dir-09',
    full_name: 'Prof. Sanjay Menon',
    designation: 'Professor',
    institution: 'Indian Institute of Technology Kanpur',
    institution_short: 'IITK',
    department_raw: 'Computer Science and Engineering',
    tracks: ['CSE'],
    research_areas: ['Operating Systems', 'Cloud Infrastructure', 'Fault Tolerance'],
    lab_name: 'Resilient Systems Lab',
    email: 'sanjay.example@iitk.example.edu',
    profile_url: 'https://www.iitk.ac.in/',
    scholar_or_dblp_url: 'https://dblp.org/',
    accepting_students: true,
  },
  {
    id: 'mock:dir-10',
    full_name: 'Dr. Priya Venkatesh',
    designation: 'Associate Professor',
    institution: 'Indian Institute of Science',
    institution_short: 'IISc',
    department_raw: 'Electronic Systems Engineering',
    tracks: ['ECE_EE'],
    research_areas: ['VLSI Design', 'Low-Power Circuits', 'Neuromorphic Hardware'],
    lab_name: 'Low-Power Microelectronics Lab',
    email: 'priya.example@iisc.example.edu',
    profile_url: 'https://iisc.ac.in/',
    scholar_or_dblp_url: 'https://dblp.org/',
    accepting_students: true,
  },
];

export function filterMockProfessors({ track, institution, area, q, page = 1, limit = 50 } = {}) {
  const trackNorm = (track || '').trim().toUpperCase();
  const instNorm = (institution || '').trim().toLowerCase();
  const areaNorm = (area || '').trim().toLowerCase();
  const qNorm = (q || '').trim().toLowerCase();

  const filtered = MOCK_PROFESSORS.filter((prof) => {
    if (trackNorm && !(prof.tracks || []).some((t) => t.toUpperCase() === trackNorm)) {
      return false;
    }
    if (instNorm) {
      const matchCode = (prof.institution_short || '').toLowerCase().includes(instNorm);
      const matchName = (prof.institution || '').toLowerCase().includes(instNorm);
      if (!matchCode && !matchName) return false;
    }
    if (areaNorm) {
      const matchArea = (prof.research_areas || []).some((a) => a.toLowerCase().includes(areaNorm));
      if (!matchArea) return false;
    }
    if (qNorm) {
      const haystack = [
        prof.full_name,
        prof.designation,
        prof.institution,
        prof.institution_short,
        prof.department_raw,
        prof.lab_name,
        ...(prof.research_areas || []),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(qNorm)) return false;
    }
    return true;
  });

  const start = (Math.max(1, page) - 1) * limit;
  const paged = filtered.slice(start, start + limit);

  return {
    data: paged,
    page: Math.max(1, page),
    limit,
    total: filtered.length,
  };
}
