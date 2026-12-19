export interface Settings {
  siteName: string; tagline: string; logoText: string; logoImage: string | null;
  accentColor: string; accentColor2: string; darkByDefault: boolean;
  authorName: string; authorTitle: string; authorPhoto: string | null; authorShortBio: string; location: string; authorBadges: string;
  announcementEnabled: boolean; announcementText: string | null; announcementUrl: string | null;
  heroEyebrow: string; heroHeadline: string; heroHighlight: string; heroSubheadline: string;
  heroPrimaryText: string; heroPrimaryUrl: string; heroSecondaryText: string; heroSecondaryUrl: string;
  homeStats: string; showSpotlight: boolean; showTestimonials: boolean; showToolsOnHome: boolean; homePostCount: number;
  navCourses: boolean; navNewsletter: boolean; navResources: boolean; navSponsor: boolean; navAbout: boolean; navCtaText: string;
  blogIntro: string; postsPerPage: number; discussionUrl: string | null;
  coursesIntro: string;
  newsletterName: string; newsletterPitch: string; newsletterSchedule: string; newsletterTopics: string;
  subscriberOffset: number; showSubscriberCount: boolean; doubleOptIn: boolean;
  sponsorIntro: string; sponsorMetrics: string; sponsorSteps: string; sponsorLogos: string;
  aboutContent: string; aboutTopics: string;
  contactEmail: string | null; contactResponseNote: string; contactIntents: string;
  linkedInUrl: string | null; gitHubUrl: string | null; youTubeUrl: string | null; xUrl: string | null; instagramUrl: string | null; tipJarUrl: string | null;
  siteUrl: string; metaDescription: string; ogImage: string | null; footerText: string; cookieBanner: boolean; headHtml: string | null;
}

export interface NavLink { id: number; label: string; url: string; location: "Header" | "Footer"; newTab: boolean; sortOrder: number }
export interface Counts { posts: number; courses: number; lessons: number; subscribers: number }
export interface Stat { value: string; label: string }

export interface SitePayload { settings: Settings; navLinks: NavLink[]; counts: Counts; stats: Stat[] }

export interface Category { id: number; name: string; slug: string; color: string; description: string | null }

export interface PostCard {
  id: number; title: string; slug: string; excerpt: string | null; coverImage: string | null;
  publishedAt: string; isFeatured: boolean; readMinutes: number; category: Category | null;
}

export interface CourseCard {
  id: number; title: string; slug: string; summary: string | null; coverImage: string | null;
  status: "Draft" | "Active" | "ComingSoon"; level: string; isFree: boolean; price: string | null;
  techTag: string | null; hours: number; lessons: number;
}

export interface Faq { id: number; question: string; answerHtml: string }
export interface Testimonial { id: number; name: string; role: string | null; quote: string; avatar: string | null }
export interface Tool { id: number; name: string; description: string | null; url: string | null; category: string; icon: string }
export interface TocItem { level: number; id: string; text: string }
export interface SlugLink { title: string; slug: string }

export interface HomePayload { spotlight: PostCard | null; recent: PostCard[]; courses: CourseCard[]; tools: Tool[]; testimonials: Testimonial[] }

export interface PostList {
  items: PostCard[]; total: number; page: number; pages: number;
  current: Category | null; categories: Category[]; popular: PostCard[];
}

export interface PostDetail {
  id: number; title: string; slug: string; excerpt: string | null; coverImage: string | null;
  publishedAt: string; updatedAt: string | null; isPublished: boolean; seoTitle: string | null; seoDescription: string | null;
  series: string | null; tags: string[]; readMinutes: number; category: Category | null;
  html: string; toc: TocItem[]; seriesPosts: { id: number; title: string; slug: string }[];
  prev: SlugLink | null; next: SlugLink | null; related: PostCard[];
}

export interface LessonRef { id: number; title: string; slug: string; durationMinutes: number; isPublished: boolean }
export interface ModuleRef { id: number; title: string; description?: string | null; lessons: LessonRef[] }

export interface CourseDetail {
  id: number; title: string; slug: string; summary: string | null; coverImage: string | null;
  status: CourseCard["status"]; level: string; isFree: boolean; price: string | null; enrollUrl: string | null;
  hours: number; sourceCodeUrl: string | null; techTag: string | null; descriptionHtml: string | null;
  outcomes: string[]; prerequisites: string[]; modules: ModuleRef[]; faqs: Faq[]; testimonials: Testimonial[]; others: CourseCard[];
}

export interface LessonPayload {
  course: { title: string; slug: string; summary: string | null; modules: ModuleRef[] };
  lesson: { id: number; title: string; slug: string; summary: string | null; videoUrl: string | null; durationMinutes: number; html: string; embedUrl: string | null };
  index: number; total: number; publishedTotal: number; prev: SlugLink | null; next: SlugLink | null; isAdmin: boolean;
}

export interface IssueSummary { id: number; subject: string; slug: string; preview: string | null; publishedAt: string }
export interface IssueDetail extends IssueSummary { html: string }
