/* Atom Kitchen: plain-words dictionary for every science term in the game. */
(function (global) {
  'use strict';
  const TERMS = [
    // building blocks
    { key: 'atom', name: 'Atom', match: ['atom', 'atoms'], def: 'The smallest piece of an element: a tiny nucleus of protons and neutrons with electrons around it.' },
    { key: 'element', name: 'Element', match: ['element', 'elements'], def: 'A kind of atom, set by how many protons it has. 1 proton is hydrogen, 6 is carbon, 92 is uranium. There are 118 known elements.' },
    { key: 'proton', name: 'Proton', match: ['proton', 'protons'], def: 'A particle with a positive electric charge in the nucleus. The number of protons decides which element an atom is.' },
    { key: 'neutron', name: 'Neutron', match: ['neutron', 'neutrons'], def: 'A particle with no charge in the nucleus. Neutrons help glue the nucleus together. Alone, a neutron decays in about 15 minutes.' },
    { key: 'electron', name: 'Electron', match: ['electron', 'electrons'], def: 'A very light particle with a negative charge. Electrons surround the nucleus and do all of chemistry: bonds are shared or swapped electrons.' },
    { key: 'positron', name: 'Positron', match: ['positron', 'positrons'], def: 'The antimatter twin of the electron, with a positive charge. When a positron meets an electron, both vanish into two gamma rays.' },
    { key: 'nucleus', name: 'Nucleus', match: ['nucleus', 'nuclei', 'nuclide'], def: 'The tiny, heavy centre of an atom made of protons and neutrons. It holds almost all the atom\'s mass in a space 100,000 times smaller than the atom.' },
    { key: 'isotope', name: 'Isotope', match: ['isotope', 'isotopes'], def: 'Versions of the same element with different numbers of neutrons. Carbon-12 and carbon-14 are both carbon; carbon-14 has two extra neutrons.' },
    { key: 'ion', name: 'Ion', match: ['ion', 'ions', 'cation', 'anion'], def: 'An atom with more or fewer electrons than protons, so it has an electric charge. Fewer electrons: a positive ion (cation). More: a negative ion (anion).' },
    { key: 'atomic-number', name: 'Atomic number', match: ['atomic number'], def: 'The number of protons in an atom\'s nucleus. It decides the element.' },
    { key: 'mass-number', name: 'Mass number', match: ['mass number'], def: 'Protons plus neutrons. Carbon-14 has a mass number of 14.' },
    { key: 'shell', name: 'Electron shell', match: ['electron shells', 'electron shell', 'shells', 'shell'], def: 'The layers electrons sit in around the nucleus. Inner shells hold few electrons (2, then 8); the outermost shell decides how the atom bonds.' },
    { key: 'config', name: 'Electron configuration', match: ['electron configuration'], def: 'A shorthand for where an atom\'s electrons sit, like 1s2 2s2 2p4 for oxygen: the shell number, the sub-shell letter, and how many electrons it holds.' },
    { key: 'gamma', name: 'Gamma ray', match: ['gamma rays', 'gamma ray', 'gamma'], def: 'Very high-energy light. It is released when matter and antimatter annihilate, and in many nuclear reactions.' },
    { key: 'annihilation', name: 'Annihilation', match: ['annihilate', 'annihilation', 'annihilates'], def: 'When a particle meets its antimatter twin, both disappear and their mass turns completely into energy, as E = mc² says.' },

    // nuclear physics
    { key: 'binding', name: 'Binding energy', match: ['binding energy'], def: 'The energy that holds a nucleus together, which you would have to add to pull it apart. Per particle, it peaks near iron, which is why stars release energy fusing light elements up to iron.' },
    { key: 'mev', name: 'MeV', match: ['MeV'], def: 'Mega-electronvolt: a unit of energy for nuclear reactions. One MeV is about a million times more than a typical chemical bond.' },
    { key: 'beta-minus', name: 'Beta-minus decay', match: ['beta-minus decay', 'beta-minus', 'β−'], def: 'A neutron in the nucleus turns into a proton and shoots out an electron (and an antineutrino). The atom becomes the next element up.' },
    { key: 'beta-plus', name: 'Beta-plus decay / electron capture', match: ['beta-plus decay', 'beta-plus', 'electron capture', 'β+'], def: 'A proton in the nucleus turns into a neutron, either by giving off a positron or by swallowing one of the atom\'s own electrons. The atom becomes the element one below.' },
    { key: 'alpha', name: 'Alpha decay', match: ['alpha decay', 'alpha particle', 'alpha'], def: 'A heavy nucleus throws out a helium-4 nucleus (2 protons + 2 neutrons). The atom becomes the element two below.' },
    { key: 'fission', name: 'Fission', match: ['fission'], def: 'A very heavy nucleus splitting into two smaller ones, releasing a lot of energy. Nuclear power plants use the fission of uranium-235.' },
    { key: 'fusion', name: 'Fusion', match: ['fusion', 'fuse', 'fused', 'fusing'], def: 'Light nuclei joining into a heavier one, releasing energy. Stars shine by fusing hydrogen into helium.' },
    { key: 'half-life', name: 'Half-life', match: ['half-life', 'half-lives'], def: 'The time it takes for half of a pile of radioactive atoms to decay. Carbon-14\'s half-life is about 5,730 years.' },
    { key: 'unbound', name: 'Unbound', match: ['unbound', 'drips off', 'drip line'], def: 'A combination of protons and neutrons that cannot hold together at all: it falls apart almost instantly, in far less than a trillionth of a second.' },
    { key: 'coulomb', name: 'Coulomb barrier', match: ['Coulomb barrier'], def: 'The electric push between two positive nuclei that stops them touching. To fuse, they must hit hard enough to get over it (or tunnel through it).' },
    { key: 'tunnelling', name: 'Quantum tunnelling', match: ['quantum tunnelling', 'tunnelling'], def: 'A quantum effect that lets particles sometimes slip through an energy barrier they could not climb over. It is why the Sun can fuse hydrogen at "only" 15 million °C.' },
    { key: 'liquid-drop', name: 'Liquid-drop model', match: ['liquid-drop model'], def: 'A 1935 formula (by Weizsäcker and Bethe) that treats the nucleus like a drop of liquid to estimate its binding energy. Good for most nuclei, rough for the lightest ones.' },
    { key: 'stable', name: 'Stable', match: ['stable'], def: 'Will not decay on its own, as far as we can measure. Most atoms around you are stable.' },
    { key: 'radioactive', name: 'Radioactive', match: ['radioactive', 'decays', 'decay'], def: 'Unstable: the nucleus will change on its own at some point, giving off radiation and often turning into another element.' },

    // chemistry
    { key: 'molecule', name: 'Molecule', match: ['molecule', 'molecules'], def: 'Two or more atoms held together by shared electrons, like H₂O (water) or O₂ (the oxygen you breathe).' },
    { key: 'bond', name: 'Chemical bond', match: ['chemical bond', 'bonds', 'bond', 'bonded'], def: 'What holds atoms together: electrons shared between atoms (covalent), handed from one to another (ionic), or pooled among many (metallic).' },
    { key: 'covalent', name: 'Covalent bond', match: ['covalent'], def: 'Two atoms sharing a pair of electrons. A double bond shares two pairs, a triple bond three; more sharing means a shorter, stronger bond.' },
    { key: 'double', name: 'Double / triple bond', match: ['double bond', 'triple bond', 'double', 'triple'], def: 'Two or three pairs of electrons shared between the same two atoms. Oxygen gas (O=O) has a double bond; nitrogen gas (N≡N) a very strong triple bond.' },
    { key: 'ionic', name: 'Ionic bond', match: ['ionic'], def: 'One atom hands electrons to another, making a positive and a negative ion that attract. Table salt (sodium chloride) is ionic; as a solid it forms a crystal.' },
    { key: 'metallic', name: 'Metallic bond', match: ['metallic', 'alloy', 'alloys'], def: 'Metal atoms pool their outer electrons into a shared "sea". This is why metals conduct electricity and can be bent. Mixed metals make an alloy, like bronze.' },
    { key: 'lattice', name: 'Crystal lattice', match: ['crystal lattice', 'crystal', 'lattice'], def: 'A huge, repeating 3D grid of atoms or ions. Salt grains and metals are crystals; the game shows one small piece.' },
    { key: 'valence', name: 'Valence', match: ['valence', 'valences'], def: 'How many bonds an atom usually makes: hydrogen 1, oxygen 2, nitrogen 3, carbon 4. Some atoms, like sulfur, can make more.' },
    { key: 'electronegativity', name: 'Electronegativity', match: ['electronegativity'], def: 'How strongly an atom pulls shared electrons towards itself (Pauling scale). Fluorine pulls hardest (3.98). A big difference between two atoms makes an ionic bond.' },
    { key: 'oxidation', name: 'Oxidation state', match: ['oxidation states', 'oxidation state'], def: 'The charge an atom would have if all its bonds were ionic. Iron is often +2 or +3; oxygen is usually −2.' },
    { key: 'radical', name: 'Radical', match: ['radical', 'radicals', 'unpaired'], def: 'A molecule with an unpaired electron. Radicals are very reactive and usually grab another atom quickly.' },
    { key: 'isomer', name: 'Isomer', match: ['isomer', 'isomers', 'arrangement'], def: 'Molecules with the same atoms arranged differently, which can behave completely differently. Try "Rearrange" to see another one.' },
    { key: 'noble', name: 'Noble gas', match: ['noble gas', 'noble gases'], def: 'Helium, neon, argon, krypton, xenon, radon: their outer shell is full, so they almost never bond. Xenon can be forced to bond with fluorine or oxygen.' },
    { key: 'smiles', name: 'SMILES', match: ['SMILES'], def: 'A way of writing a molecule as one line of text, like O=C=O for carbon dioxide. Chemistry software and databases use it.' },
    { key: 'pubchem', name: 'PubChem', match: ['PubChem'], def: 'A free public chemistry database run by the US National Institutes of Health, with over 100 million compounds. The game asks it whether your molecule is known to science.' },
    { key: 'rdkit', name: 'RDKit', match: ['RDKit'], def: 'Open-source chemistry software used by scientists worldwide. The game uses it to check your molecule and draw its structure.' },
    { key: 'periodic', name: 'Periodic table', match: ['periodic table'], def: 'All 118 elements arranged by atomic number, so elements in the same column behave alike. Dmitri Mendeleev published the first version in 1869.' },

    // thermodynamics
    { key: 'enthalpy', name: 'Enthalpy (ΔH)', match: ['enthalpy', 'ΔH'], def: 'Heat energy. Forming bonds releases energy, so ΔH is negative: the atoms "want" to stick. Breaking bonds costs energy.' },
    { key: 'entropy', name: 'Entropy (ΔS)', match: ['entropy', 'ΔS', 'disorder'], def: 'A measure of how many ways things can be arranged. Atoms flying freely have far more possible arrangements than atoms locked in a molecule, so bonding lowers entropy (ΔS negative). Nature tends towards higher entropy.' },
    { key: 'gibbs', name: 'Gibbs free energy (ΔG)', match: ['Gibbs free energy', 'free energy', 'ΔG'], def: 'The deciding number: ΔG = ΔH − T×ΔS. If ΔG is negative, the molecule holds together; if positive, it falls apart. Temperature T sets how much entropy matters.' },
    { key: 'tug', name: 'Energy vs entropy', match: ['energy vs entropy', 'tug-of-war'], def: 'The contest at the heart of chemistry: bonds pull atoms together (energy), while the urge to spread out pulls them apart (entropy). Heat gives entropy more power, so everything breaks apart if it gets hot enough.' },
    { key: 'kelvin', name: 'Kelvin (K)', match: ['kelvin', 'K'], def: 'Temperature measured from absolute zero, the coldest possible. 0 K = −273 °C. Room temperature is about 298 K; the Sun\'s surface about 5,800 K.' },
    { key: 'absolute-zero', name: 'Absolute zero', match: ['absolute zero'], def: '0 kelvin (−273.15 °C), where particles have the least possible motion. Nothing can be cooled below it.' },
    { key: 'kjmol', name: 'kJ/mol', match: ['kJ/mol', 'J/mol·K'], def: 'Energy per mole. A mole is 6.022 × 10²³ particles, so kJ/mol tells you the energy for a large pile of molecules. J/mol·K is the unit for entropy.' },
    { key: 'equilibrium', name: 'Equilibrium', match: ['equilibrium'], def: 'The balance point where molecules break apart and re-form at the same rate. The share that stays intact depends on ΔG and temperature.' },
    { key: 'phase', name: 'State of matter', match: ['solid', 'liquid', 'gas', 'melting point', 'boiling point', 'melts', 'boils'], def: 'Solid, liquid or gas. Heating gives particles more energy (and entropy wins more), so solids melt at the melting point and liquids boil at the boiling point.' },
    { key: 'estimate', name: 'Estimate', match: ['estimate', 'estimated'], def: 'Worked out from general rules (average bond energies and the ideal-gas formulas for entropy) rather than measured for this exact molecule. Usually close, sometimes off by 10-30%.' },
  ];
  const byKey = {}, alias = {};
  for (const t of TERMS) { byKey[t.key] = t; for (const m of t.match) alias[m.toLowerCase()] = t.key; }
  const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const pattern = new RegExp(`(?<![\\p{L}\\p{N}-])(${Object.keys(alias).sort((a, b) => b.length - a.length).map(esc).join('|')})(?![\\p{L}\\p{N}-])`, 'giu');
  function tokenize(text) {
    const out = [], seen = new Set();
    let last = 0, m;
    pattern.lastIndex = 0;
    while ((m = pattern.exec(text))) {
      const key = alias[m[0].toLowerCase()];
      // single-letter K only when it is a unit after a number
      if (key === 'kelvin' && m[0] === 'K' && !/\d\s?$/.test(text.slice(0, m.index))) continue;
      if (key === 'kelvin' && m[0] === 'k') continue;
      if (seen.has(key)) continue;
      seen.add(key);
      if (m.index > last) out.push(text.slice(last, m.index));
      out.push({ text: m[0], key });
      last = m.index + m[0].length;
    }
    if (last < text.length) out.push(text.slice(last));
    return out;
  }
  global.Glossary = { TERMS, byKey, tokenize };
})(window);
