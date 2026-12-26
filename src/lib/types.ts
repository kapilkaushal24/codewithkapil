export interface Settings {
  siteName: string; tagline: string; logoText: string; logoImage: string | null;
  accentColor: string; accentColor2: string; darkByDefault: boolean;
  authorName: string; authorTitle: string; authorPhoto: string | null; authorShortBio: string; location: string; authorBadges: string;
  announcementEnabled: boolean; announcementText: string | null; announcementUrl: string | null;
  heroEyebrow: string; heroHeadline: string; heroHighlight: string; heroSubheadline: string;
  heroPrimaryText: string; heroPrimaryUrl: string; heroSecondaryText: string; heroSecondaryUrl: string;
  homeStats: string; showSpotlight: boolean; showTestimonials: boolean; showToolsOnHome: boolean; homePostCount: number;
  showProjectsOnHome: boolean; showInterviewOnHome: boolean; showWhyFree: boolean; whyFreeTitle: string; whyFreeText: string;
  navCourses: boolean; navNewsletter: boolean; navResources: boolean; navSponsor: boolean; navAbout: boolean; navProjects: boolean; navInterview: boolean; navGuides: boolean; navCtaText: string;
  blogIntro: string; postsPerPage: number; discussionUrl: string | null;
  articleSponsorOn: boolean; articleSponsorName: string; articleSponsorLogo: string | null; articleSponsorText: string; articleSponsorUrl: string | null;
  coursesIntro: string; startHere: string; interviewIntro: string; projectsIntro: string;
  newsletterName: string; newsletterPitch: string; newsletterSchedule: string; newsletterTopics: string;
  subscriberOffset: number; showSubscriberCount: boolean; doubleOptIn: boolean; newsletterFormat: string;
  sponsorIntro: string; sponsorMetrics: string; sponsorSteps: string; sponsorLogos: string;
  aboutContent: string; aboutTopics: string; aboutTimeline: string; showToolkitOnAbout: boolean;
  contactEmail: string | null; contactResponseNote: string; contactIntents: string;
  linkedInUrl: string | null; gitHubUrl: string | null; youTubeUrl: string | null; xUrl: string | null; instagramUrl: string | null; topmateUrl: string | null; tipJarUrl: string | null;
  siteUrl: string; metaDescription: string; ogImage: string | null; footerText: string; cookieBanner: boolean; headHtml: string | null;
  googleVerification: string | null; bingVerification: string | null; gaId: string | null;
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
  techTag: string | null; hours: number; lessons: number; plannedLessons: number;
}

export interface Faq { id: number; question: string; answerHtml: string }
export interface Testimonial { id: number; name: string; role: string | null; quote: string; avatar: string | null }
export interface Tool { id: number; name: string; description: string | null; url: string | null; category: string; icon: string }
export interface TocItem { level: number; id: string; text: string }
export interface SlugLink { title: string; slug: string }

export interface Project { id: number; name: string; summary: string; tags: string[]; repoUrl: string | null; demoUrl: string | null; icon: string }
export interface ToolGroup { name: string; items: Tool[] }
export interface HomePayload {
  spotlight: PostCard | null; recent: PostCard[]; courses: CourseCard[]; tools: Tool[]; testimonials: Testimonial[];
  projects: Project[]; interview: { questions: number; topics: number }; toolCount: number; freebie: Freebie | null;
}
export interface InterviewQuestion { id: number; topic: string; difficulty: string; question: string; options: string[]; correct: number; explanationHtml: string; learnUrl: string | null }
export interface GuideCard {
  coverImage: string | null;
  id: number; title: string; slug: string; summary: string; useCases: string[]; tags: string[];
  readMinutes: number; sizeKb: number; updatedAt: string | null; downloads: number;
}
export interface GuideDetail extends GuideCard { content: string; html: string; toc: TocItem[]; isPublished: boolean; others: GuideCard[] }

export interface Freebie { id: number; featured: boolean; title: string; slug: string; summary: string; includes: string[]; coverImage: string | null; buttonText: string }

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

export interface LessonRef { id: number; title: string; slug: string; durationMinutes: number; isPublished: boolean; summary?: string | null }
export interface ModuleRef { id: number; title: string; description?: string | null; lessons: LessonRef[] }

export interface CourseDetail {
  id: number; title: string; slug: string; summary: string | null; coverImage: string | null;
  status: CourseCard["status"]; level: string; isFree: boolean; price: string | null; enrollUrl: string | null;
  hours: number; sourceCodeUrl: string | null; techTag: string | null; descriptionHtml: string | null;
  outcomes: string[]; prerequisites: string[]; moreComing: boolean; modules: ModuleRef[]; faqs: Faq[]; testimonials: Testimonial[]; others: CourseCard[];
}

export interface QuickCheckItem { question: string; options: string[]; correct: number; explain: string }

export interface LessonPayload {
  course: { title: string; slug: string; summary: string | null; coverImage: string | null; modules: ModuleRef[] };
  lesson: { id: number; title: string; slug: string; summary: string | null; videoUrl: string | null; durationMinutes: number; html: string; toc: TocItem[]; quiz: QuickCheckItem[]; embedUrl: string | null };
  index: number; total: number; publishedTotal: number; prev: SlugLink | null; next: SlugLink | null; upcoming: string | null; isAdmin: boolean;
}

export interface IssueSummary { id: number; subject: string; slug: string; preview: string | null; publishedAt: string }
export interface IssueDetail extends IssueSummary { html: string }
