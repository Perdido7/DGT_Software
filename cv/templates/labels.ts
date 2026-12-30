import type { Locale } from '../../content/schema/index.ts';

interface Labels {
  documentTitle: string;
  subject: string;
  months: string[] | null;
  present: string;
  contract: string;
  client: string;
  domain: string;
  project: string;
  technologies: string;
  earlier: string;
  email: string;
  phone: string;
  linkedin: string;
  github: string;
  website: string;
  repository: string;
  photo: string;
  premium: Record<
    'profile' | 'achievements' | 'competencies' | 'experience' | 'education' | 'courses' | 'languages' | 'cooperation' | 'direction',
    string
  >;
  ats: Record<'summary' | 'skills' | 'experience' | 'education' | 'courses' | 'languages' | 'additional', string>;
}

export const labels: Record<Locale, Labels> = {
  en: {
    documentTitle: 'CV',
    subject: 'Curriculum vitae',
    months: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
    present: 'Present',
    contract: 'Contract',
    client: 'Client',
    domain: 'Domain',
    project: 'Project',
    technologies: 'Technologies',
    earlier: 'earlier',
    email: 'Email',
    phone: 'Phone',
    linkedin: 'LinkedIn',
    github: 'GitHub',
    website: 'Website',
    repository: 'Repository',
    photo: 'portrait photo',
    premium: {
      profile: 'Profile',
      achievements: 'Selected achievements',
      competencies: 'Competencies',
      experience: 'Experience',
      education: 'Education',
      courses: 'Course',
      languages: 'Languages',
      cooperation: 'Cooperation',
      direction: 'Direction',
    },
    ats: {
      summary: 'Professional Summary',
      skills: 'Core Skills',
      experience: 'Work Experience',
      education: 'Education',
      courses: 'Certifications and Courses',
      languages: 'Languages',
      additional: 'Additional Information',
    },
  },
  pl: {
    documentTitle: 'CV',
    subject: 'Curriculum vitae',
    months: null,
    present: 'obecnie',
    contract: 'Kontrakt',
    client: 'Klient',
    domain: 'Obszar',
    project: 'Projekt',
    technologies: 'Technologie',
    earlier: 'wcześniej',
    email: 'E-mail',
    phone: 'Telefon',
    linkedin: 'LinkedIn',
    github: 'GitHub',
    website: 'Strona',
    repository: 'Repozytorium',
    photo: 'zdjęcie portretowe',
    premium: {
      profile: 'Profil',
      achievements: 'Wybrane osiągnięcia',
      competencies: 'Kompetencje',
      experience: 'Doświadczenie',
      education: 'Wykształcenie',
      courses: 'Kurs',
      languages: 'Języki',
      cooperation: 'Współpraca',
      direction: 'Kierunek rozwoju',
    },
    ats: {
      summary: 'Podsumowanie zawodowe',
      skills: 'Kluczowe umiejętności',
      experience: 'Doświadczenie zawodowe',
      education: 'Wykształcenie',
      courses: 'Certyfikaty i kursy',
      languages: 'Języki',
      additional: 'Informacje dodatkowe',
    },
  },
};
