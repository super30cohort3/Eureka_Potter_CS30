/**
 * TEMPORARY MOCK DATA – INSTITUTIONS
 *
 * Used strictly for local frontend testing when no dedicated /api/institutions
 * endpoint exists and GET /api/professors is not reachable locally.
 * NOT live backend data.
 */

export const MOCK_INSTITUTIONS = [
  {
    code: 'NITT',
    name: 'National Institute of Technology Tiruchirappalli',
    type: 'NIT',
    location: 'Tiruchirappalli, Tamil Nadu, India',
    website: 'https://www.nitt.edu/',
    facultyCount: 2,
    tracks: ['AI_ML', 'CSE'],
    researchAreas: ['Computer Vision', 'Medical Imaging', 'Graph Neural Networks', 'Explainable AI', 'Data Mining'],
    overview: 'Strong undergraduate and graduate research programs in computer vision, graph analytics, and applied AI.',
  },
  {
    code: 'IISc',
    name: 'Indian Institute of Science',
    type: 'Premier Research Institute',
    location: 'Bengaluru, Karnataka, India',
    website: 'https://iisc.ac.in/',
    facultyCount: 2,
    tracks: ['AI_ML', 'CSE', 'ECE_EE'],
    researchAreas: ['Edge AI', 'Model Compression', 'Distributed ML', 'VLSI Design', 'Neuromorphic Hardware'],
    overview: 'Interdisciplinary research hub covering systems for AI, microelectronics, and foundational computing.',
  },
  {
    code: 'IITM',
    name: 'Indian Institute of Technology Madras',
    type: 'IIT',
    location: 'Chennai, Tamil Nadu, India',
    website: 'https://www.iitm.ac.in/',
    facultyCount: 2,
    tracks: ['CSE', 'AI_ML'],
    researchAreas: ['Federated Learning', 'Privacy-Preserving ML', 'Compilers', 'Formal Verification', 'Network Security'],
    overview: 'Known for security, privacy-preserving machine learning, compilers, and systems verification groups.',
  },
  {
    code: 'IITB',
    name: 'Indian Institute of Technology Bombay',
    type: 'IIT',
    location: 'Mumbai, Maharashtra, India',
    website: 'https://www.iitb.ac.in/',
    facultyCount: 2,
    tracks: ['ECE_EE', 'AI_ML'],
    researchAreas: ['Signal Processing', 'TinyML', 'Wireless Communications', '5G/6G Networks', 'Embedded Systems'],
    overview: 'Leading labs spanning intelligent sensing, wireless communications, and embedded machine learning.',
  },
  {
    code: 'IIITH',
    name: 'International Institute of Information Technology Hyderabad',
    type: 'IIIT',
    location: 'Hyderabad, Telangana, India',
    website: 'https://www.iiit.ac.in/',
    facultyCount: 1,
    tracks: ['AI_ML'],
    researchAreas: ['Natural Language Processing', 'Multilingual LLMs', 'Information Retrieval'],
    overview: 'Dedicated research centers in language technologies, vision, and open-source AI benchmarks.',
  },
  {
    code: 'IITK',
    name: 'Indian Institute of Technology Kanpur',
    type: 'IIT',
    location: 'Kanpur, Uttar Pradesh, India',
    website: 'https://www.iitk.ac.in/',
    facultyCount: 1,
    tracks: ['CSE'],
    researchAreas: ['Operating Systems', 'Cloud Infrastructure', 'Fault Tolerance'],
    overview: 'Active research culture in distributed systems, operating systems, and theoretical computer science.',
  },
];
