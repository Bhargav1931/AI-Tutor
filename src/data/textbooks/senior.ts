import type { TextbookChapter } from '@/types';

const CREATED = '2026-06-01T00:00:00.000Z';

export const SENIOR_CHAPTERS: TextbookChapter[] = [
  // ===================== CLASS 11 =====================
  {
    id: 'c11-phy-1',
    standard: 11,
    subjectSlug: 'physics',
    chapterNumber: 6,
    title: 'Work, Energy and Power',
    bookTitle: 'Physics Part I · Class 11 NCERT',
    summary: 'Derive the Work-Energy Theorem, conservative vs non-conservative forces, mechanical energy conservation, and power.',
    estimatedMinutes: 13,
    pageRange: 'pp. 114–130',
    difficulty: 'Deep Dive',
    tags: ['work', 'energy', 'power', 'kinetic energy', 'potential energy', 'conservation', 'work energy theorem', 'joule', 'watt'],
    source: 'curated',
    createdAt: CREATED,
    sections: [
      {
        id: 'c11-phy-1-s1',
        heading: 'Work-Energy Theorem & Conservation of Mechanical Energy',
        page: 116,
        content:
          'In physics, work done by a constant force F producing displacement d is the scalar (dot) product W = F · d = Fd cos θ (SI unit: Joule, J). For a variable force, W = ∫ F(x) dx, geometrically equal to the area under the F–x graph. Notice that when θ = 90° (such as centripetal force or a porter walking horizontally carrying a suitcase), W = 0! The Work-Energy Theorem states that the net work done by all forces acting on a particle equals the change in its kinetic energy: W_net = ΔK = ½mv² − ½mu². For conservative forces (gravity, ideal spring), work is path-independent and W_c = −ΔU, giving conservation of total mechanical energy: K + U = constant.',
        keyPoints: [
          'Work is positive (0° ≤ θ < 90°), zero (θ = 90°), or negative (90° < θ ≤ 180°, e.g., kinetic friction).',
          'Work-Energy Theorem: W_net = ΔK = K_f − K_i (holds for both constant and variable forces!).',
          'Mechanical energy E = K + U stays constant when only conservative forces do work.',
          'Instantaneous power P = dW/dt = F · v (SI unit: Watt = J/s; 1 hp = 746 W).',
        ],
        formulas: [
          'W = F · d = Fd cos θ   |   W = ∫ F(x) dx',
          'W_net = ΔK = ½mv² − ½mu²',
          'U_gravity = mgh   |   U_spring = ½kx²',
          'K_i + U_i = K_f + U_f   |   P = F · v',
        ],
        keyTerms: [
          { term: 'Conservative force', definition: 'A force whose work depends solely on initial and final positions, independent of path (zero over a closed loop).' },
          { term: 'Work-Energy Theorem', definition: 'Net work performed on a body equals the exact change in its kinetic energy.' },
        ],
      },
    ],
  },
  {
    id: 'c11-chem-1',
    standard: 11,
    subjectSlug: 'chemistry',
    chapterNumber: 2,
    title: 'Structure of the Atom',
    bookTitle: 'Chemistry Part I · Class 11 NCERT',
    summary: 'Progress from Bohr’s quantized orbits to de Broglie matter waves, Heisenberg uncertainty, and quantum numbers.',
    estimatedMinutes: 13,
    pageRange: 'pp. 44–62',
    difficulty: 'Deep Dive',
    tags: ['atom', 'bohr', 'quantum numbers', 'orbital', 'heisenberg', 'de broglie', 'electron', 'aufbau', 'pauli', 'hund'],
    source: 'curated',
    createdAt: CREATED,
    sections: [
      {
        id: 'c11-chem-1-s1',
        heading: 'Bohr Model, Quantum Numbers & Orbital Filling',
        page: 46,
        content:
          'Niels Bohr explained hydrogen’s discrete line spectrum by postulating quantized circular orbits where an electron’s angular momentum is mvr = nh / (2π), and energy of the nth orbit is E_n = −13.6 / n² eV. However, Bohr failed for multi-electron atoms and violated quantum wave mechanics. Louis de Broglie proposed wave-particle duality (λ = h / mv), and Heisenberg’s Uncertainty Principle showed Δx · Δp ≥ h / (4π) — making exact classical orbits impossible. In the quantum mechanical model, electrons occupy probability regions called orbitals indexed by four quantum numbers: principal (n, shell/energy), azimuthal (l, shape: s, p, d, f), magnetic (m_l, orientation), and spin (m_s = ±½).',
        keyPoints: [
          'Bohr angular momentum: mvr = nh / (2π); hydrogen energy E_n = −13.6/n² eV.',
          'Heisenberg: simultaneous exact measurement of position and momentum is fundamentally forbidden (Δx·Δp ≥ ℏ/2).',
          'Filling rules: Aufbau (lowest n+l first), Pauli Exclusion (no two electrons share all 4 quantum numbers), Hund’s Rule (maximize parallel spins in degenerate orbitals).',
        ],
        formulas: [
          'E = hν = hc / λ   |   λ = h / (mv)',
          'mvr = nh / (2π)   |   E_n = −13.6 Z² / n² eV',
          'Δx · Δp ≥ h / (4π)',
        ],
        keyTerms: [
          { term: 'Orbital', definition: 'A three-dimensional region around the nucleus where the probability of finding an electron (|ψ|²) is maximum.' },
          { term: 'Pauli Exclusion Principle', definition: 'No two electrons in an atom can have the identical set of all four quantum numbers.' },
        ],
      },
    ],
  },
  {
    id: 'c11-bio-1',
    standard: 11,
    subjectSlug: 'biology',
    chapterNumber: 13,
    title: 'Photosynthesis in Higher Plants',
    bookTitle: 'Biology · Class 11 NCERT',
    summary: 'Dissect the chloroplast’s light reactions (PS II, PS I, Z-scheme, chemiosmosis) and the Calvin (C₃) cycle.',
    estimatedMinutes: 14,
    pageRange: 'pp. 206–222',
    difficulty: 'Deep Dive',
    tags: ['photosynthesis', 'calvin cycle', 'rubisco', 'thylakoid', 'stroma', 'chloroplast', 'atp', 'nadph', 'light reaction', 'c3', 'c4', 'chemiosmosis'],
    source: 'curated',
    createdAt: CREATED,
    sections: [
      {
        id: 'c11-bio-1-s1',
        heading: 'Light Reactions (Thylakoid) & Calvin Cycle (Stroma)',
        page: 210,
        content:
          'Inside the chloroplast, photosynthesis splits spatially into two coupled phases. The light-dependent reactions occur on the thylakoid membranes (grana): Photosystem II (P680) absorbs photons, strips electrons from H₂O (photolysis: 2H₂O → 4H⁺ + O₂ + 4e⁻), and shuttles them along the electron transport chain to Photosystem I (P700) in the non-cyclic Z-scheme, synthesizing NADPH + H⁺. Meanwhile, the proton gradient built across the thylakoid lumen drives ATP synthase via chemiosmosis (photophosphorylation). Next, the ATP and NADPH fuel the biosynthetic (Calvin / C₃) cycle inside the stroma via three stages: (1) Carboxylation of 5C RuBP by the enzyme RuBisCO (forming two 3C 3-PGA molecules); (2) Reduction to triose phosphate; and (3) Regeneration of RuBP. Synthesizing 1 glucose molecule demands 6 CO₂, 18 ATP, and 12 NADPH.',
        keyPoints: [
          'Light reaction site: thylakoid membrane → outputs ATP, NADPH, and O₂ (from H₂O splitting, NOT CO₂!).',
          'Calvin cycle site: stroma → enzyme RuBisCO fixes CO₂ into 3-PGA (carboxylation, reduction, regeneration).',
          'Energy ledger per 1 glucose: 6 CO₂ + 18 ATP + 12 NADPH.',
          'C₄ plants (maize, sugarcane) have Kranz anatomy separating initial CO₂ fixation from RuBisCO to suppress photorespiration.',
        ],
        formulas: [
          '2H₂O → 4H⁺ + O₂ + 4e⁻  (Photolysis at PS II)',
          '6CO₂ + 18ATP + 12NADPH → C₆H₁₂O₆ + 18ADP + 18Pᵢ + 12NADP⁺',
        ],
        diagram: {
          title: 'Two Coupled Phases of Photosynthesis',
          layout: 'cycle',
          nodes: [
            { id: 'lr', label: 'Light Reactions', sublabel: 'Thylakoid: PS II → PS I', role: 'input' },
            { id: 'eng', label: 'ATP & NADPH', sublabel: 'Assimilatory power', role: 'core' },
            { id: 'cc', label: 'Calvin Cycle (C₃)', sublabel: 'Stroma: RuBisCO fixes CO₂', role: 'outcome' },
            { id: 'rec', label: 'ADP + NADP⁺', sublabel: 'Recycled back to grana', role: 'secondary' },
          ],
          edges: [
            { from: 'lr', to: 'eng', label: 'generates (+ O₂)' },
            { from: 'eng', to: 'cc', label: 'drives reduction' },
            { from: 'cc', to: 'rec', label: 'outputs glucose' },
            { from: 'rec', to: 'lr', label: 'recharged' },
          ],
          caption: 'The light reactions charge the molecular batteries (ATP/NADPH) that the Calvin cycle spends to build glucose.',
        },
        keyTerms: [
          { term: 'RuBisCO', definition: 'RuBP carboxylase-oxygenase — the most abundant enzyme on Earth, catalyzing CO₂ fixation in the Calvin cycle.' },
          { term: 'Chemiosmosis', definition: 'ATP synthesis driven by the flow of protons (H⁺) down an electrochemical gradient through ATP synthase.' },
        ],
      },
    ],
  },
  {
    id: 'c11-math-1',
    standard: 11,
    subjectSlug: 'mathematics',
    chapterNumber: 13,
    title: 'Limits and Derivatives',
    bookTitle: 'Mathematics · Class 11 NCERT',
    summary: 'Grasp instantaneous rate of change, formal limits, first-principles differentiation, and product/quotient rules.',
    estimatedMinutes: 12,
    pageRange: 'pp. 281–312',
    difficulty: 'Deep Dive',
    tags: ['limits', 'derivatives', 'calculus', 'differentiation', 'slope', 'tangent', 'rate of change'],
    source: 'curated',
    createdAt: CREATED,
    sections: [
      {
        id: 'c11-math-1-s1',
        heading: 'Limits & Derivative from First Principles',
        page: 298,
        content:
          'A limit lim(x→a) f(x) = L asks what value f(x) approaches as x gets arbitrarily close to a (from both left and right) — without necessarily evaluating f(a) itself. This resolves 0/0 indeterminate forms, unlocking calculus. The derivative f′(x) measures the instantaneous rate of change of f(x) — geometrically, the slope of the tangent line to the curve y = f(x) at x — defined by first principles as f′(x) = lim(h→0) [f(x + h) − f(x)] / h. Standard rules follow directly, including the power rule d/dx (xⁿ) = n xⁿ⁻¹, product rule (uv)′ = u′v + uv′, and quotient rule (u/v)′ = (u′v − uv′)/v².',
        keyPoints: [
          'A limit exists iff Left-Hand Limit (LHL) = Right-Hand Limit (RHL) and both are finite.',
          'Important trig limit: lim(x→0) (sin x / x) = 1 (x in radians).',
          'Geometrically, f′(x) is the slope of the tangent; physically, dx/dt is instantaneous velocity.',
        ],
        formulas: [
          'f′(x) = lim(h→0) [f(x + h) − f(x)] / h',
          'd/dx (xⁿ) = n xⁿ⁻¹   |   d/dx (sin x) = cos x   |   d/dx (cos x) = −sin x',
          '(uv)′ = u′v + uv′   |   (u/v)′ = (u′v − uv′) / v²',
        ],
        keyTerms: [
          { term: 'Derivative', definition: 'The instantaneous rate of change of a function, equal to the slope of its tangent line.' },
          { term: 'Indeterminate form', definition: 'An expression like 0/0 whose limit cannot be read off by direct substitution.' },
        ],
      },
    ],
  },

  // ===================== CLASS 12 =====================
  {
    id: 'c12-phy-1',
    standard: 12,
    subjectSlug: 'physics',
    chapterNumber: 3,
    title: 'Current Electricity & Kirchhoff’s Laws',
    bookTitle: 'Physics Part I · Class 12 NCERT',
    summary: 'Connect drift velocity to Ohm’s law, analyze EMF and internal resistance, and solve multi-loop networks with Kirchhoff’s rules.',
    estimatedMinutes: 14,
    pageRange: 'pp. 93–122',
    difficulty: 'Deep Dive',
    tags: ['current electricity', 'kirchhoff', 'drift velocity', 'emf', 'internal resistance', 'wheatstone bridge', 'ohms law'],
    source: 'curated',
    createdAt: CREATED,
    sections: [
      {
        id: 'c12-phy-1-s1',
        heading: 'Drift Velocity & Kirchhoff’s Two Rules',
        page: 115,
        content:
          'When an electric field E is applied across a conductor, free electrons undergo a tiny net drift velocity v_d = −(eEτ)/m opposite to E (typically ~10⁻⁴ m/s, even though the electric field propagates near light speed!). This yields I = n e A v_d and the microscopic Ohm’s law j = σE. For a real cell of emf ε and internal resistance r delivering current I, terminal voltage drops to V = ε − Ir. To solve complex multi-loop circuits beyond simple series/parallel reduction, apply Kirchhoff’s two rules: (1) Junction Rule (KCL): at any node, ΣI_in = ΣI_out (follows from conservation of charge). (2) Loop Rule (KVL): around any closed loop, the algebraic sum of potential changes ΣΔV = 0 (follows from conservation of energy).',
        keyPoints: [
          'KCL (Junction Rule) expresses conservation of electric charge.',
          'KVL (Loop Rule) expresses conservation of energy (conservative electrostatic field).',
          'Terminal potential V = ε − Ir during discharging; V = ε + Ir during charging.',
          'Balanced Wheatstone bridge: R₁ / R₂ = R₃ / R₄ (zero current through galvanometer).',
        ],
        formulas: [
          'I = n e A v_d   |   v_d = eEτ / m',
          'V = ε − Ir   |   j = σE',
          'KCL: ΣI = 0 (at junction)   |   KVL: ΣΔV = 0 (closed loop)',
        ],
        keyTerms: [
          { term: 'Drift velocity', definition: 'Average velocity gained by free electrons in a conductor opposite to an applied electric field.' },
          { term: 'Electromotive force (EMF)', definition: 'Potential difference between a cell’s terminals in an open circuit (when zero current flows).' },
        ],
      },
    ],
  },
  {
    id: 'c12-chem-1',
    standard: 12,
    subjectSlug: 'chemistry',
    chapterNumber: 2,
    title: 'Solutions & Colligative Properties',
    bookTitle: 'Chemistry Part I · Class 12 NCERT',
    summary: 'Master molarity, molality, Raoult’s law, and the four colligative properties plus the van’t Hoff factor.',
    estimatedMinutes: 12,
    pageRange: 'pp. 35–58',
    difficulty: 'Deep Dive',
    tags: ['solutions', 'molarity', 'molality', 'raoult', 'colligative', 'osmotic pressure', 'vant hoff', 'boiling point'],
    source: 'curated',
    createdAt: CREATED,
    sections: [
      {
        id: 'c12-chem-1-s1',
        heading: 'Raoult’s Law & Four Colligative Properties',
        page: 43,
        content:
          'Unlike molarity (mol/L of solution, which varies with temperature), molality m (mol solute / kg solvent) and mole fraction χ are temperature-independent. Raoult’s law states that for a solution of volatile liquids, each component’s partial vapour pressure is proportional to its mole fraction: p₁ = p₁° χ₁. Colligative properties depend SOLELY on the number of solute particles relative to total particles — NOT on the chemical identity of the solute! The four colligative properties are: (1) Relative lowering of vapour pressure (Δp/p° = χ₂); (2) Elevation of boiling point (ΔT_b = i K_b m); (3) Depression of freezing point (ΔT_f = i K_f m — why salt melts icy roads!); and (4) Osmotic pressure (π = i CRT). Here i is the van’t Hoff factor accounting for dissociation (e.g., i ≈ 2 for NaCl) or association.',
        keyPoints: [
          'Molality and mole fraction are temperature-independent; molarity changes with thermal expansion.',
          'Colligative properties depend only on particle count, scaled by van’t Hoff factor i.',
          'Osmotic pressure π = CRT is preferred for determining molar masses of proteins and polymers.',
        ],
        formulas: [
          'p₁ = p₁° χ₁   (Raoult’s Law)',
          'ΔT_b = i K_b m   |   ΔT_f = i K_f m',
          'π = i C R T   (Osmotic pressure)',
        ],
        keyTerms: [
          { term: 'Colligative property', definition: 'A solution property depending exclusively on solute particle concentration, not solute identity.' },
          { term: 'Osmosis', definition: 'Net spontaneous flow of solvent through a semipermeable membrane from dilute to concentrated solution.' },
        ],
      },
    ],
  },
  {
    id: 'c12-bio-1',
    standard: 12,
    subjectSlug: 'biology',
    chapterNumber: 6,
    title: 'Molecular Basis of Inheritance: DNA',
    bookTitle: 'Biology · Class 12 NCERT',
    summary: 'Decode Watson & Crick’s double helix, semiconservative replication, transcription, translation, and the central dogma.',
    estimatedMinutes: 14,
    pageRange: 'pp. 95–116',
    difficulty: 'Deep Dive',
    tags: ['dna', 'rna', 'double helix', 'replication', 'transcription', 'translation', 'central dogma', 'codon', 'genetics', 'watson crick'],
    source: 'curated',
    createdAt: CREATED,
    sections: [
      {
        id: 'c12-bio-1-s1',
        heading: 'DNA Structure & the Central Dogma',
        page: 97,
        content:
          'DNA (deoxyribonucleic acid) is a long polymer of nucleotides, each containing a deoxyribose sugar, a phosphate group, and a nitrogenous base: purines Adenine (A) and Guanine (G), or pyrimidines Cytosine (C) and Thymine (T). In 1953, Watson and Crick (building on Rosalind Franklin’s X-ray diffraction and Chargaff’s rules) revealed DNA as an antiparallel double helix (5′→3′ paired with 3′→5′) where A pairs with T via 2 hydrogen bonds and G pairs with C via 3 hydrogen bonds. DNA replicates semiconservatively (each daughter helix keeps one parental strand and builds one new strand via DNA polymerase strictly in the 5′→3′ direction). Crick’s Central Dogma traces genetic information flow: DNA —(transcription)→ mRNA —(translation at ribosomes)→ Protein.',
        keyPoints: [
          'Chargaff’s rule: [A] = [T] and [G] = [C]; A=T (2 H-bonds), G≡C (3 H-bonds).',
          'Replication is semiconservative (proven by Meselson & Stahl using ¹⁵N/¹⁴N).',
          'DNA polymerase synthesizes only 5′→3′ → continuous leading strand, discontinuous Okazaki fragments on lagging strand.',
          'Genetic code is triplet (64 codons), degenerate, commaless, and nearly universal (AUG = start/Met).',
        ],
        formulas: ['Central Dogma: DNA —(Replication)→ DNA —(Transcription)→ mRNA —(Translation)→ Polypeptide'],
        diagram: {
          title: 'Central Dogma of Molecular Biology',
          layout: 'flow',
          nodes: [
            { id: 'dna', label: 'DNA Double Helix', sublabel: 'Master blueprint (nucleus)', role: 'core' },
            { id: 'mrna', label: 'mRNA Transcript', sublabel: 'RNA polymerase (U replaces T)', role: 'primary' },
            { id: 'rib', label: 'Ribosome + tRNA', sublabel: 'Reads 3-base codons', role: 'secondary' },
            { id: 'prot', label: 'Protein', sublabel: 'Folded amino acid chain', role: 'outcome' },
          ],
          edges: [
            { from: 'dna', to: 'mrna', label: 'transcription' },
            { from: 'mrna', to: 'rib', label: 'exits to cytoplasm' },
            { from: 'rib', to: 'prot', label: 'translation' },
          ],
          caption: 'Genetic instructions move from archived DNA to working mRNA copies to functional proteins.',
        },
        keyTerms: [
          { term: 'Semiconservative replication', definition: 'DNA copying in which each new double helix retains one original strand and one newly synthesized strand.' },
          { term: 'Transcription', definition: 'Copying genetic information from a single strand of DNA into complementary RNA.' },
          { term: 'Codon', definition: 'A triplet of three mRNA bases specifying one amino acid (or a stop signal).' },
        ],
      },
    ],
  },
  {
    id: 'c12-math-1',
    standard: 12,
    subjectSlug: 'mathematics',
    chapterNumber: 7,
    title: 'Integrals & Fundamental Theorem of Calculus',
    bookTitle: 'Mathematics Part II · Class 12 NCERT',
    summary: 'Connect antiderivatives to accumulated area under a curve via substitution, by parts, and definite integrals.',
    estimatedMinutes: 13,
    pageRange: 'pp. 287–336',
    difficulty: 'Deep Dive',
    tags: ['integrals', 'integration', 'calculus', 'antiderivative', 'area', 'fundamental theorem', 'definite integral'],
    source: 'curated',
    createdAt: CREATED,
    sections: [
      {
        id: 'c12-math-1-s1',
        heading: 'Indefinite & Definite Integrals',
        page: 288,
        content:
          'Integration is the inverse operation of differentiation (finding antiderivatives) and, geometrically, the exact way to sum infinitely many infinitesimally thin rectangles to find the area under a curve y = f(x). An indefinite integral ∫ f(x) dx = F(x) + C includes an arbitrary constant C because the derivative of any constant is zero. The Fundamental Theorem of Calculus bridges antiderivatives and signed area: ∫ₐᵇ f(x) dx = F(b) − F(a), where F′(x) = f(x). Essential techniques include substitution (reversing the chain rule), partial fractions, and integration by parts: ∫ u v dx = u ∫ v dx − ∫ [u′ ∫ v dx] dx (remember LIATE priority for choosing u).',
        keyPoints: [
          'Always include + C in indefinite integrals; C cancels out in definite integrals.',
          '∫ xⁿ dx = xⁿ⁺¹ / (n + 1) + C for n ≠ −1; for n = −1, ∫ (1/x) dx = ln|x| + C.',
          'Fundamental Theorem: ∫ₐᵇ f(x) dx = F(b) − F(a).',
          'Useful symmetry: for an even function on [−a, a], integral = 2∫₀ᵃ; for an odd function, integral = 0.',
        ],
        formulas: [
          '∫ xⁿ dx = xⁿ⁺¹ / (n + 1) + C   (n ≠ −1)',
          '∫ₐᵇ f(x) dx = F(b) − F(a)   (FTC)',
          '∫ u v dx = u ∫ v dx − ∫ (du/dx · ∫ v dx) dx',
        ],
        keyTerms: [
          { term: 'Antiderivative', definition: 'A function F(x) whose derivative equals the given function f(x).' },
          { term: 'Definite integral', definition: 'The signed accumulated area under a curve between fixed limits a and b.' },
        ],
      },
    ],
  },
];
