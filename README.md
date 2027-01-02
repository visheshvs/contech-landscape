# ConTech Landscape

An open, weekly-updated directory of technology companies across the **AECO ecosystem** (architecture, engineering, construction and operations), including property tech. It covers design and engineering tools, preconstruction and estimating, bidding and procurement, project controls, field operations, construction finance, offsite construction, supply chain, property and asset management, smart buildings, sustainability, workforce and safety, and AI and data platforms. It also lists the investors named in those companies' funding rounds.

- **Browse:** https://visheshvs.github.io/contech-landscape/
- **Investors:** https://visheshvs.github.io/contech-landscape/?tab=investors#directory
- **Data:** [`data/companies.csv`](data/companies.csv) and [`data/companies.json`](data/companies.json)
- **What changed:** [`CHANGELOG.md`](CHANGELOG.md)

## Add your company

Email **visheshvikramsingh@gmail.com** with the subject line:

```
[ConTech Landscape] Company submission: <Company name>
```

The [website](https://visheshvs.github.io/contech-landscape/#submit) has a button that copies this template:

```
Company name:
Website:
LinkedIn page:
HQ (city, country):
One- or two-sentence description of what you do:
Category (pick 1-3, from the list below):
Subcategory (e.g. Quantity takeoff, Bid & tender management):
Customers (e.g. General Contractor, Architect, Owner / Developer, Trade - Electrical):
Project phases (Planning & Feasibility / Design / Preconstruction / Construction / Operations):
Funding rounds (round, amount, date, lead investors), if public:
Your name and role:
```

Submissions are checked against the company's own website and LinkedIn page before they're added. Descriptions are written in plain language and aren't copied from marketing copy.

## Fields

| Field | Meaning |
|---|---|
| `company` | Company name |
| `description` | One or two plain-language sentences on what they do |
| `category` | One or more high-level categories (list below) |
| `subcategory` | One or more specific product types (list below) |
| `technology_type` | One of `AI`, `Robotics / Physical AI` or `Non-AI`. AI is broad: any company that presents itself as using AI. Robotics means its machines do or move physical work, or it is a drone or scanning company that also works with robots; robotics wins when a company is both |
| `customer` | Who buys or uses it (list below) |
| `phases` | Project phases served: Planning & Feasibility, Design, Preconstruction, Construction, Operations |
| `funding` | Short summary of the most recent public round or deal (kept for compatibility) |
| `total_raised_usd` | Total disclosed funding raised to date, in US dollars: the sum of every disclosed round, or the company's own reported total if that is higher. Acquisitions, listings, majority buyouts and debt are not counted. Empty when nothing is disclosed |
| `funding_events` | Full funding history, oldest first (JSON only; see below) |
| `hq` | Headquarters (city, country) |
| `founded` | Year the company was founded (whole number), or empty if unknown |
| `website` | Company website |
| `linkedin` | Company LinkedIn page |
| `date_added` | Date added to this directory (YYYY-MM-DD) |

### Funding events

`funding_events` in the JSON, and [`data/funding_events.csv`](data/funding_events.csv) with one row per event:

| Field | Meaning |
|---|---|
| `date` | `YYYY`, `YYYY-MM` or `YYYY-MM-DD`; empty if unknown |
| `type` | Pre-seed, Seed, Series A, Series B, Series C, Series D+, Growth, Strategic, Venture, Convertible / SAFE, Angel, Grant, Debt, Acquisition, IPO / listing, PE / majority investment |
| `round` | The round as announced, e.g. "Series A extension" |
| `amount`, `currency` | Amount in the announced currency (ISO code); empty if undisclosed |
| `amount_usd` | Approximate US dollars at fixed rates (EUR 1.08, GBP 1.27, CAD 0.72, AUD 0.65, JPY 0.0066, CNY 0.14) |
| `investors` | Investors named in the announcement, lead first |
| `acquirer` | The buyer, for acquisitions |
| `note`, `source` | Short context, and a link to the announcement |

### Categories
- Design & Engineering
- Preconstruction & Estimating
- Bidding & Procurement
- Project Management & Controls
- Field Operations & Jobsite
- Construction Finance & Payments
- Offsite & Industrialized Construction
- Supply Chain & Materials Commerce
- Property & Asset Management
- Real Estate Development & Investment
- Smart Buildings & Facilities
- Sustainability & Compliance
- Workforce & Safety
- Data AI & Integration Platforms

### Subcategories
- **Design & Engineering:** BIM authoring; Model coordination & clash; Generative & automated design; Engineering analysis; Permitting & code review
- **Preconstruction & Estimating:** Site selection & feasibility; Conceptual estimating; Quantity takeoff; Detailed estimating; 5D / model-based estimating; Cost data & benchmarking; Preconstruction platform
- **Bidding & Procurement:** Bid & tender management; Subcontractor prequalification; Procurement & quoting; Proposal generation
- **Project Management & Controls:** Project management suite; Cost management & controls; Change order management; Scheduling & planning; Risk & forecasting; Documents RFIs & submittals
- **Field Operations & Jobsite:** Reality capture & progress; Inspections & QA/QC; Daily logs & field reporting; Equipment & fleet; Construction robotics software
- **Construction Finance & Payments:** Payments & pay apps; Lending & draws; Construction accounting & ERP; Insurance & surety
- **Offsite & Industrialized Construction:** Prefab & modular
- **Supply Chain & Materials Commerce:** Materials marketplace; Logistics & delivery
- **Property & Asset Management:** Facility & maintenance; Property management; Digital twin
- **Real Estate Development & Investment:** Development & underwriting
- **Smart Buildings & Facilities:** Building systems & IoT
- **Sustainability & Compliance:** Energy & carbon; Embodied carbon & LCA; Regulatory & compliance
- **Workforce & Safety:** Safety & EHS; Workforce & labor; Training
- **Data AI & Integration Platforms:** AI agents & copilots; Data integration & APIs; Analytics & BI
- **Residential & trades:** Residential builder software; Trade business management

### Customers
- **Owners and operators:** Owner / Developer; Owner's Rep / PM; Investor / Lender; Public Agency; Facility / Property Manager
- **Design:** Architect; Structural Engineer; MEP Engineer; Civil Engineer; Interior Designer
- **Builders:** General Contractor; Construction Manager; Design-Builder; Homebuilder; Remodeler
- **Trades:** Trade - Electrical; Trade - Mechanical / HVAC; Trade - Plumbing; Trade - Fire Protection; Trade - Concrete; Trade - Steel; Trade - Drywall / Interiors; Trade - Roofing; Trade - Glazing; Trade - Sitework / Civil; Trade - Painting / Finishes; Trade - Other
- **Supply side:** Supplier / Manufacturer; Distributor; Equipment Rental
- **Consumers:** Homeowner

## Logos

Each company shows a logo in the directory and on its profile, with an initials tile when none was found. Logos live in [`docs/logos/`](docs/logos/) as 128x128 WebP files named by company slug, and [`docs/logos/manifest.json`](docs/logos/manifest.json) lists the ones that exist. [`docs/logos/SOURCES.csv`](docs/logos/SOURCES.csv) records where each one came from. They are fetched from the company's own website and belong to their owners; they are not covered by the data licence below.

Investors work the same way: websites, types and headquarters are in [`docs/investors.json`](docs/investors.json), logos in `docs/logos/investors/`, and the script takes `--investors`. Different spellings of one investor are joined in [`docs/investors.js`](docs/investors.js). The date at the bottom of each page is the newest `date_added`, or `DATA_UPDATED` in that file when existing entries were corrected later. An entry with `"listed": true` is an active construction or property investor with no round in the data yet.

Investor types, headquarters and the extra entries were checked against each investor's own website, LinkedIn page or press releases. The [AEC Tech Jobs list of construction tech investors](https://aectechjobs.com/contech-venture-capital) was the starting point.

To add logos for new companies, run `python3 -I scripts/fetch_logos.py . /tmp/logo-work` (macOS, needs `sips` and `cwebp`). Add a company's slug to `scripts/logo_exclude.txt` if a wrong logo keeps coming back. To use a logo file you have (for example one a company sends), run the same script with `--import slug=/path/to/file`; a flat background is turned white and the logo is cropped and centred to the standard.

## License

Data is released under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Please credit "ConTech Landscape" with a link to this repo.

---
Created and managed by [Vishesh Vikram Singh](https://www.visheshvs.com/about).
