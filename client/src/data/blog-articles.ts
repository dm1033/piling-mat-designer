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
    title: "What Is BRE470 and Why It Matters for Piling Operations",
    metaTitle: "What Is BRE470? Guide to Working Platform Design for Piling | BRE470 Piling Mat Designer",
    metaDescription: "Learn what BRE470 (BR 470) is, why it matters for piling operations, and how it sets the standard for working platform design in the UK construction industry.",
    excerpt: "BRE470 is the UK industry standard for designing working platforms for tracked plant. Understanding this guidance is essential for every piling contractor, temporary works coordinator, and site engineer.",
    author: "David Miller",
    date: "2026-04-10",
    readTime: "8 min read",
    tags: ["BRE470", "Working Platforms", "Piling", "Standards"],
    heroImage: "https://d2xsxph8kpxj0f.cloudfront.net/310519663349554749/hMJrHrZWZ2XC9JAvjXeKjs/hero-construction-7yCmYE7gTL3hM6e2YBcmpd.webp",
    sections: [
      {
        heading: "Introduction to BRE470",
        content: `BRE470, formally titled "Working Platforms for Tracked Plant: Good Practice Guide to the Design, Installation, Maintenance and Repair of Ground-supported Working Platforms" and published by the Building Research Establishment (BRE) in 2004, is the definitive UK guidance document for the design of working platforms for tracked plant such as piling rigs, cranes, and drilling equipment.

The document, commonly referred to as BR 470, provides a systematic calculation methodology for determining the required thickness of granular working platforms placed on natural ground to safely support heavy tracked plant. It addresses both cohesive (clay/silt) and granular (sand/gravel) subgrade conditions and includes provisions for geosynthetic reinforcement.

Before BRE470, there was no standardised approach to working platform design in the UK. Contractors and designers relied on experience, rules of thumb, and ad hoc calculations that varied widely in quality and reliability. The publication of BR 470 brought consistency, safety, and professional rigour to an area of temporary works that had historically been under-engineered.`
      },
      {
        heading: "Why BRE470 Matters for Piling Contractors",
        content: `For piling contractors, BRE470 is not optional guidance — it is the expected standard of care. The Health and Safety Executive (HSE) and the Temporary Works Forum both reference BR 470 as the benchmark for working platform design. Failure to design platforms in accordance with this guidance exposes contractors to significant risks:

**Safety risks:** An inadequately designed working platform can fail under the weight of a piling rig, leading to rig instability, toppling, or ground collapse. These incidents can cause serious injury or death to operatives and bystanders. The Federation of Piling Specialists (FPS) has documented numerous incidents where platform failure led to rig overturning.

**Legal and regulatory risks:** Under the Construction (Design and Management) Regulations 2015 (CDM 2015), the principal contractor has a duty to ensure that working platforms are designed and maintained to be safe. A platform that fails because it was not designed to BRE470 would be difficult to defend in any HSE investigation or civil claim.

**Commercial risks:** Platform failure causes project delays, equipment damage, and potential claims from third parties. The cost of a properly designed platform is negligible compared to the cost of a rig recovery, project delay, or personal injury claim.

**Professional reputation:** Clients, principal contractors, and temporary works coordinators increasingly require BRE470 compliance as a contractual condition. Contractors who cannot demonstrate compliance risk losing work to competitors who can.`
      },
      {
        heading: "The BRE470 Calculation Methodology",
        content: `The core of BRE470 is Appendix A, which provides the step-by-step calculation methodology for determining platform thickness. The calculation considers:

**Subgrade conditions:** The natural ground beneath the platform is characterised by either undrained shear strength (cu) for cohesive soils or angle of shearing resistance (φ') for granular soils. These parameters are typically obtained from ground investigation data.

**Platform material properties:** The granular fill used to construct the platform is characterised by its angle of shearing resistance (φ'p) and unit weight (γp). Well-graded crushed rock typically has φ'p values of 40-45°.

**Plant loading:** The track pressures from the piling rig are the primary design load. These are expressed as maximum track pressure (q1k) under outrigger loading and slewing track pressure (q2k). EN 996 provides standardised track pressure data for common piling rigs.

**Partial factors:** BRE470 applies partial factors to both loads and material properties to achieve a safe design. The load factor (γF) is typically 1.26, and the material factor (γM) is applied to the tangent of the angle of shearing resistance.

The calculation determines the required platform thickness (T) such that the bearing pressure at the base of the platform, spread through the granular fill at an angle related to φ'p, does not exceed the bearing capacity of the subgrade.`
      },
      {
        heading: "Who Needs to Understand BRE470?",
        content: `Several key roles in the construction industry need a working knowledge of BRE470:

**Temporary Works Coordinators (TWCs):** Under BS 5975, the TWC is responsible for ensuring that all temporary works, including working platforms, are properly designed, checked, and approved before use. The TWC must understand BRE470 to review and approve platform designs.

**Temporary Works Designers (TWDs):** The designer who produces the platform calculation must be competent in the BRE470 methodology. The design must be checked by an independent checker before it can be approved by the TWC.

**Piling contractors:** The contractor installing the piling rig is typically responsible for providing the platform design. They must understand the input parameters required and ensure the platform is constructed in accordance with the design.

**Site engineers and agents:** Those responsible for day-to-day site operations must understand the platform design requirements, monitor platform condition during use, and ensure maintenance and repair are carried out as needed.

**Principal contractors:** Under CDM 2015, the principal contractor has overall responsibility for site safety, including the adequacy of working platforms.`
      },
      {
        heading: "Where Our Calculator Fits",
        content: `Our BRE470 Piling Mat Designer is a free online calculator based on the Appendix A method. It gives a preliminary platform thickness and shows every step of the calculation, for cohesive and granular subgrades, with optional geosynthetic reinforcement.

It lists track dimensions for Liebherr, Bauer and Soilmec rigs. Track pressures are entered from the rig supplier's loading data.

A calculator result is not a design: it is not checked by an engineer and is not for construction. A design pack — drawings, calculations and a working platform risk assessment — is issued only after an engineer has checked and approved the design. Design packs cannot be bought online at present; contact Temporary Works Consulting Ltd to have a design reviewed.`
      }
    ]
  },
  {
    slug: "how-to-design-working-platform",
    title: "How to Design a Working Platform to BRE470: Step-by-Step Guide",
    metaTitle: "How to Design a Working Platform to BRE470 | Step-by-Step Guide | Piling Mat Design",
    metaDescription: "Step-by-step guide to designing a working platform for piling rigs using BRE470 Appendix A methodology. Covers subgrade assessment, material selection, and thickness calculation.",
    excerpt: "A practical step-by-step guide to designing a working platform for tracked plant using the BRE470 Appendix A calculation methodology. From ground investigation to final platform thickness.",
    author: "David Miller",
    date: "2026-04-09",
    readTime: "10 min read",
    tags: ["Design Guide", "BRE470", "Appendix A", "Calculation"],
    heroImage: "https://d2xsxph8kpxj0f.cloudfront.net/310519663349554749/hMJrHrZWZ2XC9JAvjXeKjs/platform-layers-PcjvRgwvXBiEZzaTKeBrTN.webp",
    sections: [
      {
        heading: "Step 1: Assess the Subgrade Conditions",
        content: `The first step in any BRE470 working platform design is to characterise the natural ground (subgrade) on which the platform will be placed. The subgrade type determines which branch of the calculation methodology to follow.

**Cohesive subgrades (clays and silts):** These are characterised by their undrained shear strength (cu), measured in kilopascals (kPa). Typical values range from 20 kPa for soft clay to 80 kPa for stiff clay. BRE470 Table B1 provides guidance on typical cu values for different soil descriptions. The cu value should ideally come from ground investigation data — either from in-situ testing (vane shear, cone penetration tests) or laboratory testing (triaxial tests, unconfined compression tests).

**Granular subgrades (sands and gravels):** These are characterised by their angle of shearing resistance (φ'), measured in degrees. Typical values range from 25° for loose sand to 40° for dense gravel. The φ' value is usually estimated from SPT N-values or CPT cone resistance using published correlations.

If ground investigation data is not available, conservative estimates should be used. For cohesive soils, a cu of 20-40 kPa is often assumed for soft to firm clay. The designer must clearly state the assumed parameters and their basis in the design.`
      },
      {
        heading: "Step 2: Select the Platform Material",
        content: `The platform material is the granular fill placed on the subgrade to form the working platform. The two key parameters are:

**Angle of shearing resistance (φ'p):** This determines how effectively the platform spreads the load from the tracked plant to the subgrade. Higher values mean better load spreading and thinner required platforms. Typical values are:
- Well-graded crushed rock: 40-45°
- Crushed concrete: 38-42°
- Gravel: 32-38°
- As-dug sand and gravel: 30-35°

BRE470 recommends using well-graded crushed rock with a minimum φ'p of 40° for best performance. The material should be angular, well-graded, and free from clay lumps, organic matter, and other deleterious material.

**Unit weight (γp):** The self-weight of the platform material, typically 18-22 kN/m³ for crushed rock. This is used in the calculation to account for the weight of the platform itself bearing on the subgrade.

**Geosynthetic reinforcement:** BRE470 allows for the use of geosynthetic reinforcement (geogrid or geotextile) at the base of the platform to improve load spreading. When reinforcement is used, the effective angle of load spread through the platform is increased, resulting in a thinner required platform. This can be economically beneficial on sites with poor subgrade conditions.`
      },
      {
        heading: "Step 3: Determine the Plant Loading",
        content: `The design load comes from the tracked plant that will operate on the platform. For piling rigs, the critical parameters are:

**Track width (W):** The width of one track shoe, typically 0.6-1.0 m for piling rigs. This defines the width of the loaded area.

**Track length — overall (L1):** The full length of the track in contact with the ground. This is used for the outrigger loading case.

**Track length — loaded (L2):** The loaded length of the track under slewing conditions. This is typically shorter than L1 as the load concentrates under the mast during slewing.

**Maximum track pressure (q1k):** The maximum ground pressure under the track during outrigger operations, in kPa. This is the most onerous loading case for many rigs.

**Slewing track pressure (q2k):** The maximum ground pressure during slewing operations, in kPa. This can be more onerous than q1k for some rig configurations.

EN 996 provides standardised track pressure data for common piling rigs. Our design tool includes 23 pre-loaded rigs from Liebherr, Bauer, and Soilmec with all parameters auto-filled from EN 996 data.`
      },
      {
        heading: "Step 4: Run the BRE470 Appendix A Calculation",
        content: `With the subgrade, platform material, and plant loading parameters defined, the BRE470 Appendix A calculation determines the required platform thickness. The calculation follows these steps:

**1. Apply partial factors:** The characteristic track pressures are multiplied by the load factor γF (typically 1.26) to obtain design track pressures. The tangent of the platform material's angle of shearing resistance is divided by the material factor γM to obtain the design angle of load spread.

**2. Calculate the spread area:** Using the design angle of load spread, the calculation determines how the track pressure spreads through the platform thickness to the subgrade surface. The spread area increases with platform thickness.

**3. Check bearing capacity:** The pressure at the subgrade surface (after spreading through the platform) must not exceed the bearing capacity of the subgrade. For cohesive subgrades, the bearing capacity is based on cu and the Nc bearing capacity factor. For granular subgrades, it is based on φ' and the Nγ bearing capacity factor.

**4. Iterate to find minimum thickness:** The calculation iterates to find the minimum platform thickness T that satisfies the bearing capacity check. The final thickness is rounded up to the nearest 25 mm for practical construction.

Our BRE470 Piling Mat Designer performs this calculation and presents each step, so that a designer, checker or Temporary Works Coordinator can follow the logic. Its result is preliminary and is not a design.`
      },
      {
        heading: "Step 5: Document and Certify the Design",
        content: `A BRE470 working platform design is not complete until it is properly documented and certified. Under BS 5975, the design must be:

**Produced by a competent designer:** The Temporary Works Designer (TWD) must be competent in the BRE470 methodology and experienced in working platform design.

**Independently checked:** The design must be checked by an independent checker who is also competent in BRE470. The checker verifies the calculation methodology, input parameters, and results.

**Approved by the TWC:** The Temporary Works Coordinator reviews the design and check certificate, confirms the design is appropriate for the site conditions, and issues approval for construction.

**Communicated to site:** The approved design must be communicated to the site team, including the required platform thickness, material specification, and any special requirements such as geosynthetic reinforcement.

A design pack from Temporary Works Consulting Ltd is issued only after this process. It contains the calculation with all parameters and steps, drawings and a working platform risk assessment, and it names the designer, the checker and the approver. The free calculator on this site does not produce one: its results are preliminary.`
      }
    ]
  },
  {
    slug: "piling-mat-design-calculator",
    title: "Piling Mat Design Calculator: What It Does and What It Does Not Do",
    metaTitle: "Piling Mat Design Calculator | Free Preliminary BR 470 Thickness | BRE470 Piling Mat Designer",
    metaDescription: "What the free piling mat calculator gives you — a preliminary working platform thickness based on the BR 470 method — and why a calculator result is not a design.",
    excerpt: "The calculator gives a preliminary working platform thickness in a couple of minutes. This article explains what that figure is good for, what it is not, and how a design pack is issued.",
    author: "David Miller",
    date: "2026-04-08",
    readTime: "4 min read",
    tags: ["Calculator", "Piling Mat", "Design Tool"],
    heroImage: "https://d2xsxph8kpxj0f.cloudfront.net/310519663349554749/hMJrHrZWZ2XC9JAvjXeKjs/hero-construction-7yCmYE7gTL3hM6e2YBcmpd.webp",
    sections: [
      {
        heading: "What the Calculator Gives You",
        content: `The BRE470 Piling Mat Designer is a free online calculator. You enter the rig's track dimensions and load-case pressures, the subgrade type and strength, and the platform material properties. It returns a preliminary platform thickness and shows every step of the calculation.

**Both subgrade types:** Cohesive (clay/silt) and granular (sand/gravel), with optional geosynthetic reinforcement.

**Every step shown:** Factored loads, bearing resistance and the checks made, so that a designer can follow and challenge the result.

**Rig track dimensions:** A list of Liebherr, Bauer and Soilmec rigs with their track dimensions. Track pressures are not pre-filled. They depend on the rig's configuration and the operation being carried out, and must come from the rig supplier's loading data for your load cases.

**Out-of-range cases refused:** If the inputs are outside the range the calculator covers, it says so and gives the reason instead of a thickness.`
      },
      {
        heading: "What It Is Good For",
        content: `**Tender-stage planning:** An early view of the likely platform thickness, to price stone and compare options.

**Comparing rigs and materials:** Run as many cases as you like to see how rig choice, platform material and reinforcement change the answer.

**Starting the design conversation:** A set of inputs and a calculation that you can hand to your designer.`
      },
      {
        heading: "What It Does Not Do",
        content: `A calculator result is not a design. It is not checked by an engineer and must not be used for construction.

The calculator works on the numbers you give it. It does not know whether the ground investigation is adequate, whether the rig loading is right for the operation, whether there are soft spots, services, slopes, water or edges nearby, or how the platform will be built and maintained. Those are matters for a competent designer and an independent checker, and for the Temporary Works Coordinator on site.`
      },
      {
        heading: "How a Design Pack Is Issued",
        content: `A design pack — drawings, calculations and a working platform risk assessment — is issued only after an engineer has checked and approved the design. Each pack names the designer, the checker and the approver.

Design packs cannot be bought online at present; contact Temporary Works Consulting Ltd to have a design reviewed.`
      }
    ]
  },
  {
    slug: "temporary-works-coordinator-guide",
    title: "Temporary Works Coordinator Guide to Approving Platform Certificates",
    metaTitle: "TWC Guide to Approving BRE470 Platform Certificates | Temporary Works Coordinator",
    metaDescription: "A practical guide for Temporary Works Coordinators on reviewing and approving BRE470 working platform design certificates. What to check, common issues, and best practice.",
    excerpt: "As a Temporary Works Coordinator, you need to review and approve working platform designs before piling can commence. This guide explains what to look for in a BRE470 design certificate.",
    author: "David Miller",
    date: "2026-04-07",
    readTime: "7 min read",
    tags: ["TWC", "Temporary Works", "Approval", "BS 5975"],
    heroImage: "https://d2xsxph8kpxj0f.cloudfront.net/310519663349554749/hMJrHrZWZ2XC9JAvjXeKjs/platform-layers-PcjvRgwvXBiEZzaTKeBrTN.webp",
    sections: [
      {
        heading: "The TWC's Role in Platform Design Approval",
        content: `Under BS 5975:2019 "Code of Practice for Temporary Works Procedures and the Permissible Stress Design of Falsework", the Temporary Works Coordinator (TWC) has a critical role in the management of all temporary works, including working platforms for tracked plant.

The TWC's responsibilities for working platforms include:

**Design brief:** Ensuring the designer has been provided with adequate information about the site conditions, the plant to be used, and any special requirements or constraints.

**Design review:** Reviewing the design calculation and certificate to confirm it is appropriate for the specific site conditions and plant loading. This does not mean the TWC must check every calculation step — that is the role of the independent checker — but the TWC must satisfy themselves that the design is reasonable and complete.

**Design check:** Confirming that the design has been independently checked by a competent checker, and that the check certificate is included with the design.

**Approval and permit:** Issuing a temporary works permit to allow construction of the platform, and subsequently a permit to load to allow the plant to operate on the completed platform.

**Monitoring:** Ensuring the platform is inspected during use and maintained in accordance with the design requirements.`
      },
      {
        heading: "What to Check in a BRE470 Design Certificate",
        content: `When reviewing a BRE470 design certificate, the TWC should verify the following:

**Input parameters match site conditions:** The subgrade type and strength parameters used in the design must be consistent with the ground investigation data for the specific location where the platform will be constructed. If the GI data shows cu = 30 kPa but the design assumes cu = 60 kPa, the design is unconservative and must be revised.

**Correct rig and loading:** The plant loading must correspond to the actual rig that will operate on the platform. Check the rig model, track dimensions, and track pressures against the manufacturer's data or EN 996 specifications.

**Appropriate partial factors:** BRE470 specifies partial factors for loads (γF = 1.26) and materials (γM applied to tan φ'). Verify these have been correctly applied.

**Platform material specification:** The assumed angle of shearing resistance (φ'p) must be achievable with the specified fill material. If the design assumes φ'p = 45° (well-graded crushed rock), the material specification must require this grade of material.

**Adequate thickness:** The calculated thickness should be reasonable for the given parameters. Very thin platforms (less than 300 mm) on soft ground should be questioned. Very thick platforms (over 1000 mm) may indicate that the subgrade is too weak and alternative solutions should be considered.

**Designer and checker credentials:** Confirm that the designer and checker are competent and that the check has been carried out independently.`
      },
      {
        heading: "Common Issues and Red Flags",
        content: `In practice, TWCs frequently encounter the following issues with working platform designs:

**Optimistic subgrade parameters:** Designers sometimes use subgrade strengths that are higher than the ground investigation data supports. This leads to thinner platforms that may be inadequate. Always cross-reference the design parameters with the GI report.

**Wrong rig:** The design may have been prepared for a different rig than the one actually being used on site. If the rig changes after the design is issued, the design must be re-checked for the new rig's track pressures.

**No ground investigation:** Some designs are based on assumed subgrade parameters without any ground investigation data. While this is sometimes unavoidable at tender stage, the design should be updated when GI data becomes available. Assumed parameters should be clearly stated and conservative.

**Missing check certificate:** A design without an independent check certificate is incomplete and should not be approved. The check is a fundamental requirement of BS 5975.

**Platform not built to design:** Even a perfect design is worthless if the platform is not constructed in accordance with it. The TWC should verify that the correct material has been used, the correct thickness has been achieved, and the platform has been properly compacted.`
      },
      {
        heading: "What Our Design Packs Give the TWC",
        content: `Design packs from Temporary Works Consulting Ltd are issued only after an engineer has checked and approved the design. They are laid out to make the TWC's review straightforward:

**Clear parameter tabulation:** All input parameters are presented in a clear table format, making it easy to cross-reference with ground investigation data and rig specifications.

**Calculation steps shown:** Every step of the calculation is shown, so the TWC can follow the design logic.

**Cross-section and plan:** Drawings showing the platform layers, dimensions and subgrade help visualise the design intent.

**Named designer, checker and approver:** Each pack carries a unique reference and revision, and names who designed, checked and approved it, with dates and the check category.

**Consistent format:** Every pack follows the same format, so TWCs who review several can quickly find the information they need.

The free calculator on this site gives preliminary results only. A calculator result is not a design and should not be presented to a TWC as one.`
      }
    ]
  },
  {
    slug: "piling-rig-track-pressures",
    title: "Choosing the Right Piling Rig: Track Pressures and Platform Design",
    metaTitle: "Piling Rig Track Pressures Explained | EN 996 Data | Liebherr, Bauer, Soilmec",
    metaDescription: "Comprehensive guide to piling rig track pressures and their impact on working platform design. EN 996 data for Liebherr, Bauer, and Soilmec rigs. How to select the right rig for your ground conditions.",
    excerpt: "The piling rig you choose directly affects the required working platform thickness. Understanding track pressures and EN 996 data is essential for efficient platform design and cost control.",
    author: "David Miller",
    date: "2026-04-06",
    readTime: "9 min read",
    tags: ["Piling Rigs", "Track Pressures", "EN 996", "Liebherr", "Bauer", "Soilmec"],
    heroImage: "https://d2xsxph8kpxj0f.cloudfront.net/310519663349554749/hMJrHrZWZ2XC9JAvjXeKjs/hero-construction-7yCmYE7gTL3hM6e2YBcmpd.webp",
    sections: [
      {
        heading: "Why Track Pressures Matter",
        content: `The track pressure of a piling rig is the single most influential parameter in a BRE470 working platform design. Higher track pressures require thicker platforms, which means more material, more cost, and more time to construct.

Track pressure is expressed in kilopascals (kPa) and represents the ground pressure exerted by the rig's tracks on the working surface. Two values are critical:

**Maximum track pressure (q1k):** This is the highest ground pressure the rig exerts, typically during outrigger operations or when the mast is at maximum reach. This value governs the platform design in most cases.

**Slewing track pressure (q2k):** This is the ground pressure during slewing (rotating) operations. For some rig configurations, particularly those with short loaded track lengths, the slewing case can be more onerous than the outrigger case.

The relationship between track pressure and platform thickness is not linear — a 20% increase in track pressure can require a 30-40% increase in platform thickness, depending on the subgrade conditions. This means that selecting a rig with lower track pressures can significantly reduce platform costs.`
      },
      {
        heading: "EN 996 and Standardised Track Data",
        content: `EN 996 is the European standard that specifies safety requirements for piling equipment. It includes standardised track pressure data for common piling rigs, which is used as the basis for BRE470 platform design.

The key parameters from EN 996 for each rig are:

**Track width (W):** The width of one track shoe, typically 0.6-1.0 m. Wider tracks spread the load over a larger area, reducing ground pressure.

**Overall track length (L1):** The full length of the track in contact with the ground. Longer tracks spread the load longitudinally.

**Loaded track length (L2):** The effective loaded length under slewing conditions. This is typically shorter than L1 as the load concentrates under the mast.

**Maximum track pressure (q1k):** The peak ground pressure under the most onerous operating condition.

**Slewing track pressure (q2k):** The ground pressure during slewing operations.

Our design tool includes EN 996 data for 23 piling rigs from three major manufacturers, so you don't need to look up these values manually.`
      },
      {
        heading: "Liebherr Piling Rigs",
        content: `Liebherr is one of the world's leading manufacturers of piling equipment. Their LB series of rotary drilling rigs is widely used in the UK and internationally.

The LB range spans from the compact LB 16 (suitable for restricted access sites) to the large LB 44 (for deep, large-diameter piles). Key characteristics:

**LB 16:** The smallest in the range, with track pressures around 90-120 kPa. Ideal for restricted access sites and lighter piling works. Requires relatively thin working platforms.

**LB 28:** A mid-range rig commonly used for CFA and rotary bored piling. Track pressures typically 140-190 kPa. This is one of the most popular rigs in the UK market.

**LB 36 and LB 44:** Larger rigs for deep foundations and heavy-duty piling. Track pressures can exceed 200 kPa, requiring substantial working platforms on weak ground.

**LRB 155 and LRB 255:** Liebherr's leader rig range for driven piling and sheet piling. These have different track configurations and pressure distributions compared to the LB rotary rigs.

Our calculator lists track dimensions for the major Liebherr models. Track pressures are entered from the supplier's loading data for the rig's configuration and operation.`
      },
      {
        heading: "Bauer and Soilmec Rigs",
        content: `**Bauer BG Series:** Bauer's BG range is another mainstay of the UK piling market. The range spans from the BG 15 H to the BG 46, covering the full spectrum of rotary drilling applications.

The BG 15 H and BG 20 H are compact rigs suitable for restricted sites, with moderate track pressures. The BG 28 H and BG 30 are popular mid-range rigs, while the BG 39 and BG 46 are heavy-duty machines for large-diameter, deep piles.

Bauer rigs generally have similar track pressure characteristics to equivalent Liebherr models, though the specific values vary by model and configuration.

**Soilmec SR Series:** Soilmec's SR range includes the SR-30, SR-40, SR-50, SR-65, SR-75, SR-80, and SR-100. These Italian-manufactured rigs are widely used in the UK, particularly for CFA piling.

The SR-30 and SR-40 are compact rigs with relatively low track pressures, making them suitable for sites with weak ground conditions. The SR-75 and SR-100 are large rigs with higher track pressures that require more substantial platforms.

Track dimensions for rigs from these three manufacturers are listed in our calculator. Track pressures are not pre-filled: enter the load-case pressures from the rig supplier's loading data.`
      },
      {
        heading: "Optimising Platform Design Through Rig Selection",
        content: `Understanding the relationship between rig selection and platform requirements can lead to significant cost savings:

**Consider the platform cost in rig selection:** When choosing a rig for a project, the platform cost should be factored into the overall cost comparison. A larger rig with higher track pressures may be faster at installing piles, but if it requires a 900 mm platform instead of a 500 mm platform, the additional material and construction cost may outweigh the production benefit.

**Run multiple scenarios:** Our calculator is free, so it costs nothing to run preliminary cases for different rigs and compare the results before settling on a rig and platform combination.

**Consider ground improvement:** On sites with very weak subgrade, it may be more economical to improve the ground (e.g., with lime stabilisation or preloading) rather than constructing an excessively thick platform. A preliminary calculation helps you make an early comparison.

**Use geosynthetic reinforcement:** Including a geogrid at the base of the platform can reduce the required thickness by 20-30%, depending on the subgrade conditions. Our calculator includes a reinforced option.

The key message is that platform design should not be an afterthought — it should be considered alongside rig selection and ground conditions as part of the overall project planning process.`
      }
    ]
  }
