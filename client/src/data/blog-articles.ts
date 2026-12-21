export interface BlogArticle {
  slug: string;
  title: string;
  metaTitle: string;
  metaDescription: string;
  excerpt: string;
  author: string;
  date: string;
  readTime: string;
  tags: string[];
  heroImage: string;
  sections: ArticleSection[];
}

export interface ArticleSection {
  heading: string;
  content: string;
}

export const BLOG_ARTICLES: BlogArticle[] = [
  {
    slug: "what-is-bre470",
    title: "What is BR 470 (BRE 2004)? A guide for BRE470 users",
    metaTitle: "BR 470 (BRE 2004) and working platforms for tracked plant",
    metaDescription:
      "What the guidance covers, which project records you need and how to use a preliminary piling mat calculation.",
    excerpt:
      "A working platform calculation depends on the ground, the materials and the actual plant configuration. Here is how those records fit into a review.",
    author: "David Miller",
    date: "2026-04-10",
    readTime: "1 min read",
    tags: ["BRE470", "Working Platforms", "Piling", "Standards"],
    heroImage:
      "https://d2xsxph8kpxj0f.cloudfront.net/310519663349554749/hMJrHrZWZ2XC9JAvjXeKjs/hero-construction-7yCmYE7gTL3hM6e2YBcmpd.webp",
    sections: [
      {
        heading: "Working platforms for tracked plant",
        content: `BR 470 (BRE 2004) is guidance on the design, installation, maintenance and repair of ground-supported working platforms for tracked plant. It covers cohesive and granular subgrades and considers geosynthetic reinforcement.

A platform failure can lead to rig instability, overturning or ground collapse. The consequences can extend beyond the machine to people working nearby. A preliminary calculation addresses one part of that risk. Site preparation, inspection, maintenance and control of changes also need attention.`,
      },
      {
        heading: "From preliminary thickness to site records",
        content: `The BRE470 Piling Mat Designer gives a preliminary result, subject to project-specific ground investigation and verified plant loads. Keep the ground report, loading sheet and material specification with the calculation.

A submitted design requires competent review under the project temporary works procedure. Remember that a Working Platform Certificate must be signed before plant is accepted onto the platform.`,
      },
    ],
  },
  {
    slug: "how-to-design-working-platform",
    title: "How to prepare a working platform calculation",
    metaTitle: "Working platform inputs for BR 470 (BRE 2004)",
    metaDescription:
      "Prepare the ground report, platform specification and supplier loading data for an engineering review.",
    excerpt:
      "A guide to the records needed to calculate a preliminary piling mat thickness and submit it for engineering review.",
    author: "David Miller",
    date: "2026-04-09",
    readTime: "1 min read",
    tags: ["Design Guide", "BRE470", "Appendix A", "Calculation"],
    heroImage:
      "https://d2xsxph8kpxj0f.cloudfront.net/310519663349554749/hMJrHrZWZ2XC9JAvjXeKjs/platform-layers-PcjvRgwvXBiEZzaTKeBrTN.webp",
    sections: [
      {
        heading: "Ground investigation and platform specification",
        content: `Identify the relevant location and level in the project ground investigation. Record the report reference, date and revision. A descriptive soil name alone does not establish a design value. Ask the geotechnical adviser to resolve gaps or variation across the platform.

For cohesive ground the calculator requests undrained shear strength. For granular ground it requests the shearing resistance angle and unit weight. Use the proposed fill specification for platform properties. If reinforcement is proposed, obtain the product information for the particular application.`,
      },
      {
        heading: "Plant supplier information",
        content: `Obtain the loading sheet for the actual configuration, including attachments and operating cases. Match each characteristic pressure to its effective track contact length and verify the track width against the supplier drawing. Record the document reference and revision alongside the inputs.

If the supplier changes the proposed equipment or loading cases, refer the change to the project team before relying on an earlier calculation.`,
      },
      {
        heading: "Review and handover",
        content: `Read the warnings and calculation steps alongside the source documents. If an input is outside scope, arrange a bespoke assessment. Keep the calculation reference with the project brief when submitting it for review.

An issued pack identifies its reviewer, date and revision. Pass that revision and the supporting evidence to the Temporary Works Coordinator. Any additional project checks and permits still apply.`,
      },
    ],
  },
  {
    slug: "piling-mat-design-calculator",
    title: "What the £299.99 review covers",
    metaTitle: "Piling mat calculator fees and engineering review",
    metaDescription:
      "The preliminary calculation is free. Find out when to pay for review, how to respond to questions and when a pack can be issued.",
    excerpt:
      "Compare a free preliminary calculation with a submission for engineering review. Follow a review through to issue or refund.",
    author: "David Miller",
    date: "2026-04-08",
    readTime: "1 min read",
    tags: ["Calculator", "Cost Savings", "Piling Mat", "Design Tool"],
    heroImage:
      "https://d2xsxph8kpxj0f.cloudfront.net/310519663349554749/hMJrHrZWZ2XC9JAvjXeKjs/hero-construction-7yCmYE7gTL3hM6e2YBcmpd.webp",
    sections: [
      {
        heading: "Before paying",
        content: `Use the preliminary calculator to examine the proposed inputs. Compare configurations only where you have relevant supplier data. There is no charge for running a calculation.

The review fee is £299.99 per submission. Ask for a separate quote if you need assistance preparing a brief or assessing conditions beyond the calculator’s scope.`,
      },
      {
        heading: "After payment",
        content: `Payment submits your inputs for engineering review. The pack is issued only once the design has been reviewed and approved.

Keep your receipt. Use its reference and the email you entered at checkout to check progress and answer questions. A rejection results in a refund to the payment method used.

An issued PDF contains a check certificate, calculations, drawings and a risk assessment. Keep the document with its supporting project records.`,
      },
    ],
  },
  {
    slug: "temporary-works-coordinator-guide",
    title:
      "A guide to working platform records for Temporary Works Coordinators",
    metaTitle: "Working platform review records for TWCs",
    metaDescription:
      "How to identify the current revision, confirm project inputs and record questions before a working platform is used.",
    excerpt:
      "Check the issue reference against the brief and keep a record of decisions, changes and site responsibilities.",
    author: "David Miller",
    date: "2026-04-07",
    readTime: "1 min read",
    tags: ["TWC", "Temporary Works", "Approval", "BS 5975"],
    heroImage:
      "https://d2xsxph8kpxj0f.cloudfront.net/310519663349554749/hMJrHrZWZ2XC9JAvjXeKjs/platform-layers-PcjvRgwvXBiEZzaTKeBrTN.webp",
    sections: [
      {
        heading: "Match the submission to the site",
        content: `Check the project name, location, limits of the design and plant configuration against the brief. Compare ground parameters with the investigation and confirm that the supplier information covers the proposed loading cases.

Read the stated limitations and record any outstanding checks under the project procedure. Confirm who will inspect the platform and who can authorise changes.`,
      },
      {
        heading: "Follow the revision history",
        content: `An on-screen calculation is preliminary. For an issued document, match the reference and revision to the project register and check the reviewer’s name and decision date. If those details are missing, obtain clarification from the designer.

The check certificate in the issued pack records the engineering review. The site still needs a Working Platform Certificate. Confirm the required check category, any separate independent check and the permit arrangements with the project team.`,
      },
    ],
  },
  {
    slug: "piling-rig-track-pressures",
    title: "Obtaining track pressures from the rig supplier",
    metaTitle: "Piling rig track pressures and supplier loading sheets",
    metaDescription:
      "Match pressure and contact length for the actual plant configuration. See what information to request from the supplier.",
    excerpt:
      "A machine model alone cannot establish the loading case. Ask the supplier for a drawing and a current loading sheet.",
    author: "David Miller",
    date: "2026-04-06",
    readTime: "1 min read",
    tags: [
      "Piling Rigs",
      "Track Pressures",
      "EN 996",
      "Liebherr",
      "Bauer",
      "Soilmec",
    ],
    heroImage:
      "https://d2xsxph8kpxj0f.cloudfront.net/310519663349554749/hMJrHrZWZ2XC9JAvjXeKjs/hero-construction-7yCmYE7gTL3hM6e2YBcmpd.webp",
    sections: [
      {
        heading: "Check the exact plant configuration",
        content: `Confirm the rig model and configuration, the intended operations, the fitted tooling and the applicable ground pressure cases with the supplier. Keep the sheet reference, revision and date. A change of attachment can make an earlier loading sheet unsuitable for the work.

Treat any catalogue geometry as a starting point for verification. Enter the pressures from the project supplier data each time.`,
      },
      {
        heading: "Pair each pressure with its loaded length",
        content: `For each case, check the track width, effective loaded length and characteristic pressure together. Check the units before transcribing data. If the sheet uses different case names or leaves a value unclear, ask the supplier or project designer for clarification.

If a different rig is proposed, record the substitution and repeat the review with the revised loading information.`,
      },
    ],
  },
  {
    slug: "digitising-bre470-platform-design",
    title: "Keeping a digital record of working platform decisions",
    metaTitle: "Digital review records for working platform design",
    metaDescription:
      "Follow a submission from a preliminary calculation to questions, issue and revision control.",
    excerpt:
      "A clear reference connects the submitted ground investigation, supplier information, questions and issued revision.",
    author: "David Miller",
    date: "2026-04-20",
    readTime: "1 min read",
    tags: ["BRE470", "Digital Design", "Industry", "CDM 2015", "BS 5975"],
    heroImage:
      "https://d2xsxph8kpxj0f.cloudfront.net/310519663349554749/hMJrHrZWZ2XC9JAvjXeKjs/hero-construction-7yCmYE7gTL3hM6e2YBcmpd.webp",
    sections: [
      {
        heading: "Keep a record of the original inputs",
        content: `A change of plant or ground level can make an older calculation irrelevant to the planned works. Keep a dated record of the inputs used for each project, including the supplier sheet reference. Check them against the brief before submitting.

Use your payment receipt to find the submission. It records the reference you will need if the reviewer asks for clarification.`,
      },
      {
        heading: "Respond to the reviewer",
        content: `The status page shows questions from the reviewer. Use the reference and checkout email to reply. Identify the document and revision in your response. If an input needs changing, agree how to submit the corrected design before work proceeds.

A named reviewer records the decision and revision before issue. If the reviewer rejects a submission, the amount paid is refunded. Keep any reason for rejection with the project record.`,
      },
      {
        heading: "Control issued copies",
        content: `Archive the issued PDF in the project register and check the revision before circulation. The design requires competent review under the project temporary works procedure.

Confirm site inspections and responsibilities separately. Remember that a Working Platform Certificate must be signed before plant is accepted onto the platform.`,
      },
    ],
  },
];

export function getArticleBySlug(slug: string): BlogArticle | undefined {
  return BLOG_ARTICLES.find(a => a.slug === slug);
}
