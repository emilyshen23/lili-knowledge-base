// Emily's starter library: her design resources list and portfolio list, with her own comments.
// Loaded once from the empty-library screen (POST /api/seed).

// Bump SEED_VERSION and tag new entries with v: <that number> to add them to existing libraries.
export const SEED_VERSION = 5;

export const folders = [
  { id: 'f-resources', name: 'Design resources', parent: '', order: 1 },
  { id: 'f-inspo', name: 'Design inspo', parent: 'f-resources', order: 1 },
  { id: 'f-design', name: 'Design', parent: 'f-resources', order: 2 },
  { id: 'f-implement', name: 'Implement', parent: 'f-resources', order: 3 },
  { id: 'f-motion', name: 'Motion', parent: 'f-resources', order: 4 },
  { id: 'f-marketing', name: 'Marketing', parent: 'f-resources', order: 5 },
  { id: 'f-skills', name: 'Skills', parent: 'f-resources', order: 6 },
  { id: 'f-other', name: 'Other', parent: 'f-resources', order: 7 },
  { id: 'f-learning', name: 'Learning', parent: 'f-resources', order: 8, v: 2 },
  { id: 'f-portfolios', name: 'Portfolios', parent: '', order: 2 },
  { id: 'f-pf-top', name: 'Top', parent: 'f-portfolios', order: 1 },
  { id: 'f-pf-good', name: 'Good', parent: 'f-portfolios', order: 2 },
  { id: 'f-pf-cases', name: 'Successful case studies', parent: 'f-portfolios', order: 3 },
  { id: 'f-pf-micro', name: 'Microinteractions', parent: 'f-portfolios', order: 4 },
  { id: 'f-pf-general', name: 'General', parent: 'f-portfolios', order: 5 },
  { id: 'f-pf-new', name: 'New', parent: 'f-portfolios', order: 6 },
];

// [title, url, folder, summary, tags, disciplines, platforms, extra]
const tool = (title, url, folder, summary, tags, disciplines = [], platforms = [], extra = {}) => ({
  type: 'resource', title, url, folder, summary, tags, disciplines, platforms, status: 'vetted', ...extra,
});
// Portfolios: her comment is the summary, kept in her words.
const folio = (title, url, folder, comment, tags = [], disciplines = [], extra = {}) => ({
  type: 'person', title, url, folder, summary: comment, body: comment, tags: ['portfolio', ...tags], disciplines, platforms: ['web'], status: 'vetted', ...extra,
});

