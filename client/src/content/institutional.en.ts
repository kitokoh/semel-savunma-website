import type { InstPage } from "@/pages/Institutional";
import { CERTIFICATES, REFERENCES } from "./legacy-media";

/**
 * Version anglaise des cinq pages institutionnelles (issue #12) : Ar-Ge,
 * Production, Sourcing, Certificates, References.
 *
 * Traduction section par section du texte publié par la société. Les libellés
 * de certificats (ISO 9001:2015…) et les plateformes (M113, HMMWV…) sont des
 * désignations : elles restent telles quelles.
 */
export const INSTITUTIONAL_EN: InstPage[] = [
  {
    slug: "arge",
    crumb: "R&D",
    title: "From requirement to solution. Through local engineering.",
    sub: "We carry out R&D work in Konya to develop and reproduce locally the products that are difficult to source.",
    sections: [
      {
        eyebrow: "01 / Our R&D focus",
        title: "Workable solutions for existing requirements.",
        body: "Semel Savunma addresses products that have become difficult to source in the defence industry together with their technical requirements. Our R&D approach rests on understanding the requirement, assessing manufacturability and carrying out development work suited to the project scope.",
        items: [
          {
            title: "Localisation",
            text: "Assessment of local production capabilities for parts and components that are difficult to obtain from abroad.",
          },
          {
            title: "Development",
            text: "Development work on electromechanical and electro-optical product groups according to the defined project requirements.",
          },
          {
            title: "Reproduction",
            text: "Assessment of parts whose production has ended or whose availability is limited, through the review of technical documents and samples.",
          },
        ],
      },
      {
        eyebrow: "02 / Our project approach",
        title: "Every project starts with a clear definition of the requirement.",
        body: "The technical scope, the development steps and the validation expectations are defined case by case. Our production capabilities help turn development work into a workable result.",
        items: [
          {
            title: "Requirement and technical scope",
            text: "Assessment of the place of use, the existing documents and the expected product characteristics.",
          },
          {
            title: "Manufacturability and development",
            text: "Material, manufacturing and assembly requirements handled within the project scope.",
          },
          {
            title: "Validation and production readiness",
            text: "Planning of inspection, test and acceptance requirements together with the customer's expectations.",
          },
        ],
      },
    ],
    cta: {
      title: "Share your development requirement.",
      body: "Send our team the information you have for a part that is difficult to source or for a localisation project.",
    },
  },
  {
    slug: "uretim",
    crumb: "Production",
    title: "Continuity in the field starts with precision in production.",
    sub: "Manufacturing of mechanical, hydraulic and electromechanical parts for the maintenance and durability of military vehicles. From Konya, for domestic and international projects.",
    sections: [
      {
        eyebrow: "01 / Our production areas",
        title: "From part to sub-assembly, complementary capabilities.",
        body: "Semel Savunma handles the part requirements of different vehicle groups by combining production and sourcing capabilities. Every request is assessed according to its application, technical document, quantity and quality requirements.",
        items: [
          {
            title: "Precision machining",
            text: "Machining of mechanical components to drawings and part requirements. Shafts · Bushings · Bodies · Connecting parts",
          },
          {
            title: "Drivetrain and suspension",
            text: "Manufacturing of parts for the running gear, power transmission and chassis groups of military vehicles. Drivetrain · Suspension · Chassis",
          },
          {
            title: "Hydraulic components",
            text: "Mechanical parts and sub-assemblies used in vehicle hydraulic systems. Valve bodies · Fittings · Sub-assemblies",
          },
          {
            title: "Wiring and electromechanical",
            text: "Cable harnesses and electromechanical assembly work for vehicle applications. Harnesses · Connection groups · Assembly",
          },
          {
            title: "Sheet metal and structural parts",
            text: "Sheet metal components and mechanical structures for vehicle and equipment requirements. Enclosures · Brackets · Support parts",
          },
          {
            title: "Reproduction and development",
            text: "Manufacturability assessment of parts that are difficult to source, based on existing documents and samples. Sample review · Technical assessment · Reproduction",
          },
        ],
      },
      {
        eyebrow: "02 / Our quality approach",
        title: "Defined requirements. Controlled production.",
        body: "Part conformity is handled together with the technical requirements, the inspection criteria and the delivery documentation. Project-specific document and inspection requests are clarified at the quotation stage.",
        items: [
          {
            title: "Technical document assessment",
            text: "Review of the part definition, revision and application requirements.",
          },
          {
            title: "Inspection and control scope",
            text: "Determination of measurement, test and acceptance criteria according to the product requirements.",
          },
          {
            title: "Delivery documentation",
            text: "Planning of conformity and shipping documents according to the order scope.",
          },
        ],
      },
      {
        eyebrow: "03 / Vehicle platforms",
        title: "Different platforms. One production discipline.",
        body: "Support for the spare part requirements of tracked and wheeled military vehicles. The production and sourcing scope is defined according to the requested part and the technical requirements.",
        chips: [
          "M113 / M577 / M901",
          "M48 / M60",
          "M88",
          "M109 / M110",
          "M1117",
          "HMMWV",
          "M1 Abrams",
          "Bradley",
          "Leopard 1",
          "M-series trucks",
        ],
      },
    ],
    cta: {
      title: "Let us assess your next project together.",
      body: "Send the NSN / P/N, the quantity and your technical documents. Our team will assess the production scope and the quotation requirements.",
    },
  },
  {
    slug: "tedarik",
    crumb: "Sourcing",
    title: "Reaching the right part starts with the right definition.",
    sub: "Sourcing support for military vehicle spare parts and electronic components, from a single line request to multi-reference lists.",
    sections: [
      {
        eyebrow: "01 / Our sourcing scope",
        title: "From spare part to electronic component.",
        body: "Semel Savunma covers the material requirements of the defence and security sector from Konya. We assess the suitable sourcing options from the part definition, the manufacturer information, the quantity and the document requests.",
        items: [
          {
            title: "Vehicle parts",
            text: "Mechanical parts, hydraulic components and sub-assemblies for the maintenance and refurbishment requirements of military vehicles.",
          },
          {
            title: "Electronics",
            text: "Power semiconductors, integrated circuits, microprocessors, passive components and radio-frequency components.",
          },
          {
            title: "Electromechanical",
            text: "Connectors, cables, electromechanical components, batteries, power supplies, adapters and displays.",
          },
        ],
      },
      {
        eyebrow: "02 / Difficult-to-source products",
        title: "Support for parts whose production has ended.",
        body: "We carry out sourcing research for obsolete products and spare parts with limited availability. Alternatives are handled with a technical conformity assessment and the customer's agreement.",
        items: [
          {
            title: "Verification of the part identity",
            text: "Clarification of the request through the NSN, the P/N, the manufacturer and, where relevant, the revision.",
          },
          {
            title: "Review of sourcing options",
            text: "Assessment of the product condition, quantity, lead time and document possibilities.",
          },
          {
            title: "Definition of the quotation scope",
            text: "Explicit definition of the product and delivery conditions in the quotation.",
          },
        ],
      },
    ],
    cta: {
      title: "Send us your parts list.",
      body: "State the NSN / P/N, the quantity and the documents required. You can share multi-reference requests by e-mail in Excel or PDF format.",
    },
  },
  {
    slug: "sertifikalar",
    crumb: "Certificates",
    title: "Our certificates and ISO standards",
    sub: "MES ARGE Savunma Sanayi Ticaret Ltd. Şti. carries out its production, sourcing and R&D activities in the defence industry in accordance with international quality standards. Our certificates attest that our processes are certified by independent audit bodies.",
    sections: [
      {
        eyebrow: "Quality & competence",
        title: "11 certificates, approved by independent audit bodies.",
        items: [
          { title: "ISO 9001:2015", text: "Quality management system" },
          { title: "ISO 14001:2015", text: "Environmental management system" },
          { title: "ISO 45001:2018", text: "Occupational health and safety" },
          { title: "AS/EN 9120", text: "Quality system for aerospace, space and defence distributors" },
          { title: "ISO 22301:2019", text: "Business continuity management system" },
          { title: "IATF 16949:2016", text: "Automotive quality management system" },
          { title: "TS 10075", text: "Competence certificate" },
          { title: "AS9100D", text: "Aerospace, space and defence quality management system" },
          { title: "ISO 10002:2018", text: "Customer satisfaction and complaints handling" },
          { title: "ISO 3100:2018", text: "Risk management" },
          {
            title: "NCAGE TL832",
            text: "NATO commercial and government entity code · NSPA eProcurement registration",
          },
        ],
      },
    ],
    gallery: CERTIFICATES,
    galleryTitle: "Published documents",
    galleryNote:
      "The 10 certificates published on the site. Each is issued by BELCERT Uluslararası Belgelendirme Şirketi; the number appears under the image. The documents carry the company name in force on their date of issue. Tap a document to enlarge it.",
    cta: {
      title: "Would you like information on our certificates?",
      body: "Contact our team for any detail on our documents and capabilities relating to sourcing, production and R&D processes.",
    },
  },
  {
    slug: "referanslar",
    crumb: "References",
    title: "Our references",
    sub: "Production, sourcing and R&D projects carried out for public bodies and the private sector.",
    sections: [
      {
        eyebrow: "Our fields of activity",
        title: "Since 2014, production, sourcing and R&D support for the defence industry.",
        body: "Semel Savunma works for public bodies and the private sector on military vehicle spare parts, mechanical and electromechanical components and electronic components. We combine our local production approach with domestic and international sourcing capabilities.",
        items: [
          {
            title: "Production",
            text: "Manufacturing of mechanical, hydraulic and electromechanical parts for the maintenance and refurbishment projects of military vehicles.",
          },
          {
            title: "Sourcing",
            text: "Sourcing support per part and per project across ranges extending from spare parts to electronic components.",
          },
          {
            title: "R&D",
            text: "Development and local reproduction work for products that are difficult to source.",
          },
        ],
      },
    ],
    gallery: REFERENCES,
    galleryTitle: "Reference logos",
    galleryNote:
      "The organisation logos published on the site. Names are left as they appear on the logo; this is not a list of customers or suppliers.",
    cta: {
      title: "Let us assess your requirements together.",
      body: "Contact our team for your production, spare part sourcing and cooperation requests.",
    },
  },
];
