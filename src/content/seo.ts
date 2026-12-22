/**
 * Search and link-preview data derived from the content layer. scripts/prerender.mjs
 * writes the JSON-LD into dist/index.html, so the structured data cannot drift from
 * the page. Availability is deliberately absent: it is shown only in the hero and Contact.
 */
import { coreSkills } from './derive';
import { bio, education, experience, formatRange, resumeSummary } from './experience';
import { profile } from './profile';
import { STATUS_LABEL, featuredProjects, formatPeriod, projectPagePath, projects, workAnchorId, type Project, type ProjectId } from './projects';
import { skillGroups, toolbox } from './skills';
import { availability } from './availability';
import { SITE_URL } from './site';

const PERSON_ID = `${SITE_URL}#person`;
const abs = (p: string) => `${SITE_URL}${p.replace(/^\//, '')}`;

/** Where a project is best read: its own page if it has one, its row on the home page if not. */
const projectUrl = (p: Project) => (p.featured ? abs(projectPagePath(p.id)) : `${SITE_URL}#${workAnchorId(p.id)}`);

/** A project as a schema.org work, for the home page's list and its own page. */
function projectWork(p: Project): Record<string, unknown> {
  const code = p.link?.href.includes('github.com');
  return {
    '@type': code ? 'SoftwareSourceCode' : 'CreativeWork',
    name: p.name,
    description: p.summary,
    url: projectUrl(p),
    creator: { '@id': PERSON_ID },
    keywords: p.stack.join(', '),
    ...(code ? { codeRepository: p.link?.href } : p.link ? { sameAs: p.link.href } : {}),
  };
}

export interface PageMeta {
  id: ProjectId;
  /** Relative to the site root: 'work/helpdesk/'. */
  path: string;
  url: string;
  title: string;
  description: string;
  image: string;
  jsonLd: Record<string, unknown>;
}

/** The head of every project page (scripts/prerender.mjs writes it), its card (scripts/build-og.mjs) and the sitemap. */
export const projectPages: PageMeta[] = featuredProjects.map((p) => ({
  id: p.id,
  path: projectPagePath(p.id),
  url: projectUrl(p),
  title: `${p.name} — ${profile.name}`,
  description: `${p.summary} ${p.org}, ${formatPeriod(p.period)}.`,
  image: abs(`og/${p.id}.png`),
  jsonLd: {
    '@context': 'https://schema.org',
    '@graph': [
      { ...projectWork(p), creator: { '@type': 'Person', '@id': PERSON_ID, name: profile.name, url: SITE_URL } },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: profile.name, item: SITE_URL },
          { '@type': 'ListItem', position: 2, name: p.name, item: projectUrl(p) },
        ],
      },
    ],
  },
}));

/** Schema.org Person for the home page. */
export function personJsonLd(): Record<string, unknown> {
  const current = experience[0];
  return {
    '@context': 'https://schema.org',
    '@type': 'Person',
    '@id': PERSON_ID,
    name: profile.name,
    description: resumeSummary,
    givenName: profile.givenName,
    familyName: profile.familyName,
    jobTitle: profile.title,
    url: SITE_URL,
    email: profile.email,
    telephone: profile.phone.tel,
    address: {
      '@type': 'PostalAddress',
      addressLocality: profile.location.city,
      addressCountry: 'AE',
    },
    sameAs: [profile.linkedin.url],
    knowsAbout: coreSkills.map((s) => s.name),
    knowsLanguage: [...profile.languages],
    worksFor: { '@type': 'Organization', name: current.company },
    hasOccupation: {
      '@type': 'Occupation',
      name: 'Software Engineer',
      occupationLocation: { '@type': 'City', name: profile.location.city },
      skills: skillGroups.flatMap((g) => g.skills).join(', '),
    },
    alumniOf: education.map((e) => ({ '@type': 'CollegeOrUniversity', name: e.school })),
  };
}

/**
 * The home page's structured data as one graph: the site, the profile page about the
 * person, the person, and the projects on the page (one CreativeWork each, with the
 * public ones linked). Everything comes from src/content, like the page itself.
 */
export function siteJsonLd(): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'WebSite', '@id': `${SITE_URL}#website`, url: SITE_URL, name: profile.name, inLanguage: 'en' },
      {
        '@type': 'ProfilePage',
        '@id': `${SITE_URL}#profile`,
        url: SITE_URL,
        name: `${profile.name} — ${profile.title}`,
        isPartOf: { '@id': `${SITE_URL}#website` },
        mainEntity: { '@id': PERSON_ID },
        hasPart: { '@id': `${SITE_URL}#work` },
      },
      Object.fromEntries(Object.entries(personJsonLd()).filter(([key]) => key !== '@context')),
      {
        '@type': 'ItemList',
        '@id': `${SITE_URL}#work`,
        name: 'Selected work',
        itemListElement: projects.map((p, i) => ({
          '@type': 'ListItem',
          position: i + 1,
          item: projectWork(p),
        })),
      },
    ],
  };
}

/**
 * /llms.txt: a plain Markdown summary of the page for AI assistants (llmstxt.org),
 * generated from the same content as the page, the résumé and the JSON-LD. Like the
 * page, it keeps the availability line away from the "only developer" wording.
 */
export function llmsTxt(): string {
  const lines: string[] = [];
  lines.push(`# ${profile.name}`, '', `> ${profile.title}, based in ${profile.location.short}. ${bio}`, '');
  lines.push('## Experience', '');
  for (const job of experience) {
    for (const role of job.roles) {
      lines.push(`- ${role.title}, ${job.company} (${job.location}), ${formatRange(role.start, role.end)}: ${role.line}`);
    }
  }
  lines.push('', '## Projects', '');
  for (const p of projects) {
    const link = p.link ? ` Link: ${p.link.href}` : '';
    lines.push(`- [${p.name}](${projectUrl(p)}): ${p.summary} ${p.org}, ${formatPeriod(p.period)}. ${STATUS_LABEL[p.status]}. Stack: ${p.stack.join(', ')}.${link}`);
  }
  lines.push('', '## Skills', '');
  for (const g of skillGroups) lines.push(`- ${g.title}: ${g.skills.join(', ')}`);
  lines.push(`- Also used: ${toolbox.join(', ')}`);
  lines.push('', '## Education', '');
  for (const e of education) lines.push(`- ${e.degree}, ${e.school}, ${e.start} – ${e.end}`);
  lines.push('', '## Contact', '');
  lines.push(`- ${availability.sentence}`);
  lines.push(`- Email: ${profile.email}`, `- Phone: ${profile.phone.display}`, `- LinkedIn: ${profile.linkedin.url}`);
  lines.push('', '## Optional', '');
  lines.push(`- [Résumé (PDF)](${abs(profile.resume.path)}): the same experience, projects and skills on two A4 pages`);
  lines.push(`- [Contact card (vCard)](${abs(profile.vcard.path)})`);
  return `${lines.join('\n')}\n`;
}
