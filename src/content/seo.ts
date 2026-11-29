/**
 * Search and link-preview data derived from the content layer. scripts/prerender.mjs
 * writes the JSON-LD into dist/index.html, so the structured data cannot drift from
 * the page. Availability is deliberately absent: it is shown only in the hero and Contact.
 */
import { coreSkills } from './derive';
import { bio, education, experience, formatRange, resumeSummary } from './experience';
import { profile } from './profile';
import { STATUS_LABEL, formatPeriod, projects, workAnchorId } from './projects';
import { skillGroups, toolbox } from './skills';
import { availability } from './availability';
import { SITE_URL } from './site';

const PERSON_ID = `${SITE_URL}#person`;
const abs = (p: string) => `${SITE_URL}${p.replace(/^\//, '')}`;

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
          item: {
            '@type': p.link?.href.includes('github.com') ? 'SoftwareSourceCode' : 'CreativeWork',
            name: p.name,
            description: p.summary,
            url: `${SITE_URL}#${workAnchorId(p.id)}`,
            creator: { '@id': PERSON_ID },
            keywords: p.stack.join(', '),
            ...(p.link?.href.includes('github.com') ? { codeRepository: p.link.href } : p.link ? { sameAs: p.link.href } : {}),
          },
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
    lines.push(`- [${p.name}](${SITE_URL}#${workAnchorId(p.id)}): ${p.summary} ${p.org}, ${formatPeriod(p.period)}. ${STATUS_LABEL[p.status]}. Stack: ${p.stack.join(', ')}.${link}`);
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
