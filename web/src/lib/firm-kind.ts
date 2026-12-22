import { labels } from '../labels';
import { useSession } from '../session/SessionProvider';

/** Lead fields a kind of organization is not asked for. One already filled in still shows. */
const hidden: Record<string, string[]> = { architecture: ['configuration', 'carpetArea'], design_build: ['carpetArea'] };
/** Ready project stages, the organization's own kind of job first. */
const jobs: Record<string, string[]> = {
  architecture: ['architecture', 'renovation', 'full_home', 'construction', 'custom'],
  design_build: ['construction', 'full_home', 'renovation', 'architecture', 'modular', 'custom'],
  modular: ['modular', 'full_home', 'renovation', 'custom'],
};
const usual = ['full_home', 'modular', 'renovation', 'architecture', 'construction', 'custom'];

/** What differs for the kind of organization chosen at sign-up (Settings > Organization details): words, fields and jobs. */
export function useFirmKind() {
  const type = useSession().workspace?.firmType ?? '';
  const words = labels.firmWords[type] ?? {};
  return {
    type,
    /** Labels for the fields of a lead. */
    lead: { ...labels.leads, ...words },
    fold: { title: words.foldProperty ?? labels.leadNew.foldProperty, inside: words.foldPropertyIn ?? labels.leadNew.foldPropertyIn },
    heading: words.heading ?? labels.quotes.headingPlaceholder,
    asks: (field: string, value?: unknown) => !hidden[type]?.includes(field) || Boolean(value),
    /** An architect does not fit out kitchens and wardrobes. */
    planners: type !== 'architecture',
    jobTypes: (jobs[type] ?? usual).map((key) => ({ key, label: (labels.projects.jobTypes as Record<string, string>)[key] ?? key })),
  };
}