,
  {
    slug: "digitising-bre470-platform-design",
    title: "Working Platform Design in the Digital Age: What Calculators Can and Cannot Do",
    metaTitle: "Digitising BRE470 Working Platform Design for the UK Piling Industry | BRE470 Piling Mat Designer",
    metaDescription: "How online calculators can help UK piling contractors start working platform design earlier — and why they do not replace a checked design.",
    excerpt: "Every piling contractor knows the scenario: the rig is booked, the programme is tight, and the platform design is still in someone's inbox. This article looks at where a calculator helps and where it does not.",
    author: "David Miller",
    date: "2026-04-20",
    readTime: "9 min read",
    tags: ["BRE470", "Digital Design", "Industry", "CDM 2015", "BS 5975"],
    heroImage: "https://d2xsxph8kpxj0f.cloudfront.net/310519663349554749/hMJrHrZWZ2XC9JAvjXeKjs/hero-construction-7yCmYE7gTL3hM6e2YBcmpd.webp",
    sections: [
      {
        heading: "The Problem We All Know",
        content: `Every piling contractor in the UK has experienced it. A project is mobilising, the rig is booked, the programme is tight — and the working platform design is still sitting in someone's inbox. The traditional route is well-worn: commission a geotechnical consultant, wait for a ground investigation report, brief a temporary works designer, wait for calculations, get them checked to Category 2 or 3, issue the design brief, and then — finally — build the platform. That process routinely takes three to six weeks. On a fast-track project, it can hold up the entire piling programme.

The consequences are predictable. Platforms get built without formal design. Site teams rely on experience and \"what we did last time.\" A 600mm layer of Type 1 gets placed because it has always been 600mm, regardless of whether the rig weighs 40 tonnes or 120 tonnes, and regardless of whether the subgrade is stiff London Clay or soft alluvial silt. The result is either an over-engineered platform that wastes material and programme, or — far worse — an under-designed platform that fails under load.

Platform failure is not a theoretical risk. The Federation of Piling Specialists (FPS) and the Temporary Works Forum (TWf) have documented numerous incidents where tracked plant has become bogged, tilted, or overturned due to inadequate working platforms. These incidents cause programme delays measured in weeks, plant damage measured in tens of thousands of pounds, and — in the worst cases — serious injury or death.`
      },
      {
        heading: "What BRE470 Actually Requires",
        content: `BRE470 (Working Platforms for Tracked Plant: Good Practice Guide to the Design, Installation, Maintenance and Repair of Ground-Supported Working Platforms) was published by the Building Research Establishment to provide a rational, engineering-based methodology for platform design. Its Appendix A sets out the calculation procedure that has become the industry standard.

The methodology is straightforward in principle. For **cohesive subgrades**, the required platform thickness is determined by comparing the applied bearing pressure from the plant's tracks against the undrained shear strength of the subgrade, using Meyerhof's bearing capacity equations with appropriate partial factors. For **granular subgrades**, the approach uses the load spread method through the platform fill, checking that the applied pressure at the base of the platform does not exceed the allowable bearing capacity of the underlying soil.

The key inputs are: plant gross weight and track dimensions (from manufacturer's data or EN 996), subgrade undrained shear strength (cu) or bearing capacity (from ground investigation or conservative assumption), platform fill properties (material specification, typically CBR > 10%), load spread angle (BRE470 Table A.1, typically 53° for granular fill), and partial factors (BRE470 Table A.2, 1.5 on bearing capacity, 1.0 on loads).

The calculation itself is not complex — a competent engineer can complete it in 30 minutes. The delay is not in the engineering; it is in the procurement chain, the communication loop, and the checking process.`
      },
      {
        heading: "Where a Calculator Helps",
        content: `Temporary Works Consulting Ltd has developed the **BRE470 Piling Mat Designer** — a free web-based calculator that gives piling contractors, temporary works coordinators and site engineers a preliminary platform thickness in minutes.

The calculator is based on the Appendix A method for both cohesive and granular subgrades, with optional geosynthetic reinforcement. It lists track dimensions for Liebherr, Bauer and Soilmec rigs; track pressures are entered from the rig supplier's loading data. Users input their site-specific soil parameters and the calculator produces:

**Step-by-step calculations** — showing every input, factor and intermediate result.

**A preliminary thickness** — marked not for construction.

**A cross-section and plan** — showing the platform layers, fill thickness and subgrade interface.

Inputs outside the range the calculator covers are refused, with the reason, rather than given a thickness.`
      },
      {
        heading: "Compliance Under CDM 2015 and BS 5975:2024",
        content: `The Construction (Design and Management) Regulations 2015 place clear duties on all parties. The Principal Contractor must ensure that working platforms are designed, installed, and maintained to support the plant that will operate on them. The Temporary Works Coordinator (TWC) must ensure that a design brief is issued, a design is produced, and the design is checked before the platform is built.

BS 5975:2024 (Code of Practice for Temporary Works Procedures and the Permissible Stress Design of Falsework) reinforces this framework. It requires that temporary works — including working platforms — follow a structured process: design brief, design, design check (Category 2 or 3 depending on risk), permit to load, and inspection regime.

A calculator does not satisfy any part of this framework on its own. Its output is not a design, a design check or a permit to load. What it can do is bring the design forward: the inputs and the calculation are set out clearly, so the designer starts from something concrete and the checker and TWC can see what was assumed.

The calculator does not replace engineering judgement. It requires the user to input site-specific soil parameters, which must come from a ground investigation or a conservative assumption agreed with the project team. Plant loading must come from the rig supplier for the operations planned. The designer owns the design, the checker checks it independently, and the TWC decides whether the platform may be loaded.`
      },
      {
        heading: "The Practical Case",
        content: `The practical argument is about time. A platform design that starts three weeks earlier is finished three weeks earlier.

An early preliminary thickness lets the contractor price stone at tender stage, compare rigs and platform materials, and see quickly whether a site is likely to need a thick platform, reinforcement or ground improvement. Those conversations are better had before the rig is booked than the week before it arrives.`
      },
      {
        heading: "Quality and Accountability",
        content: `The calculator is not a \"black box.\" Every calculation step is shown, every factor is identified, and every input is stated, so a designer or checker can follow the logic and challenge it.

Accountability for a design sits with people, not software. A design pack — drawings, calculations and a working platform risk assessment — is issued only after an engineer has checked and approved the design. Each pack names the designer, the checker and the approver. Design packs cannot be bought online at present; contact Temporary Works Consulting Ltd to have a design reviewed.`
      },
      {
        heading: "Who Should Use It",
        content: `The calculator is useful for:

**Piling contractors** who want an early view of platform thickness for pricing and planning.

**Temporary Works Coordinators** who want to understand what drives the thickness in a design they are reviewing.

**Site Agents and Project Managers** who want to start the design conversation before the programme is under pressure.

Working platform design should not be a bottleneck, and it should never be skipped. A preliminary figure early in the job makes it easier to have a properly checked design in place before the rig arrives.

The calculator is at www.bre470pilingmatdesign.com. A CPD presentation — \"BRE470 Compliance Made Simple\" — is also available for teams at www.bre470pilingmatdesign.com/cpd.`
      }
    ]
  }
];

export function getArticleBySlug(slug: string): BlogArticle | undefined {
  return BLOG_ARTICLES.find(a => a.slug === slug);
}