export const items = [
  // Try soon
  tool('DialKit', 'https://github.com/joshpuckett/dialkit', 'f-implement', 'Josh Puckett’s library for dialing in interface parameters of any kind, live.', ['tuning', 'prototyping', 'react'], ['motion', 'interaction'], ['web'], { star: true, status: 'review', body: 'I fr need to try this.' }),

  // Design inspo
  tool('Cosmos', 'https://www.cosmos.so', 'f-inspo', 'Visual inspiration platform for collecting images and building moodboards.', ['inspiration', 'moodboards'], ['visual']),
  tool('Mobbin', 'https://mobbin.com', 'f-inspo', 'Library of real screens and flows from shipped apps, searchable by pattern.', ['ui-patterns', 'screens', 'flows'], ['visual', 'interaction'], ['mobile', 'web']),
  tool('Pinterest', 'https://www.pinterest.com', 'f-inspo', 'Broad visual discovery and moodboarding.', ['inspiration', 'moodboards'], ['visual']),
  tool('Spotted in Prod', 'https://spottedinprod.com', 'f-inspo', 'Curated video library of standout iOS app interactions, searchable by pattern and gesture.', ['interactions', 'ios', 'video-reference'], ['motion', 'interaction'], ['mobile']),
  tool('60fps', 'https://60fps.design', 'f-inspo', 'Curated library of UI animation and micro-interaction videos from real iOS, web and watch apps.', ['animation', 'micro-interactions', 'video-reference'], ['motion', 'interaction'], ['mobile', 'web', 'watch']),

  // Design
  tool('Paper', 'https://paper.design', 'f-design', 'Design tool with a real HTML/CSS canvas that exports code and lets AI agents edit designs over MCP.', ['design-tool', 'mcp', 'code'], ['visual'], ['web']),
  tool('Figma', 'https://www.figma.com', 'f-design', 'The main interface design and prototyping tool.', ['design-tool', 'prototyping'], ['visual', 'interaction']),

  // Implement
  tool('Claude Code', 'https://www.anthropic.com/claude-code', 'f-implement', 'Agentic coding tool for building and shipping from the terminal.', ['ai-coding', 'agents'], [], ['web']),
  tool('Cursor', 'https://cursor.com', 'f-implement', 'AI code editor.', ['ai-coding', 'editor'], [], ['web']),
  tool('Kobra systems', 'https://kobra.systems/components/input-otp', 'f-implement', 'Component library; saved for its input OTP component.', ['component-library', 'react'], ['interaction'], ['web']),

  // Motion
  tool('Jitter', 'https://jitter.video', 'f-motion', 'Browser-based motion design tool for quick UI and product animations.', ['motion-tool', 'animation'], ['motion']),
  tool('ProtoPie', 'https://www.protopie.io', 'f-motion', 'High-fidelity interactive prototyping with sensors, variables and logic.', ['prototyping', 'motion-tool'], ['motion', 'interaction'], ['mobile']),
  tool('Origami', 'https://origami.design', 'f-motion', 'Meta’s prototyping tool for detailed interactions and transitions.', ['prototyping', 'motion-tool'], ['motion', 'interaction'], ['mobile']),
  tool('Rive', 'https://rive.app', 'f-motion', 'Interactive animation tool and runtime: state machines that ship in product.', ['motion-tool', 'interactive-animation'], ['motion', 'interaction']),
  tool('Cavalry', 'https://cavalry.scenegroup.co', 'f-motion', 'Procedural 2D motion design app, an After Effects alternative.', ['motion-tool', 'procedural'], ['motion']),

  // Marketing
  tool('CleanShot X', 'https://cleanshot.com', 'f-marketing', 'Mac screenshots and screen recordings with annotation.', ['screen-recording', 'screenshots'], [], ['desktop']),
  tool('Demo Studio', '', 'f-marketing', 'Tool for making product demo videos. Add its link.', ['product-demos', 'video'], ['motion']),

  // Skills
  tool('Skills for design', 'https://x.com/kail_designs/status/2102265246325047711?s=20', 'f-skills', 'Post by @kail_designs about Claude skills for design work.', ['claude-skills', 'ai'], []),

  // Other
  tool('Cuelume', 'https://cuelume-site.pages.dev/#start', 'f-other', 'Sound effect library for UI and motion work.', ['sound', 'sfx'], ['motion']),
  tool('Sam’s big inspo folder', 'https://arc.net/folder/58B21343-467A-4691-A3A0-F7021FC4F155', 'f-other', 'Sam’s shared Arc folder of design inspiration.', ['inspiration', 'arc-folder'], ['visual']),
  tool('Sam’s texture folder', 'https://arc.net/folder/A233A9EE-27E0-4FEE-B62C-6272ACF06510', 'f-other', 'Textures, from inside Sam’s big inspo folder.', ['textures', 'arc-folder'], ['visual']),

  // Portfolios (no subfolder)
  folio('David Theophine', 'https://www.davidtheophine.com/', 'f-portfolios', 'Fun, minimal.', ['minimal', 'fun']),
  folio('Ruocan Peng', 'https://ruocanpeng.com/', 'f-portfolios', 'Minimal and beautiful visuals (prev TikTok).', ['minimal'], ['visual']),
  folio('Rose Kuan', 'https://www.rosekuan.com/', 'f-portfolios', 'VERY high visual polish, minimalistic.', ['minimal', 'polish'], ['visual']),
  folio('Natalie Almosa', 'https://nataliealmosa.ca/', 'f-portfolios', 'So PLAYFUL and BEAUTIFUL.', ['playful'], ['visual']),
  folio('Spencer Gabor', 'https://spencergabor.work', 'f-portfolios', 'Very clean & animated (natural springy).', ['clean', 'springy'], ['motion']),
  folio('Jean Chen', 'https://jeanchen.xyz/', 'f-portfolios', ''),
  folio('Perry Wang', 'https://perryw-2023.webflow.io/stadia-bluetooth', 'f-portfolios', 'Such clear & compelling narrative.', ['storytelling', 'case-study']),
  folio('Julius', 'https://julius.fm/', 'f-portfolios', 'Very clean & polished.', ['clean', 'polish'], ['visual']),

  // Successful case studies
  { type: 'reference', title: 'Queenie — Uber case study', url: 'https://queenie.works/#project/uber', folder: 'f-pf-cases', summary: 'Successful case study done under NDA.', body: 'For NDA case study.', tags: ['case-study', 'nda'], disciplines: [], platforms: ['web'], pattern: 'Case studies', status: 'vetted' },
  { type: 'reference', title: 'Airla — JP Morgan Chase case study', url: 'https://airladesigns.com/chase', folder: 'f-pf-cases', summary: 'Successful case study done under NDA.', body: 'For NDA case study.', tags: ['case-study', 'nda'], disciplines: [], platforms: ['web'], pattern: 'Case studies', status: 'vetted' },

  // Microinteractions
  folio('Jade Franson', 'https://www.jadefranson.com/', 'f-pf-micro', 'Mail letter design & motion.', ['micro-interactions'], ['motion', 'interaction']),

  // General
  folio('Bao Thiento', 'https://www.baothiento.com/', 'f-pf-general', 'Shipped so many things, beautiful.', ['shipped-work']),
  folio('Elissa Martial', 'https://elissamartial.com/', 'f-pf-general', 'So magical & beautiful — distinct style.', ['distinct-style'], ['visual']),
  folio('Pacôme Pertant', 'https://pacomepertant.com/', 'f-pf-general', 'MOTION & SOUND WTFF.', ['sound'], ['motion']),
  folio('Leah Kim', 'https://www.leahkim.design/case/table-redesign', 'f-pf-general', 'Clean.', ['clean', 'case-study']),
  folio('Queenie', 'https://queenie.works/#projects', 'f-pf-general', 'Creative.', ['creative']),
  folio('Karen Lou', 'https://karenlou.com/', 'f-pf-general', ''),
  folio('Joanna Ni', 'https://joannani.com/', 'f-pf-general', ''),
  folio('Lauryn Kinsella', 'https://www.laurynkinsella.com/', 'f-pf-general', 'Love experiments & branding.', ['experiments'], ['branding']),
  folio('Megan Yap', 'https://meganyap.me/home', 'f-pf-general', 'So whimsical.', ['whimsical', 'playful']),
  folio('Yutong Zhen', 'https://yutongzhen.design/', 'f-pf-general', ''),
  folio('Belle Duffner', 'https://belleduffner.com/', 'f-pf-general', ''),
  folio('Caleb Wu', 'https://www.calebwu.ca/RevisionDojo', 'f-pf-general', 'Tasteful interactions, polished visuals.', ['polish'], ['interaction', 'visual']),
  folio('Andrea De Silva', 'https://adasilv2.framer.website', 'f-pf-general', 'Interesting.', ['framer']),
  folio('Eric Sin', 'https://ericsin.com/', 'f-pf-general', 'Sleek, human, minimal.', ['minimal', 'sleek']),
  folio('Rachel Chen', 'https://www.rachelchen.tech/', 'f-pf-general', 'Clean, highly polished visuals.', ['clean', 'polish'], ['visual']),
  folio('Emerald Wu', 'https://emmiwu.com/', 'f-pf-general', ''),
  folio('Bruce Cao', 'https://bruce-cao.com', 'f-pf-general', 'Idk how the hell he did interactions in Framer.', ['framer'], ['interaction']),

  // Top
  folio('Haolun Yang', 'https://www.haolunyang.com/', 'f-pf-top', 'High quality craft, minimalism.', ['top', 'minimal', 'craft']),
  folio('Daniel Ogura', 'https://www.danielogura.me/', 'f-pf-top', 'Visual design, details.', ['top', 'details'], ['visual']),
  folio('Jacqueline Guo', 'https://jacquelineguo.com/', 'f-pf-top', 'Details, sleek.', ['top', 'details', 'sleek']),
  folio('Ani Nguyen Le', 'https://aninguyenle.com/', 'f-pf-top', 'Motion.', ['top'], ['motion']),
  folio('Elise Kim', 'https://elisekim.co', 'f-pf-top', 'Bright, motion.', ['top', 'bright'], ['motion']),
  folio('Kaitlin Chow', 'https://www.kaachow.xyz', 'f-pf-top', '', ['top']),
  folio('Dousan Miao', 'https://www.dousanmiao.com/', 'f-pf-top', 'Sleek, high quality.', ['top', 'sleek']),
  folio('Hongyu Wong', 'https://hongyuwong.xyz/', 'f-pf-top', 'Interaction, motion.', ['top'], ['interaction', 'motion']),

  // Good
  folio('Michelle Liu', 'https://www.liumichelle.com', 'f-pf-good', 'Feeling, cleanliness.', ['clean']),
  folio('Bradley Ziffer', 'https://bradleyziffer.com/', 'f-pf-good', 'Clean, friendly.', ['clean', 'friendly']),
  folio('Brandon Lee', 'https://brandonleedesigns.com/', 'f-pf-good', ''),

  // New — saved but not looked through yet
  folio('Jess Fong', 'https://jessfong.com', 'f-pf-new', '', [], [], { status: 'review' }),
  { type: 'reference', title: 'Microsoft AI', url: 'https://microsoft.ai/', folder: 'f-pf-new', summary: 'Microsoft AI’s site, found via SiteInspire.', body: '', tags: ['website', 'siteinspire'], disciplines: ['visual'], platforms: ['web'], status: 'review' },

  // Learning (added v2)
  // Added v3: Emil Kowalski's motion course, to try soon
  tool('Animations on the Web (Emil Kowalski)', 'https://animations.dev', 'f-learning', 'Emil Kowalski’s interactive course on crafting web animations: easing, timing, springs and taste.', ['course', 'motion', 'easing', 'springs'], ['motion', 'interaction'], ['web'], { id: 'seed-v3-animations-dev', v: 3, status: 'review', star: true, body: 'Access through Liam: he has the link and password (kept out of here since this library is public).' }),
  tool('SVSD curriculum: Naheel’s golden videos', 'https://www.figma.com/proto/RsV8jLPQXS0RzkkuulCLm5/Curriculum?page-id=1689%3A2&node-id=1811-1273&viewport=1209%2C825%2C0.13&t=q3A3ytgebYkKvIqk-1&scaling=scale-down-width&content-scaling=fixed', 'f-learning', 'Figma Slides curriculum deck with the golden videos from Naheel, a well-known designer from the SVSD cohort.', ['curriculum', 'svsd', 'video', 'learning'], ['visual', 'interaction'], [], { id: 'seed-v2-svsd-curriculum', v: 2, status: 'review', star: true }),

  // Added v5: interactions Emily saved for the Inspo demo (inspo.js places them one scroll down)
  { id: 'seed-v5-globe', v: 5, type: 'reference', title: 'Around the globe interaction (Airbnb travel map)', url: 'https://x.com/AlbiaHossain/status/2118335811850789013', folder: '', summary: 'Around the globe interaction.', tags: ['onboarding', 'map', '3d'], disciplines: ['motion', 'interaction'], platforms: ['mobile'], status: 'vetted' },
  { id: 'seed-v5-circular', v: 5, type: 'reference', title: 'Circular selection interaction (ElevenLabs)', url: 'https://www.linkedin.com/posts/lorenzo-dossi-46210b141_today-we-shipped-eleven-v4-our-most-emotive-ugcPost-7510386355705802753-a2I2/', folder: '', summary: 'Circular selection interaction.', tags: ['selection', 'voice'], disciplines: ['motion', 'interaction'], platforms: ['web'], status: 'vetted' },
  { id: 'seed-v5-streak', v: 5, type: 'reference', title: 'Success streak interaction', url: 'https://x.com/onethirdesigner/status/2103749509616648627', folder: '', summary: 'Success streak interaction.', tags: ['streak', 'celebration'], disciplines: ['motion', 'interaction'], platforms: ['mobile'], status: 'vetted' },
];

// Fixes for libraries that already have the starter items. Applied once per version, and only
// to an item that still has no link, so your own edits are never overwritten.
export const patches = [
  // v4: Emily wants to try the SVSD curriculum soon (always applied, once)
  { v: 4, title: 'SVSD curriculum: Naheel’s golden videos', always: true, set: { star: true } },
  { v: 2, title: 'Bruce Cao', set: { url: 'https://bruce-cao.com', summary: 'Idk how the hell he did interactions in Framer.', body: 'Idk how the hell he did interactions in Framer.' } },
  { v: 2, title: 'Elise Kim', set: { url: 'https://elisekim.co', summary: 'Bright, motion.', body: 'Bright, motion.' } },
  { v: 2, title: 'Kaitlin Chow', set: { url: 'https://www.kaachow.xyz', summary: '', body: '' } },
  { v: 2, title: 'Jess Fong', set: { url: 'https://jessfong.com', summary: '', body: '' } },
];
