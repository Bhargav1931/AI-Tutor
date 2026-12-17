import type { KeyTerm, WorkedExample } from '@/types';

/**
 * 100% original, concise, student-friendly concept seeds for high-demand NCERT
 * chapters across Classes 6–12 (NO copyrighted NCERT verbatim text).
 *
 * Every chapter in the catalog (all 1,196) also supports:
 * - Instant interactive roadmap/flashcard/recall/video/notes views (zero API key)
 * - 1-click AI-generated deep study packs (via Gemini, Groq, OpenAI, Claude,
 *   OpenRouter, or Ollama) cached in PostgreSQL (`ncert_chapters.study_pack`)
 * - 1-click official NCERT PDF import for full-text page citations
 */
export interface StudySeed {
  overview: string;
  goals: string[];
  sections: Array<{
    heading: string;
    body: string;
    points: string[];
  }>;
  terms: KeyTerm[];
  formulas?: string[];
  example?: WorkedExample;
  quiz: Array<{
    q: string;
    opts: [string, string, string, string];
    ans: 0 | 1 | 2 | 3;
    why: string;
  }>;
  cards?: Array<{ front: string; back: string; hint?: string }>;
}

export const NCERT_STUDY_SEEDS: Record<string, StudySeed> = {
  // ===== CLASS 10 SCIENCE =====
  'ncert-jesc1-ch01': {
    overview:
      'Explores how substances rearrange atoms to form new products, how balanced chemical equations conserve mass, and how to classify combination, decomposition, displacement, double displacement, and redox reactions.',
    goals: [
      'Write and balance skeletal chemical equations using the law of conservation of mass',
      'Identify the five major types of chemical reactions',
      'Spot oxidation and reduction (redox), corrosion, and rancidity in everyday life',
    ],
    sections: [
      {
        heading: 'Balancing Chemical Equations',
        body: 'In a chemical change, atoms are neither created nor destroyed—they only change partners. Balancing adjusts coefficients in front of formulas (never subscripts inside a formula) until each element has the same atom count on both sides.',
        points: [
          'Always change stoichiometric coefficients, not chemical subscripts.',
          'Start balancing the compound with the largest number of atoms.',
          'Physical states (s), (l), (g), and (aq) clarify reaction conditions.',
        ],
      },
      {
        heading: 'Types of Reactions & Redox',
        body: 'Reactions fall into recognizable patterns: combination merges reactants into one product, decomposition splits one reactant using heat/light/electricity, displacement swaps a more reactive element in, and double displacement exchanges ions (often forming a precipitate). In redox reactions, oxidation (gain of oxygen or loss of hydrogen/electrons) and reduction (loss of oxygen or gain of hydrogen/electrons) occur simultaneously.',
        points: [
          'Exothermic reactions release heat; endothermic reactions absorb heat.',
          'Rusting of iron is slow oxidation (corrosion) prevented by painting or galvanising.',
          'Rancidity of oily foods is slowed by antioxidants, refrigeration, or flushing packs with nitrogen.',
        ],
      },
    ],
    terms: [
      { term: 'Balanced Equation', definition: 'An equation with equal numbers of atoms of each element on the reactant and product sides.' },
      { term: 'Precipitate', definition: 'An insoluble solid that separates out of a solution during a double displacement reaction.' },
      { term: 'Oxidation', definition: 'Gain of oxygen, loss of hydrogen, or loss of electrons by a substance.' },
      { term: 'Reduction', definition: 'Loss of oxygen, gain of hydrogen, or gain of electrons by a substance.' },
      { term: 'Rancidity', definition: 'Aerial oxidation of fats and oils causing unpleasant smell and taste.' },
    ],
    formulas: [
      '2Mg(s) + O₂(g) → 2MgO(s)  (Combination)',
      'CaCO₃(s) —heat→ CaO(s) + CO₂(g)  (Thermal decomposition)',
      '3Fe(s) + 4H₂O(g) → Fe₃O₄(s) + 4H₂(g)',
    ],
    example: {
      title: 'Balancing Iron + Steam',
      problem: 'Balance: Fe + H₂O → Fe₃O₄ + H₂',
      solutionSteps: [
        'Start with Fe₃O₄ (most atoms): put 4 before H₂O to balance the 4 oxygen atoms.',
        'Balance hydrogen: 4 H₂O has 8 H atoms, so put 4 before H₂.',
        'Balance iron: put 3 before Fe.',
      ],
      answer: '3Fe + 4H₂O → Fe₃O₄ + 4H₂',
    },
    quiz: [
      {
        q: 'Which reaction splits a single compound into two or more simpler substances using energy?',
        opts: ['Combination', 'Decomposition', 'Displacement', 'Neutralisation'],
        ans: 1,
        why: 'Decomposition breaks one reactant into simpler products using heat, light, or electricity.',
      },
      {
        q: 'Why are potato chip bags flushed with nitrogen gas?',
        opts: ['To add salt', 'To prevent oxidation and rancidity', 'To cool the chips', 'To speed up decomposition'],
        ans: 1,
        why: 'Nitrogen is unreactive and displaces oxygen, preventing fats and oils from oxidising.',
      },
      {
        q: 'In CuO + H₂ → Cu + H₂O, which substance is reduced?',
        opts: ['H₂', 'H₂O', 'CuO', 'None'],
        ans: 2,
        why: 'CuO loses oxygen to become Cu, so CuO is reduced while H₂ is oxidised.',
      },
    ],
  },
  'ncert-jesc1-ch02': {
    overview:
      'Compares the properties of acids, bases, and salts, introduces the pH scale (0–14) and indicators, and explains everyday chemicals such as baking soda, washing soda, bleaching powder, and plaster of Paris.',
    goals: [
      'Distinguish acids and bases using litmus, phenolphthalein, methyl orange, and pH',
      'Predict products of acid-metal, acid-carbonate, and neutralisation reactions',
      'Connect pH to digestion, tooth decay, soil health, and common industrial salts',
    ],
    sections: [
      {
        heading: 'Acids, Bases & Indicators',
        body: 'Acids produce H⁺(aq) (hydronium) ions in water and turn blue litmus red. Bases produce OH⁻(aq) ions and turn red litmus blue; water-soluble bases are called alkalis. When an acid reacts with a base, they neutralise each other to yield a salt and water.',
        points: [
          'Always dilute a concentrated acid by adding acid slowly into water—never water into acid.',
          'Acid + Metal → Salt + Hydrogen gas (burns with a pop sound).',
          'Acid + Metal carbonate → Salt + CO₂ + Water (CO₂ turns lime water milky).',
        ],
      },
      {
        heading: 'The pH Scale & Family of Salts',
        body: 'The pH scale measures hydrogen ion concentration from 0 (strongly acidic) through 7 (neutral) to 14 (strongly alkaline). Tooth enamel starts corroding below pH 5.5, while antacids (mild bases like milk of magnesia) relieve excess stomach acid.',
        points: [
          'Lower pH = higher H⁺ concentration; higher pH = higher OH⁻ concentration.',
          'Common salt (NaCl) is the raw material for NaOH (chlor-alkali), baking soda, and washing soda.',
          'Water of crystallisation gives salts like CuSO₄·5H₂O (blue) their crystal shape and colour.',
        ],
      },
    ],
    terms: [
      { term: 'Alkali', definition: 'A base that dissolves readily in water (e.g., NaOH, KOH).' },
      { term: 'Neutralisation', definition: 'Reaction between an acid and a base forming a salt and water.' },
      { term: 'pH Scale', definition: 'A 0–14 scale quantifying the acidity or alkalinity of an aqueous solution.' },
      { term: 'Water of Crystallisation', definition: 'Fixed number of water molecules chemically bound inside one formula unit of a salt.' },
    ],
    formulas: [
      'Acid + Base → Salt + H₂O',
      'NaHCO₃ (Baking soda)  |  Na₂CO₃·10H₂O (Washing soda)',
      'CaOCl₂ (Bleaching powder)  |  CaSO₄·½H₂O (Plaster of Paris)',
    ],
    quiz: [
      {
        q: 'A solution turns red litmus blue. Its pH is most likely:',
        opts: ['1', '4', '5', '10'],
        ans: 3,
        why: 'Turning red litmus blue indicates a basic solution, which has pH greater than 7.',
      },
      {
        q: 'Which gas is evolved when dilute HCl reacts with sodium bicarbonate?',
        opts: ['Hydrogen', 'Oxygen', 'Carbon dioxide', 'Chlorine'],
        ans: 2,
        why: 'Acids react with metal hydrogencarbonates to produce salt, water, and CO₂.',
      },
      {
        q: 'What is the chemical formula of Plaster of Paris?',
        opts: ['CaSO₄·2H₂O', 'CaSO₄·½H₂O', 'CaCO₃', 'CaOCl₂'],
        ans: 1,
        why: 'Plaster of Paris is calcium sulphate hemihydrate (CaSO₄·½H₂O), formed by heating gypsum.',
      },
    ],
  },
  'ncert-jesc1-ch03': {
    overview:
      'Contrasts physical and chemical behaviour of metals and non-metals, applies the reactivity series to extraction (metallurgy), explains ionic bonding, and covers corrosion and alloys.',
    goals: [
      'Compare malleability, ductility, conductivity, and oxide nature of metals vs non-metals',
      'Use the reactivity series to pick reduction methods (electrolysis, roasting, calcination)',
      'Explain ionic compound formation and why alloys improve durability',
    ],
    sections: [
      {
        heading: 'Properties & Reactivity Series',
        body: 'Metals are generally lustrous, malleable, ductile, sonorous conductors forming basic oxides (some, like Al₂O₃ and ZnO, are amphoteric). Non-metals form acidic or neutral oxides. The reactivity series ranks metals from K and Na (react violently with cold water) down to Au and Pt (found native).',
        points: [
          'Amphoteric oxides react with both acids and bases to yield salt and water.',
          'Exceptions: mercury is liquid at room temperature; graphite conducts electricity; iodine is lustrous.',
          'A more reactive metal displaces a less reactive metal from its salt solution.',
        ],
      },
      {
        heading: 'Ionic Bonds & Metal Extraction',
        body: 'Metals lose valence electrons to form cations; non-metals gain electrons to form anions. Strong electrostatic attraction creates ionic solids with high melting points that conduct electricity only when molten or dissolved. High-reactivity ores are reduced by electrolysis; middle-reactivity sulphide/carbonate ores use roasting/calcination followed by carbon reduction.',
        points: [
          'Roasting heats sulphide ores in excess air; calcination heats carbonate ores in limited air.',
          'Alloying mixes a metal with other metals/non-metals (e.g., brass = Cu+Zn, solder = Pb+Sn).',
        ],
      },
    ],
    terms: [
      { term: 'Amphoteric Oxide', definition: 'Metal oxide such as Al₂O₃ or ZnO that shows both acidic and basic behaviour.' },
      { term: 'Ionic Bond', definition: 'Electrostatic attraction between oppositely charged ions formed by electron transfer.' },
      { term: 'Roasting', definition: 'Heating a sulphide ore strongly in the presence of excess air to convert it to an oxide.' },
      { term: 'Calcination', definition: 'Heating a carbonate ore strongly in limited air to convert it to an oxide.' },
      { term: 'Alloy', definition: 'Homogeneous mixture of two or more metals, or a metal and a non-metal.' },
    ],
    quiz: [
      {
        q: 'Which pair shows amphoteric behaviour?',
        opts: ['Na₂O and K₂O', 'Al₂O₃ and ZnO', 'CO₂ and SO₂', 'CaO and MgO'],
        ans: 1,
        why: 'Aluminium oxide and zinc oxide react with both acids and bases.',
      },
      {
        q: 'Which method converts a carbonate ore into its oxide?',
        opts: ['Electrolysis', 'Roasting', 'Calcination', 'Galvanisation'],
        ans: 2,
        why: 'Calcination heats carbonate ores strongly in limited air, driving off CO₂.',
      },
      {
        q: 'Ionic compounds conduct electricity when:',
        opts: ['Dry and solid', 'Molten or in aqueous solution', 'Frozen at 0°C', 'Mixed with dry sand'],
        ans: 1,
        why: 'Ions are locked in the solid crystal and become free to move only when molten or dissolved.',
      },
    ],
  },
  'ncert-jesc1-ch04': {
    overview:
      'Explains why carbon forms millions of covalent compounds via tetravalency and catenation, covers homologous series and IUPAC naming, ethanol & ethanoic acid, and cleansing action of soaps.',
    goals: [
      'Explain catenation, tetravalency, and single/double/triple covalent bonds',
      'Classify alkanes, alkenes, alkynes, functional groups, and homologous series',
      'Compare ethanol, ethanoic acid, soaps, and detergents (micelle formation)',
    ],
    sections: [
      {
        heading: 'Covalent Bonding & Versatile Carbon',
        body: 'With 4 valence electrons, carbon shares electrons rather than gaining or losing 4. Catenation (self-linking into chains, branches, and rings) plus small atomic size allows strong covalent bonds with H, O, N, S, and halogens. Diamond, graphite, and fullerenes are carbon allotropes.',
        points: [
          'Saturated hydrocarbons (alkanes) have only single C–C bonds; alkenes (=) and alkynes (≡) are unsaturated.',
          'Consecutive members of a homologous series differ by a –CH₂– unit (14 u).',
        ],
      },
      {
        heading: 'Key Carbon Compounds & Soaps',
        body: 'Ethanol (C₂H₅OH) oxidises to ethanoic acid (CH₃COOH) with alkaline KMnO₄ or acidified K₂Cr₂O₇. Ethanol + ethanoic acid yields a sweet-smelling ester. Soaps form spherical micelles whose hydrophobic tails trap grease while hydrophilic heads stay in water.',
        points: [
          'Hard water (Ca²⁺/Mg²⁺) forms insoluble scum with soap; detergents keep cleaning effectively.',
          'Hydrogenation adds H₂ across unsaturated vegetable oils using a Ni/Pd catalyst.',
        ],
      },
    ],
    terms: [
      { term: 'Catenation', definition: 'Self-linking property of carbon atoms to form long chains, branches, or rings.' },
      { term: 'Homologous Series', definition: 'Family of organic compounds with the same functional group where successive members differ by –CH₂–.' },
      { term: 'Esterification', definition: 'Acid-catalysed reaction between an alcohol and carboxylic acid to form a sweet-smelling ester.' },
      { term: 'Micelle', definition: 'Cluster of soap molecules with oily dirt trapped inside the hydrophobic core.' },
    ],
    formulas: [
      'Alkanes: CₙH₂ₙ₊₂  |  Alkenes: CₙH₂ₙ  |  Alkynes: CₙH₂ₙ₋₂',
      'CH₃COOH + C₂H₅OH —H⁺→ CH₃COOC₂H₅ + H₂O  (Esterification)',
    ],
    quiz: [
      {
        q: 'Successive members of a homologous series differ by which group?',
        opts: ['–CH₃', '–CH₂–', '–OH', '–COOH'],
        ans: 1,
        why: 'Each next member increases by one carbon and two hydrogens (–CH₂–, mass 14 u).',
      },
      {
        q: 'What is the general formula of alkenes?',
        opts: ['CₙH₂ₙ₊₂', 'CₙH₂ₙ', 'CₙH₂ₙ₋₂', 'CₙHₙ'],
        ans: 1,
        why: 'Alkenes contain one C=C double bond and follow CₙH₂ₙ.',
      },
      {
        q: 'Why do detergents work better than soap in hard water?',
        opts: ['They are acidic', 'They do not form insoluble scum with Ca²⁺/Mg²⁺', 'They contain no carbon', 'They evaporate faster'],
        ans: 1,
        why: 'Charged ends of detergents remain soluble even with calcium and magnesium ions.',
      },
    ],
  },
  'ncert-jesc1-ch06': {
    overview:
      'Covers how animals coordinate rapid responses through the nervous system (neurons, reflex arcs, human brain) and slower chemical messaging via endocrine hormones, alongside plant tropisms and phytohormones.',
    goals: [
      'Trace an impulse across a neuron, synapse, and reflex arc',
      'Match major human brain regions and endocrine glands to their functions',
      'Distinguish plant tropic movements and key plant hormones',
    ],
    sections: [
      {
        heading: 'Nervous System & Reflex Arc',
        body: 'Neurons carry electrical impulses from dendrites → cell body → axon → nerve ending, converting to chemical neurotransmitters across a synapse. Reflex actions bypass conscious brain thinking via a quick spinal cord arc to protect the body.',
        points: [
          'Fore-brain (cerebrum): thinking, memory, voluntary action. Cerebellum: posture & balance. Medulla: involuntary breathing/BP.',
          'Electrical impulses are fast and targeted, while hormones travel via blood to many target cells.',
        ],
      },
      {
        heading: 'Plant & Animal Hormones',
        body: 'Plants bend toward light (phototropism) as auxin accumulates on the shaded side and elongates those cells. In humans, feedback mechanisms regulate hormones such as insulin (pancreas), thyroxine (thyroid, needs iodine), adrenaline (adrenal, fight-or-flight), and growth hormone (pituitary).',
        points: [
          'Auxin (cell elongation), Gibberellin (stem growth), Cytokinin (cell division), Abscisic acid (inhibits growth).',
          'Deficiency of insulin raises blood sugar (diabetes); iodine deficiency causes goitre.',
        ],
      },
    ],
    terms: [
      { term: 'Synapse', definition: 'Microscopic gap between two neurons where an electrical signal converts into a chemical signal.' },
      { term: 'Reflex Arc', definition: 'Neural pathway (receptor → sensory neuron → spinal cord → motor neuron → effector) driving a sudden reflex.' },
      { term: 'Phototropism', definition: 'Directional growth of a plant shoot toward light, mediated by auxin.' },
      { term: 'Feedback Mechanism', definition: 'Self-regulating loop controlling the timing and amount of hormone released.' },
    ],
    quiz: [
      {
        q: 'Which part of the human brain maintains posture and balance?',
        opts: ['Medulla', 'Cerebellum', 'Pons', 'Pituitary'],
        ans: 1,
        why: 'The cerebellum in the hind-brain coordinates precision, posture, and balance.',
      },
      {
        q: 'The gap between two neurons is called a:',
        opts: ['Dendrite', 'Synapse', 'Axon', 'Impulse'],
        ans: 1,
        why: 'Signals cross the synapse via chemical neurotransmitters.',
      },
      {
        q: 'Which plant hormone inhibits growth and causes wilting of leaves?',
        opts: ['Auxin', 'Gibberellin', 'Cytokinin', 'Abscisic acid'],
        ans: 3,
        why: 'Abscisic acid acts as a growth inhibitor in plants.',
      },
    ],
  },
  'ncert-jesc1-ch07': {
    overview:
      'Explains why DNA copying is central to reproduction, compares asexual modes (fission, budding, spore formation, regeneration, vegetative propagation) with sexual reproduction in flowering plants and humans.',
    goals: [
      'Compare asexual reproduction modes and their examples',
      'Trace pollination, double fertilisation, seed and fruit formation in flowers',
      'Understand human reproductive organs, placenta, menstruation, and contraception',
    ],
    sections: [
      {
        heading: 'DNA Copying & Asexual Modes',
        body: 'Reproduction copies DNA so offspring inherit a body design; small copying variations help species adapt over time. Asexual reproduction involves one parent and rapidly yields genetically similar offspring.',
        points: [
          'Binary fission (Amoeba, Leishmania), multiple fission (Plasmodium), budding (Yeast, Hydra).',
          'Spore formation (Rhizopus), fragmentation (Spirogyra), regeneration (Planaria).',
        ],
      },
      {
        heading: 'Sexual Reproduction',
        body: 'Combining male and female gametes (formed via meiosis, halving chromosome count) boosts variation. In flowers, pollen travels from anther to stigma (pollination); the ovule forms the seed and the ovary develops into the fruit. In humans, the embryo receives nutrition and oxygen via the placenta.',
        points: [
          'Meiosis preserves the species chromosome number across generations.',
          'Barrier, chemical/hormonal, IUCD (Copper-T), and surgical methods manage reproductive health.',
        ],
      },
    ],
    terms: [
      { term: 'Pollination', definition: 'Transfer of pollen grains from the anther to the stigma of a flower.' },
      { term: 'Placenta', definition: 'Disc-like tissue embedded in the uterine wall supplying glucose and oxygen to the embryo.' },
      { term: 'Vegetative Propagation', definition: 'Growing new plants from roots, stems, or leaves (e.g., Bryophyllum, rose, potato).' },
    ],
    quiz: [
      {
        q: 'In Rhizopus (bread mould), reproduction mainly happens through:',
        opts: ['Budding', 'Spore formation', 'Binary fission', 'Fragmentation'],
        ans: 1,
        why: 'Sporangia release tiny thick-walled spores that germinate in moist conditions.',
      },
      {
        q: 'After fertilisation in a flowering plant, the ovary develops into the:',
        opts: ['Seed', 'Fruit', 'Stamen', 'Sepal'],
        ans: 1,
        why: 'The ovule becomes the seed while the ripened ovary forms the fruit.',
      },
      {
        q: 'Which structure passes nutrients from mother to developing embryo?',
        opts: ['Oviduct', 'Placenta', 'Anther', 'Ovary'],
        ans: 1,
        why: 'The placenta exchanges nutrients, oxygen, and waste between maternal and fetal blood.',
      },
    ],
  },
  'ncert-jesc1-ch08': {
    overview:
      'Introduces how traits pass from parents to offspring, Gregor Mendel’s monohybrid and dihybrid pea-plant crosses, dominant vs recessive alleles, and chromosomal sex determination in humans.',
    goals: [
      'Predict monohybrid (3:1) and dihybrid (9:3:3:1) ratios using Punnett squares',
      'Distinguish genotype vs phenotype and dominant vs recessive traits',
      'Explain why human sex (XX female, XY male) is determined by the father’s sperm',
    ],
    sections: [
      {
        heading: 'Mendel’s Laws of Inheritance',
        body: 'Mendel crossed pure tall (TT) and short (tt) pea plants: every F₁ plant was tall (Tt), showing dominance. Selfing F₁ yielded 3 tall : 1 short (phenotype) and 1 TT : 2 Tt : 1 tt (genotype). Dihybrid crosses (9:3:3:1) proved contrasting traits assort independently.',
        points: [
          'A single copy of a dominant allele (T) expresses the trait; a recessive trait needs two copies (tt).',
          'Genes are DNA segments encoding proteins that control traits.',
        ],
      },
      {
        heading: 'Sex Determination in Humans',
        body: 'Humans have 23 pairs of chromosomes: 22 autosome pairs plus 1 sex pair (XX in females, XY in males). Every egg carries X; sperm carry either X or Y. Thus X + X produces a girl and X + Y produces a boy (50% chance each).',
        points: ['In some reptiles, incubation temperature—not chromosomes—determines sex.'],
      },
    ],
    terms: [
      { term: 'Genotype', definition: 'Genetic makeup (allele combination) of an organism, e.g. Tt or TT.' },
      { term: 'Phenotype', definition: 'Observable physical characteristic expressed, e.g. tall or round seeds.' },
      { term: 'Dominant Trait', definition: 'Trait expressed even when only one copy of its allele is present.' },
    ],
    formulas: [
      'Monohybrid F₂ phenotype ratio = 3 : 1  (genotype 1 : 2 : 1)',
      'Dihybrid F₂ phenotype ratio = 9 : 3 : 3 : 1',
    ],
    quiz: [
      {
        q: 'What is the phenotypic ratio in the F₂ generation of a Mendelian monohybrid cross?',
        opts: ['1 : 1', '3 : 1', '1 : 2 : 1', '9 : 3 : 3 : 1'],
        ans: 1,
        why: 'TT, Tt, and Tt show the dominant trait while only tt shows the recessive trait (3 : 1).',
      },
      {
        q: 'In humans, a child inherits a Y chromosome from:',
        opts: ['The mother only', 'The father only', 'Either parent', 'Both parents'],
        ans: 1,
        why: 'Females are XX and contribute only X; males are XY and contribute X or Y.',
      },
    ],
  },
  'ncert-jesc1-ch10': {
    overview:
      'Explains human eye anatomy, power of accommodation, common vision defects (myopia, hypermetropia, presbyopia) and corrective lenses, plus dispersion through a prism, rainbows, and atmospheric scattering.',
    goals: [
      'Explain accommodation and correct myopia/hypermetropia with concave/convex lenses',
      'Describe dispersion of white light (VIBGYOR) and rainbow formation',
      'Connect twinkling stars, blue skies, and reddish sunrises to refraction and scattering',
    ],
    sections: [
      {
        heading: 'The Human Eye & Vision Defects',
        body: 'The cornea and crystalline lens focus light onto the retina. Ciliary muscles alter lens focal length (accommodation) for objects from 25 cm (near point) to infinity (far point).',
        points: [
          'Myopia (near-sightedness): image forms in front of retina → corrected with a concave (diverging) lens.',
          'Hypermetropia (far-sightedness): image forms behind retina → corrected with a convex (converging) lens.',
          'Presbyopia: weakened accommodation with age → often corrected with bifocal lenses.',
        ],
      },
      {
        heading: 'Prism Dispersion & Scattering',
        body: 'A glass prism splits white light into VIBGYOR because violet bends most and red bends least. Rainbows result from refraction, dispersion, and internal reflection inside water droplets. Fine air particles scatter shorter blue wavelengths more strongly (Tyndall / Rayleigh scattering), making the clear sky blue.',
        points: ['Stars twinkle due to fluctuating atmospheric refraction; planets appear as extended sources so they don’t.'],
      },
    ],
    terms: [
      { term: 'Accommodation', definition: 'Ability of the eye lens to adjust its focal length to focus near and distant objects.' },
      { term: 'Myopia', definition: 'Defect where nearby objects are clear but distant objects look blurred; corrected by a concave lens.' },
      { term: 'Dispersion', definition: 'Splitting of white light into its seven constituent colours (spectrum).' },
      { term: 'Tyndall Effect', definition: 'Scattering of a light beam by colloidal or tiny suspended particles.' },
    ],
    quiz: [
      {
        q: 'Which lens is used to correct myopia (near-sightedness)?',
        opts: ['Convex lens', 'Concave lens', 'Cylindrical lens', 'Plane glass'],
        ans: 1,
        why: 'A concave lens diverges incoming rays so the image shifts back onto the retina.',
      },
      {
        q: 'The least distance of distinct vision for a normal young adult eye is about:',
        opts: ['25 m', '2.5 cm', '25 cm', '2.5 m'],
        ans: 2,
        why: 'The standard near point of a healthy human eye is 25 cm.',
      },
    ],
  },
  'ncert-jesc1-ch12': {
    overview:
      'Explores magnetic fields produced by electric currents (straight wire, circular loop, solenoid), right-hand thumb rule, Fleming’s left-hand rule, and domestic AC circuits with fuses and earthing.',
    goals: [
      'Draw magnetic field lines around bar magnets, straight wires, and solenoids',
      'Apply the right-hand thumb rule and Fleming’s left-hand rule',
      'Explain live/neutral/earth wires, overloading, short-circuiting, and safety fuses',
    ],
    sections: [
      {
        heading: 'Magnetic Fields from Current',
        body: 'Magnetic field lines form closed loops pointing North to South outside a magnet and never intersect. A current-carrying solenoid acts like a bar magnet with a uniform field inside; inserting soft iron creates an electromagnet.',
        points: [
          'Right-hand thumb rule: thumb along current → curled fingers show magnetic field direction.',
          'Fleming’s left-hand rule: Forefinger = Field, Centre = Current, Thumb = Force (motion).',
        ],
      },
      {
        heading: 'Domestic Electric Circuits',
        body: 'Indian household supply is 220 V, 50 Hz AC with live (red), neutral (black), and earth (green) wires connected in parallel. A fuse wire melts during overloading or a short circuit to prevent fire.',
        points: ['Earthing provides a low-resistance path so metal-body appliances don’t deliver fatal shocks.'],
      },
    ],
    terms: [
      { term: 'Solenoid', definition: 'Long cylindrical coil of many insulated wire turns producing a uniform interior magnetic field.' },
      { term: 'Electromagnet', definition: 'Temporary magnet formed by placing a soft iron core inside a current-carrying solenoid.' },
      { term: 'Short Circuit', definition: 'Sudden huge current surge when live and neutral wires touch directly due to damaged insulation.' },
    ],
    quiz: [
      {
        q: 'Which rule gives the direction of force on a current-carrying conductor in a magnetic field?',
        opts: ['Right-hand thumb rule', 'Fleming’s left-hand rule', 'Ohm’s law', 'Snell’s law'],
        ans: 1,
        why: 'Fleming’s left-hand rule links Field (forefinger), Current (middle finger), and Force (thumb).',
      },
      {
        q: 'Why can two magnetic field lines never cross each other?',
        opts: ['They repel electrically', 'A compass needle cannot point in two directions at once', 'They are always straight', 'They stop at the south pole'],
        ans: 1,
        why: 'An intersection would imply two simultaneous directions of the net magnetic field at one point.',
      },
    ],
  },
  'ncert-jesc1-ch13': {
    overview:
      'Examines ecosystems, food chains and food webs, the 10% energy transfer law, biological magnification, ozone layer depletion, and biodegradable vs non-biodegradable waste management.',
    goals: [
      'Apply the 10% law across trophic levels and explain unidirectional energy flow',
      'Explain biological magnification of persistent chemicals and ozone protection',
      'Differentiate biodegradable and non-biodegradable wastes',
    ],
    sections: [
      {
        heading: 'Trophic Levels & 10% Law',
        body: 'Producers capture ~1% of sunlight hitting leaves. Only ~10% of stored energy passes to the next trophic level (the rest is lost as heat and life processes), limiting food chains to 3–4 levels. Energy flow is strictly unidirectional.',
        points: [
          'Decomposers (bacteria, fungi) recycle dead organic matter into inorganic nutrients.',
          'Harmful non-degradable pesticides concentrate at higher trophic levels (biological magnification).',
        ],
      },
      {
        heading: 'Ozone Layer & Waste',
        body: 'Stratospheric ozone (O₃) shields Earth from harmful UV radiation that can cause skin cancer. CFCs damaged the ozone layer, prompting the 1987 Montreal Protocol to freeze CFC production.',
        points: ['O₂ + UV → O + O;  O + O₂ → O₃.'],
      },
    ],
    terms: [
      { term: 'Trophic Level', definition: 'Each feeding step in a food chain (producer, primary consumer, secondary consumer, etc.).' },
      { term: 'Biological Magnification', definition: 'Progressive buildup of toxic, non-degradable chemicals at higher trophic levels.' },
    ],
    formulas: ['Energy at next level ≈ 10% of previous level', 'O₂ —UV→ O + O,  O + O₂ → O₃'],
    quiz: [
      {
        q: 'If producers hold 10,000 J of energy, how much roughly reaches the secondary consumer?',
        opts: ['1,000 J', '100 J', '10 J', '1 J'],
        ans: 1,
        why: '10,000 J → 1,000 J (primary consumer) → 100 J (secondary consumer) by the 10% law.',
      },
    ],
  },

  // ===== CLASS 10 MATHS =====
  'ncert-jemh1-ch01': {
    overview:
      'Focuses on the Fundamental Theorem of Arithmetic (unique prime factorisation), computing HCF and LCM via primes, and proving irrationality of numbers like √2 and √3 by contradiction.',
    goals: [
      'Factorise any composite number uniquely into primes',
      'Compute HCF & LCM and verify HCF(a, b) × LCM(a, b) = a × b',
      'Prove √2, √3, and similar surds are irrational using contradiction',
    ],
    sections: [
      {
        heading: 'Fundamental Theorem of Arithmetic',
        body: 'Every composite number can be expressed uniquely as a product of primes (ignoring the order of factors). For two positive integers, HCF multiplies the smallest power of each common prime, while LCM multiplies the greatest power of every prime involved.',
        points: ['HCF(a, b) × LCM(a, b) = a × b holds for two numbers (not generally for three!).'],
      },
    ],
    terms: [
      { term: 'Composite Number', definition: 'A positive integer greater than 1 that has at least one factor other than 1 and itself.' },
      { term: 'Coprime Numbers', definition: 'Two integers whose highest common factor (HCF) is 1.' },
    ],
    formulas: ['HCF(a, b) × LCM(a, b) = a × b'],
    example: {
      title: 'HCF & LCM of 26 and 91',
      problem: 'Find HCF and LCM of 26 and 91 using prime factorisation.',
      solutionSteps: ['26 = 2 × 13 and 91 = 7 × 13.', 'Common prime with least power: HCF = 13.', 'LCM = 2 × 7 × 13 = 182. Check: 13 × 182 = 2366 = 26 × 91.'],
      answer: 'HCF = 13, LCM = 182',
    },
    quiz: [
      {
        q: 'Given HCF(306, 657) = 9, what is LCM(306, 657)?',
        opts: ['22,338', '20,104', '18,900', '27,540'],
        ans: 0,
        why: 'LCM = (306 × 657) / 9 = 34 × 657 = 22,338.',
      },
    ],
  },
  'ncert-jemh1-ch05': {
    overview:
      'Introduces sequences with a constant common difference (d), deriving the nth term formula and the sum of the first n terms of an Arithmetic Progression.',
    goals: [
      'Identify an AP and find its first term a and common difference d',
      'Compute any term aₙ or term index n using aₙ = a + (n − 1)d',
      'Find sums of finite APs using Sₙ formulas',
    ],
    sections: [
      {
        heading: 'nth Term & Sum of an AP',
        body: 'In an AP a, a+d, a+2d, …, each term exceeds the previous one by the fixed constant d (which may be positive, negative, or zero).',
        points: ['Pair first and last terms: Sₙ = (n/2)(a + l).', 'Check if a list is an AP by testing a₂ − a₁ = a₃ − a₂.'],
      },
    ],
    terms: [
      { term: 'Common Difference (d)', definition: 'Constant value obtained by subtracting any term from the next term (aₖ₊₁ − aₖ).' },
    ],
    formulas: ['aₙ = a + (n − 1)d', 'Sₙ = (n / 2)[2a + (n − 1)d] = (n / 2)(a + l)'],
    quiz: [
      {
        q: 'What is the 10th term of the AP: 2, 7, 12, …?',
        opts: ['45', '47', '50', '52'],
        ans: 1,
        why: 'a = 2, d = 5 → a₁₀ = 2 + 9(5) = 47.',
      },
    ],
  },
  'ncert-jemh1-ch14': {
    overview:
      'Builds theoretical (classical) probability from equally likely outcomes, complementary events, sure vs impossible events, and classic coin, dice, and deck-of-cards problems.',
    goals: [
      'Compute P(E) = favourable outcomes / total equally likely outcomes',
      'Use P(E) + P(not E) = 1 to solve complement problems quickly',
      'Verify 0 ≤ P(E) ≤ 1 for every valid probability',
    ],
    sections: [
      {
        heading: 'Classical Probability Rules',
        body: 'When all outcomes of an experiment are equally likely, probability equals the ratio of favourable outcomes to total outcomes. Impossible events have probability 0; sure (certain) events have probability 1.',
        points: ['A standard deck has 52 cards: 4 suits × 13 cards (26 red, 26 black, 12 face cards).', 'Probabilities of all elementary events always sum to 1.'],
      },
    ],
    terms: [
      { term: 'Complementary Event', definition: 'The event “not E”; its probability equals 1 − P(E).' },
      { term: 'Elementary Event', definition: 'An event having only a single outcome of the experiment.' },
    ],
    formulas: ['P(E) = n(E) / n(S)', '0 ≤ P(E) ≤ 1', 'P(E) + P(Ē) = 1'],
    quiz: [
      {
        q: 'Which of the following CANNOT be the probability of an event?',
        opts: ['2/3', '0.7', '15%', '−0.4'],
        ans: 3,
        why: 'Probability always lies between 0 and 1 inclusive; it can never be negative.',
      },
    ],
  },

  // ===== CLASS 10 SOCIAL SCIENCE =====
  'ncert-jess3-ch01': {
    overview:
      'Traces how the idea of the modern nation-state emerged across 19th-century Europe—from the French Revolution and Napoleonic Code through liberal revolutions of 1848 to the unifications of Germany and Italy.',
    goals: [
      'Connect the French Revolution and 1804 Civil Code to civic nationalism',
      'Trace how Bismarck unified Germany and Cavour/Garibaldi unified Italy',
      'Explain how Balkan nationalism triggered tensions leading to World War I',
    ],
    sections: [
      {
        heading: 'From Dynasties to Nation-States',
        body: 'After 1789, shared symbols, flags, language, and uniform laws began replacing dynastic loyalty. Romanticism celebrated folk culture, while economic unions like the Zollverein knitted German states together.',
        points: [
          '1815 Congress of Vienna restored conservative monarchies under Metternich.',
          'Allegories Marianne (France) and Germania (Germany) personified the nation.',
          'Prussia’s Otto von Bismarck unified Germany in 1871; Victor Emmanuel II was crowned king of united Italy in 1861.',
        ],
      },
    ],
    terms: [
      { term: 'Zollverein', definition: '1834 Prussian-led customs union that abolished tariff barriers across German states.' },
      { term: 'Allegory', definition: 'Representing an abstract idea (like liberty or a nation) through a person or symbol.' },
    ],
    quiz: [
      {
        q: 'Who was the chief architect of German unification in 1871?',
        opts: ['Giuseppe Mazzini', 'Otto von Bismarck', 'Duke Metternich', 'Count Cavour'],
        ans: 1,
        why: 'Prussian Chief Minister Otto von Bismarck led unification via three wars over seven years.',
      },
    ],
  },
  'ncert-jess4-ch01': {
    overview:
      'Compares Belgium’s accommodation model with Sri Lanka’s majoritarianism to show why sharing power across organs, levels, and communities strengthens democracy.',
    goals: [
      'Contrast prudential and moral reasons for power-sharing',
      'Compare Belgium’s constitutional arrangement with Sri Lanka’s 1956 Act',
      'Identify horizontal (checks & balances) and vertical (federal) power-sharing',
    ],
    sections: [
      {
        heading: 'Why Power-Sharing Works',
        body: 'Belgium gave equal cabinet representation to Dutch- and French-speaking ministers plus a community government, avoiding civil conflict. Sri Lanka passed majoritarian laws favouring Sinhala, sparking decades of strife.',
        points: [
          'Horizontal: Legislature, Executive, and Judiciary check one another.',
          'Vertical: Union, State, and Local governments share authority.',
        ],
      },
    ],
    terms: [
      { term: 'Majoritarianism', definition: 'Belief that the majority community may rule in any way it wishes, ignoring minority needs.' },
      { term: 'Checks and Balances', definition: 'Horizontal power-sharing where no single branch of government holds unlimited power.' },
    ],
    quiz: [
      {
        q: 'Sharing power among legislature, executive, and judiciary is called:',
        opts: ['Vertical division', 'Horizontal distribution', 'Majoritarianism', 'Unitarianism'],
        ans: 1,
        why: 'The three organs sit at the same level, providing horizontal checks and balances.',
      },
    ],
  },

  // ===== CLASS 9 SCIENCE =====
  'ncert-iesc1-ch01': {
    overview:
      'Explores the particulate nature of matter, contrasts solids, liquids, and gases, explains phase transitions, latent heat, sublimation, and why evaporation causes cooling.',
    goals: [
      'Describe the three properties of particles of matter (space, motion, attraction)',
      'Convert between Celsius and Kelvin and explain latent heat of fusion/vaporisation',
      'Identify factors affecting evaporation (surface area, temperature, humidity, wind)',
    ],
    sections: [
      {
        heading: 'States of Matter & Latent Heat',
        body: 'All matter consists of tiny moving particles with spaces and attractive forces between them. During melting or boiling, supplied heat breaks intermolecular forces instead of raising temperature—this hidden energy is latent heat.',
        points: ['Evaporation is a surface phenomenon; boiling is a bulk phenomenon.', 'Higher humidity slows evaporation; higher wind speed and temperature accelerate it.'],
      },
    ],
    terms: [
      { term: 'Sublimation', definition: 'Direct transition of a solid to gas without passing through the liquid state (e.g. camphor, dry ice).' },
      { term: 'Latent Heat', definition: 'Heat energy absorbed or released during a change of state at constant temperature.' },
    ],
    formulas: ['T (K) = T (°C) + 273.15'],
    quiz: [
      {
        q: 'Convert 25 °C into Kelvin (approx.):',
        opts: ['248 K', '273 K', '298 K', '310 K'],
        ans: 2,
        why: '25 + 273 = 298 K.',
      },
    ],
  },
  'ncert-iesc1-ch09': {
    overview:
      'Covers Newton’s universal law of gravitation, free fall and acceleration due to gravity (g), mass vs weight, thrust and pressure, buoyancy, and Archimedes’ principle.',
    goals: [
      'Apply F = G m₁m₂ / d² and distinguish mass (constant) from weight (W = mg)',
      'Compute pressure P = F / A and understand Archimedes’ principle for floating objects',
    ],
    sections: [
      {
        heading: 'Universal Gravitation & Buoyancy',
        body: 'Every mass attracts every other mass with a force proportional to the product of their masses and inversely proportional to the square of their separation. In fluids, an immersed object experiences an upward buoyant force equal to the weight of fluid it displaces.',
        points: ['Weight on the Moon is ~1/6 of weight on Earth, while mass stays identical.', 'g ≈ 9.8 m/s² near Earth’s surface (independent of the falling object’s mass in vacuum).'],
      },
    ],
    terms: [
      { term: 'Buoyancy', definition: 'Upward force exerted by a fluid on an object immersed in it.' },
      { term: 'Archimedes’ Principle', definition: 'Upward buoyant force equals the weight of the fluid displaced by the body.' },
    ],
    formulas: ['F = G m₁m₂ / d²', 'W = m × g  (g ≈ 9.8 m/s²)', 'P = F / A'],
    quiz: [
      {
        q: 'If the distance between two masses doubles, the gravitational force becomes:',
        opts: ['Twice as large', 'Half as large', 'One-fourth as large', 'Four times as large'],
        ans: 2,
        why: 'Force follows the inverse-square law (1 / d²), so doubling d cuts F to 1/4.',
      },
    ],
  },

  // ===== CLASS 12 PHYSICS =====
  'ncert-leph1-ch01': {
    overview:
      'Establishes electrostatics: quantisation and conservation of charge, Coulomb’s law, electric field lines, dipoles, electric flux, and Gauss’s law for symmetric charge distributions.',
    goals: [
      'Apply Coulomb’s law and superposition to calculate electrostatic forces',
      'Sketch electric field lines and calculate dipole torque τ = pE sin θ',
      'Use Gauss’s law (Φ = q/ε₀) to find fields of wires, sheets, and spheres',
    ],
    sections: [
      {
        heading: 'Coulomb’s Law & Electric Field',
        body: 'Electric charge is additive, conserved, and quantised in integer multiples of e = 1.6 × 10⁻¹⁹ C. Coulomb’s law gives the inverse-square force between point charges in vacuum; the electric field E = F/q₀ describes the force per unit positive test charge.',
        points: ['Field lines start on positive charges, end on negative charges, never form closed loops, and never cross.', 'Gauss’s law relates net electric flux through any closed surface to enclosed charge divided by ε₀.'],
      },
    ],
    terms: [
      { term: 'Quantisation of Charge', definition: 'All free charges are integral multiples of the elementary charge e: q = ne.' },
      { term: 'Electric Dipole', definition: 'Pair of equal and opposite point charges +q and −q separated by a small distance 2a.' },
      { term: 'Gauss’s Law', definition: 'Total electric flux through a closed surface equals q_enclosed / ε₀.' },
    ],
    formulas: [
      'F = (1 / 4πε₀) · |q₁q₂| / r²',
      'E = F / q₀  |  p = q · 2a  |  τ = pE sin θ',
      'Φ = ∮ E · dA = q_enclosed / ε₀',
    ],
    quiz: [
      {
        q: 'According to Gauss’s law, total electric flux through a closed surface enclosing charge q is:',
        opts: ['q · ε₀', 'q / ε₀', 'ε₀ / q', 'q / 4πε₀'],
        ans: 1,
        why: 'Gauss’s law states Φ = q_enclosed / ε₀, independent of the closed surface’s shape.',
      },
    ],
  },
  'ncert-leph1-ch06': {
    overview:
      'Explains how changing magnetic flux induces EMF: Faraday’s laws, Lenz’s law (conservation of energy), motional EMF, self- and mutual inductance, and the AC generator.',
    goals: [
      'Compute induced EMF using ε = −dΦ/dt and determine polarity with Lenz’s law',
      'Distinguish self-inductance (L) and mutual inductance (M)',
      'Explain how an AC generator converts mechanical rotation into sinusoidal EMF',
    ],
    sections: [
      {
        heading: 'Faraday’s & Lenz’s Laws',
        body: 'Whenever the magnetic flux Φ = B · A through a circuit changes, an electromotive force is induced proportional to the rate of change of flux. Lenz’s law states that the induced current always opposes the flux change causing it—upholding conservation of energy.',
        points: ['Motional EMF across a conductor rod of length l moving at v perpendicular to B is ε = Blv.', 'SI unit of inductance is the henry (H).'],
      },
    ],
    terms: [
      { term: 'Lenz’s Law', definition: 'Polarity of induced EMF tends to produce a current opposing the change in magnetic flux.' },
      { term: 'Self-Inductance', definition: 'Property of a coil opposing changes in its own current (ε = −L dI/dt).' },
    ],
    formulas: ['ε = −N dΦ_B / dt', 'ε_motional = B l v', 'U = ½ L I²'],
    quiz: [
      {
        q: 'Lenz’s law is a direct consequence of the law of conservation of:',
        opts: ['Charge', 'Mass', 'Energy', 'Angular momentum'],
        ans: 2,
        why: 'Mechanical work must be done against the opposing magnetic force to generate electrical energy.',
      },
    ],
  },
  'ncert-leph2-ch01': {
    overview:
      'Covers geometric optics: spherical mirrors, refraction & Snell’s law, total internal reflection (optical fibres), thin lens & lens maker’s formulas, prisms, microscopes, and telescopes.',
    goals: [
      'Apply mirror and thin-lens equations using the Cartesian sign convention',
      'Calculate critical angles for total internal reflection (sin i_c = 1/n)',
      'Compare magnification of simple/compound microscopes and astronomical telescopes',
    ],
    sections: [
      {
        heading: 'Reflection, Refraction & TIR',
        body: 'Spherical mirrors satisfy 1/v + 1/u = 1/f with f = R/2. When light travels from a denser to a rarer medium at an angle exceeding the critical angle i_c, it undergoes total internal reflection (TIR)—the principle behind optical fibres and sparkling diamonds.',
        points: ['Snell’s law: n₁ sin i = n₂ sin r.', 'Lens power P = 1 / f (in metres), measured in dioptres (D).'],
      },
    ],
    terms: [
      { term: 'Total Internal Reflection', definition: 'Complete reflection of light back into a denser medium when incidence angle exceeds the critical angle.' },
      { term: 'Critical Angle', definition: 'Angle of incidence in the denser medium for which the angle of refraction is 90°.' },
    ],
    formulas: ['1/v + 1/u = 1/f  (Mirror)', '1/v − 1/u = 1/f  (Lens)', 'sin i_c = n₂ / n₁  (n₁ > n₂)', 'P = 1 / f (m)'],
    quiz: [
      {
        q: 'Optical fibres transmit signals over long distances using:',
        opts: ['Diffraction', 'Polarisation', 'Total internal reflection', 'Dispersion'],
        ans: 2,
        why: 'Light stays trapped inside the higher-index core via repeated total internal reflections.',
      },
    ],
  },
  'ncert-leph2-ch02': {
    overview:
      'Treats light as a wave using Huygens’ principle, Young’s double-slit interference, single-slit diffraction, and polarisation (Malus’s law).',
    goals: [
      'Explain coherent sources and constructive/destructive interference conditions',
      'Compute fringe width β = λD / d in Young’s double-slit experiment',
      'Contrast interference fringes with single-slit diffraction and explain polarisation',
    ],
    sections: [
      {
        heading: 'Interference & Diffraction',
        body: 'Huygens modelled every point on a wavefront as a source of secondary wavelets. In YDSE, path difference nλ creates bright fringes while (n + ½)λ creates dark fringes, all equally spaced. Polarisation proves light is a transverse wave.',
        points: ['Coherent sources maintain a constant phase difference.', 'In single-slit diffraction, the central bright maximum is twice as wide as secondary maxima.'],
      },
    ],
    terms: [
      { term: 'Coherent Sources', definition: 'Sources emitting waves of the same frequency with a constant phase difference.' },
      { term: 'Wavefront', definition: 'Locus of all points in a medium oscillating in the same phase.' },
    ],
    formulas: ['β = λD / d  (YDSE fringe width)', 'I = I₀ cos² θ  (Malus’s law)'],
    quiz: [
      {
        q: 'In YDSE, if slit separation d is halved while D and λ stay constant, fringe width β:',
        opts: ['Halves', 'Doubles', 'Becomes four times', 'Stays the same'],
        ans: 1,
        why: 'Since β = λD / d, halving d doubles the fringe width.',
      },
    ],
  },

  // ===== CLASS 12 CHEMISTRY =====
  'ncert-lech1-ch02': {
    overview:
      'Bridges chemistry and electricity: galvanic cells, standard electrode potentials, the Nernst equation, molar conductivity, Kohlrausch’s law, Faraday’s laws of electrolysis, and batteries/fuel cells.',
    goals: [
      'Compute standard cell EMF (E°_cell = E°_cathode − E°_anode) and ΔG° = −nFE°',
      'Apply the Nernst equation at non-standard concentrations',
      'Use Faraday’s laws to relate electric charge passed to mass deposited',
    ],
    sections: [
      {
        heading: 'Galvanic Cells & Nernst Equation',
        body: 'In a galvanic (Daniel) cell, oxidation happens at the anode (negative) and reduction at the cathode (positive). A spontaneous cell has E°_cell > 0 and ΔG° < 0.',
        points: ['Remember “LOAN”: Left Oxidation Anode Negative.', '1 Faraday ≈ 96,487 C/mol (charge of 1 mole of electrons).'],
      },
    ],
    terms: [
      { term: 'Galvanic Cell', definition: 'Device converting chemical energy of a spontaneous redox reaction into electrical energy.' },
      { term: 'Salt Bridge', definition: 'U-tube of inert electrolyte maintaining electrical neutrality and completing the circuit.' },
    ],
    formulas: ['E°_cell = E°_R − E°_L', 'ΔG° = −n F E°_cell', 'E = E° − (0.059 / n) log Q  (at 298 K)'],
    quiz: [
      {
        q: 'In an electrochemical cell, oxidation always takes place at the:',
        opts: ['Cathode', 'Anode', 'Salt bridge', 'Voltmeter'],
        ans: 1,
        why: 'By definition, oxidation occurs at the anode and reduction occurs at the cathode.',
      },
    ],
  },
  'ncert-lech1-ch03': {
    overview:
      'Studies how fast chemical reactions run: rate law, order vs molecularity, integrated rate equations for zero and first-order reactions, half-life, and the Arrhenius equation.',
    goals: [
      'Distinguish reaction order (experimental) from molecularity (theoretical)',
      'Calculate first-order rate constant k and half-life t₁/₂ = 0.693 / k',
      'Explain how temperature and catalysts alter activation energy and rate',
    ],
    sections: [
      {
        heading: 'Order, Half-Life & Arrhenius Equation',
        body: 'For a first-order reaction, half-life t₁/₂ = 0.693 / k is completely independent of initial reactant concentration. A catalyst speeds up a reaction by providing an alternate pathway with lower activation energy Eₐ without changing ΔG.',
        points: ['Order can be zero or fractional; molecularity is always a positive integer for elementary steps.'],
      },
    ],
    terms: [
      { term: 'Half-Life (t₁/₂)', definition: 'Time required for a reactant concentration to drop to half its initial value.' },
      { term: 'Activation Energy (Eₐ)', definition: 'Minimum extra energy reacting molecules must acquire to form products.' },
    ],
    formulas: ['First-order: t₁/₂ = 0.693 / k', 'Zero-order: t₁/₂ = [R]₀ / (2k)', 'k = A e^(−Eₐ / RT)'],
    quiz: [
      {
        q: 'For a first-order reaction, the half-life t₁/₂:',
        opts: ['Is proportional to [R]₀', 'Is independent of [R]₀', 'Is inversely proportional to [R]₀', 'Is always 1 second'],
        ans: 1,
        why: 't₁/₂ = 0.693 / k contains no initial concentration term [R]₀.',
      },
    ],
  },

  // ===== CLASS 12 MATHS & CS =====
  'ncert-lemh1-ch03': {
    overview:
      'Introduces matrices, types of matrices, addition/scalar multiplication, matrix multiplication (non-commutative!), transpose, symmetric & skew-symmetric matrices, and matrix inverses.',
    goals: [
      'Identify matrix order m × n and check compatibility for matrix multiplication',
      'Decompose any square matrix into symmetric and skew-symmetric parts',
      'Verify properties of transpose (AB)ᵀ = BᵀAᵀ and inverse AA⁻¹ = I',
    ],
    sections: [
      {
        heading: 'Operations & Symmetry',
        body: 'Product AB exists only when columns of A equal rows of B; if A is m × n and B is n × p, then AB is m × p. In general, AB ≠ BA. A square matrix is symmetric if Aᵀ = A and skew-symmetric if Aᵀ = −A (with all diagonal entries 0).',
        points: ['Every square matrix A = ½(A + Aᵀ) + ½(A − Aᵀ).', 'Reversal law: (AB)ᵀ = BᵀAᵀ and (AB)⁻¹ = B⁻¹A⁻¹.'],
      },
    ],
    terms: [
      { term: 'Symmetric Matrix', definition: 'Square matrix equal to its own transpose (Aᵀ = A).' },
      { term: 'Skew-Symmetric Matrix', definition: 'Square matrix satisfying Aᵀ = −A, forcing all main-diagonal entries to be zero.' },
    ],
    formulas: ['A = ½(A + Aᵀ) + ½(A − Aᵀ)', '(AB)ᵀ = BᵀAᵀ'],
    quiz: [
      {
        q: 'If matrix A has order 2 × 3 and B has order 3 × 4, what is the order of AB?',
        opts: ['2 × 4', '3 × 3', '4 × 2', 'Not defined'],
        ans: 0,
        why: 'Inner dimensions match (3 = 3), yielding outer dimensions 2 × 4.',
      },
    ],
  },
  'ncert-lecs1-ch02': {
    overview:
      'Covers reading and writing text, binary (pickle), and CSV files in Python, file modes (r, w, a, r+, rb, wb), file pointers (seek/tell), and safe context managers using `with`.',
    goals: [
      'Open, read, write, and close text files safely using `with open(...)`',
      'Compare `read()`, `readline()`, and `readlines()`',
      'Serialize Python objects with `pickle` and tabular rows with the `csv` module',
    ],
    sections: [
      {
        heading: 'Text, Binary & CSV Files',
        body: 'Using `with open("notes.txt", "r") as f:` guarantees the file is closed automatically even if an exception occurs. Binary files use the `pickle` module (`dump`/`load`), while comma-separated tables use `csv.reader` and `csv.writer`.',
        points: [
          '`w` overwrites an existing file; `a` appends to the end.',
          '`f.tell()` returns current byte offset; `f.seek(offset)` moves the file pointer.',
        ],
      },
    ],
    terms: [
      { term: 'Pickling', definition: 'Converting a Python object hierarchy into a byte stream using pickle.dump().' },
      { term: 'File Pointer', definition: 'Cursor tracking the current read/write byte position inside an open file.' },
    ],
    formulas: ['with open(path, mode) as f:', 'pickle.dump(obj, f)  /  pickle.load(f)'],
    quiz: [
      {
        q: 'Which file mode adds new data at the end without erasing existing contents?',
        opts: ['"r"', '"w"', '"a"', '"rb"'],
        ans: 2,
        why: 'Append mode ("a") creates the file if absent and writes at the end if present.',
      },
    ],
  },
  'ncert-lecs1-ch03': {
    overview:
      'Introduces the Stack linear data structure (LIFO — Last-In, First-Out), core push/pop/peek operations using Python lists, overflow/underflow handling, and postfix (RPN) expression evaluation.',
    goals: [
      'Implement a stack in Python using list `append()` and `pop()`',
      'Guard against stack underflow when popping an empty stack',
      'Convert/evaluate infix and postfix expressions using a stack',
    ],
    sections: [
      {
        heading: 'LIFO Operations & Applications',
        body: 'A stack allows insertion (push) and removal (pop) strictly at one end called the TOP. Everyday uses include browser Back history, undo/redo in editors, function call stacks, and matching balanced parentheses.',
        points: ['Push → `stack.append(item)`; Pop → check `if stack:` then `stack.pop()`.', 'Popping an empty stack causes Stack Underflow.'],
      },
    ],
    terms: [
      { term: 'LIFO', definition: 'Last-In, First-Out ordering—the most recently pushed item is removed first.' },
      { term: 'Underflow', definition: 'Error condition when attempting to pop an element from an empty stack.' },
    ],
    quiz: [
      {
        q: 'If 10, 20, 30 are pushed onto an empty stack in that order, what does the first pop return?',
        opts: ['10', '20', '30', 'None'],
        ans: 2,
        why: 'Stacks follow LIFO (Last-In, First-Out), so 30 is popped first.',
      },
    ],
  },
  'ncert-lebo1-ch04': {
    overview:
      'Deepens classical genetics: Mendel’s laws, incomplete dominance & codominance (ABO blood groups), chromosomal theory, linkage & recombination, sex determination, and Mendelian vs chromosomal disorders.',
    goals: [
      'Distinguish incomplete dominance (1:2:1), codominance, and multiple alleles',
      'Explain linkage, crossing over, and pedigree analysis symbols',
      'Classify sickle-cell anaemia, haemophilia, Down’s, Klinefelter’s, and Turner’s syndromes',
    ],
    sections: [
      {
        heading: 'Beyond Simple Dominance & Disorders',
        body: 'In snapdragon, red × white gives pink (incomplete dominance, 1:2:1). Human ABO blood groups showcase both codominance (IᴬIᴮ) and multiple allelism. Down’s syndrome arises from trisomy of chromosome 21, while haemophilia is an X-linked recessive disorder.',
        points: ['Test cross: F₁ hybrid crossed with homozygous recessive parent to reveal genotype.', 'Tightly linked genes on the same chromosome show lower recombination frequency.'],
      },
    ],
    terms: [
      { term: 'Codominance', definition: 'Both alleles in a heterozygote express equally and independently (e.g. AB blood group).' },
      { term: 'Test Cross', definition: 'Crossing an organism of dominant phenotype with a homozygous recessive individual.' },
    ],
    quiz: [
      {
        q: 'Down’s syndrome in humans is caused by:',
        opts: ['Monosomy of X', 'Trisomy of chromosome 21', 'Extra Y chromosome', 'Single point mutation'],
        ans: 1,
        why: 'Down’s syndrome results from an extra copy of chromosome 21 (47 chromosomes total).',
      },
    ],
  },
  'ncert-lebo1-ch06': {
    overview:
      'Traces origin of life (Oparin-Haldane, Miller-Urey), anatomical evidence (homologous vs analogous organs), adaptive radiation, Darwinian natural selection, Hardy-Weinberg equilibrium, and human evolution.',
    goals: [
      'Distinguish homologous (divergent) from analogous (convergent) organs',
      'Apply Hardy-Weinberg equation p² + 2pq + q² = 1 and list 5 factors disturbing it',
      'Explain industrial melanism and Darwin’s finches as natural selection',
    ],
    sections: [
      {
        heading: 'Evidence & Hardy-Weinberg Principle',
        body: 'Homologous organs share a common structural origin but perform different functions (divergent evolution). Analogous organs look/act alike from different origins (convergent evolution). Hardy-Weinberg states allele frequencies remain constant absent gene flow, drift, mutation, recombination, or selection.',
        points: ['p + q = 1 and p² + 2pq + q² = 1.', 'Miller-Urey (1953) formed amino acids using CH₄, H₂, NH₃, and water vapour with electric discharge.'],
      },
    ],
    terms: [
      { term: 'Homologous Organs', definition: 'Structures sharing common ancestry/anatomy but adapted for different functions.' },
      { term: 'Adaptive Radiation', definition: 'Evolution of diverse species from a single ancestral stock into different habitats.' },
    ],
    formulas: ['p + q = 1', 'p² + 2pq + q² = 1'],
    quiz: [
      {
        q: 'Wings of a butterfly and wings of a bird are examples of:',
        opts: ['Homologous organs', 'Analogous organs', 'Vestigial organs', 'Atavism'],
        ans: 1,
        why: 'They have completely different structural origins yet evolved for the same function (flight).',
      },
    ],
  },
  'ncert-kebo1-ch10': {
    overview:
      'Explains cell cycle phases (G₁, S, G₂, M), equational division (mitosis: PMAT) for growth/repair, and reductional division (meiosis I & II) for gamete formation and crossing over.',
    goals: [
      'Track DNA content across G₁, S (DNA doubles), G₂, and M phases',
      'Order mitosis stages: Prophase, Metaphase, Anaphase, Telophase',
      'Explain crossing over in pachytene of Prophase I and why meiosis halves chromosomes',
    ],
    sections: [
      {
        heading: 'Interphase, Mitosis & Meiosis',
        body: 'Cells spend ~95% of the cycle preparing in interphase; DNA replicates specifically during S phase while chromosome number stays 2n. Mitosis yields two identical diploid cells; meiosis yields four genetically varied haploid gametes.',
        points: ['Chromosomes align at the equator during metaphase (best stage to study morphology).', 'Crossing over exchanges genetic material between non-sister chromatids of homologous chromosomes.'],
      },
    ],
    terms: [
      { term: 'S Phase', definition: 'Synthesis phase of interphase during which DNA replication occurs.' },
      { term: 'Crossing Over', definition: 'Exchange of DNA segments between homologous chromosomes during pachytene of meiosis I.' },
    ],
    quiz: [
      {
        q: 'During which phase of the cell cycle does DNA replication occur?',
        opts: ['G₁ phase', 'S phase', 'G₂ phase', 'Metaphase'],
        ans: 1,
        why: 'DNA doubles from 2C to 4C during the Synthesis (S) phase.',
      },
    ],
  },
};

export const SEEDED_NCERT_DB_IDS = new Set<string>(Object.keys(NCERT_STUDY_SEEDS));

export function getNcertStudySeed(dbId: string): StudySeed | null {
  return NCERT_STUDY_SEEDS[dbId] ?? null;
}
