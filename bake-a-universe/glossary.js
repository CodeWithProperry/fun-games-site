/* Bake a Universe: the Cosmic Dictionary.
 * Every science word the game shows is listed here in plain words.
 * `match` lists the exact words in the game text that link to the entry. */
(function (global) {
  'use strict';

  const TERMS = [
    { key: 'universe', name: 'Universe', match: ['universe', 'universes'],
      def: 'Everything that exists: all of space and time, and all the matter and energy in it.' },
    { key: 'big-bang', name: 'Big Bang', match: ['Big Bang', 'bang', 'bangs'],
      def: 'How our universe began, about 13.8 billion years ago: everything started extremely hot and dense, and space began to stretch. It was not an explosion in space; space itself expanded.' },
    { key: 'seed', name: 'Seed', match: ['seed'],
      def: 'A random code that decides the small details. The same seed and the same dials always bake exactly the same universe, which is why a shared link replays it.' },
    { key: 'matter', name: 'Matter', match: ['matter'],
      def: 'The stuff everything is made of: atoms, and so planets, stars and you. On screen, matter particles are blue.' },
    { key: 'antimatter', name: 'Antimatter', match: ['antimatter'],
      def: 'A mirror-image twin of matter with the opposite electric charge. When a matter particle meets its antimatter twin, both vanish and turn into light. On screen, antimatter particles are orange.' },
    { key: 'annihilation', name: 'Annihilation', match: ['annihilation', 'annihilate', 'annihilated', 'annihilates'],
      def: 'What happens when matter meets antimatter: both disappear completely and their energy becomes a flash of light. Only matter that has no antimatter partner survives.' },
    { key: 'leftover', name: 'Leftover matter', match: ['leftover matter', 'matter left over'],
      def: 'The small surplus of matter that had no antimatter partner, so it survived annihilation. In our universe it was about 1 extra particle per billion pairs, and everything that exists today is made of it.' },
    { key: 'expansion', name: 'Expansion', match: ['expansion', 'expanding', 'stretching', 'stretches', 'stretched'],
      def: 'Space itself growing, which carries everything further apart over time. The expansion dial sets how fast space stretches.' },
    { key: 'inflation', name: 'Inflation', match: ['inflation'],
      def: 'A tiny moment just after the Big Bang when space grew unimaginably fast, from smaller than an atom to bigger than a galaxy in a fraction of a second.' },
    { key: 'gravity', name: 'Gravity', match: ['gravity'],
      def: 'The pull that every bit of matter has on every other bit. It gathers gas into stars, and stars into galaxies. Too weak and nothing gathers; too strong and everything falls back together.' },
    { key: 'tug', name: 'Tug-of-war', match: ['tug-of-war'],
      def: 'This game\'s name for the contest between expansion (pushing things apart) and gravity (pulling them together). Which side wins decides how your universe ends.' },
    { key: 'plasma', name: 'Quark soup (plasma)', match: ['quark soup', 'plasma', 'soup'],
      def: 'In the first moments it was too hot for atoms to exist, so everything was a glowing mix of loose particles called a plasma.' },
    { key: 'quark', name: 'Quark', match: ['quark', 'quarks'],
      def: 'One of the tiniest building blocks of matter. Three quarks make a proton or a neutron, the parts of an atom\'s centre.' },
    { key: 'first-light', name: 'First light', match: ['first light', 'fog clears', 'recombination'],
      def: 'About 380,000 years after the Big Bang the universe cooled enough for atoms to form. The glowing fog cleared and light could travel freely for the first time.' },
    { key: 'cmb', name: 'Cosmic microwave background', match: ['cosmic microwave background', 'afterglow'],
      def: 'The faint afterglow of the Big Bang, released at first light and still arriving from every direction today. The mottled pattern on screen is a picture of it.' },
    { key: 'dark-ages', name: 'Dark ages', match: ['dark ages'],
      def: 'The long, dark stretch after first light and before the first stars switched on, when there was nothing to shine.' },
    { key: 'atom', name: 'Atom', match: ['atom', 'atoms'],
      def: 'The smallest piece of a chemical element, like hydrogen, carbon or iron. A tiny centre (nucleus) with electrons around it.' },
    { key: 'star', name: 'Star', match: ['star', 'stars'],
      def: 'A huge ball of gas squeezed by its own gravity until its core is hot enough for nuclear fusion, which makes it shine.' },
    { key: 'fusion', name: 'Nuclear fusion', match: ['fusion', 'fuse', 'ignite'],
      def: 'Light atoms squeezed together so hard they join into heavier ones, releasing huge energy. This is how stars shine.' },
    { key: 'galaxy', name: 'Galaxy', match: ['galaxy', 'galaxies'],
      def: 'A giant collection of billions of stars, gas and dust held together by gravity, often in a spiral. Ours is the Milky Way.' },
    { key: 'supernova', name: 'Supernova', match: ['supernova', 'supernovae'],
      def: 'The enormous explosion of a big star at the end of its life. It scatters heavy elements, like the iron in your blood, into space to make new stars and planets.' },
    { key: 'elements', name: 'Elements', match: ['elements', 'heavy elements'],
      def: 'The basic kinds of atoms, such as hydrogen, oxygen, carbon and gold. The Big Bang made mostly hydrogen and helium; stars made almost all the rest.' },
    { key: 'planet', name: 'Planet', match: ['planet', 'planets'],
      def: 'A large ball of rock or gas that orbits a star. Rocky planets with liquid water are the best places we know for life.' },
    { key: 'orbit', name: 'Orbit', match: ['orbit', 'orbits', 'orbiting'],
      def: 'The curved path one object follows around another because of gravity, like Earth around the Sun.' },
    { key: 'life', name: 'Life', match: ['life'],
      def: 'Living things. In this game a universe "makes life" when stars live long enough, and enough matter survives, for a planet with oceans to form.' },
    { key: 'pale-blue-dot', name: 'Pale blue dot', match: ['pale blue dot'],
      def: 'Carl Sagan\'s name for a 1990 photo of Earth taken by the Voyager 1 probe from about 6 billion km away, where Earth is a tiny speck of light.' },
    { key: 'big-crunch', name: 'Big Crunch', match: ['Big Crunch', 'crunch', 'crunched'],
      def: 'A possible ending where gravity wins: expansion slows, stops and reverses, and everything falls back together into one hot point.' },
    { key: 'big-freeze', name: 'Big Freeze', match: ['Big Freeze', 'freeze'],
      def: 'A possible ending where expansion wins: everything drifts further apart, stars burn out, and the universe becomes cold and dark forever.' },
    { key: 'light-universe', name: 'Universe of pure light', match: ['pure light'],
      def: 'This game\'s ending for when matter and antimatter were perfectly balanced: they annihilate completely, so nothing is left to build atoms or stars, only light.' },
    { key: 'multiverse', name: 'Multiverse', match: ['multiverse'],
      def: 'The idea that there could be many universes. Here it is your collection of every universe you have baked.' },
    { key: 'billion-years', name: 'Billion years', match: ['billion years', 'trillion years', 'million years'],
      def: 'A million is 1,000 thousand; a billion is 1,000 million; a trillion is 1,000 billion. Our universe is about 13.8 billion years old.' },
    { key: 'tiny-time', name: '10⁻³² seconds', match: ['10⁻³² seconds'],
      def: 'A decimal point, then 31 zeros, then a 1, of a second. Far, far shorter than the blink of an eye.' },
    { key: 'microsecond', name: 'Microsecond', match: ['microsecond'],
      def: 'One millionth of a second.' },
    { key: 'nuclei', name: 'Nucleus (plural: nuclei)', match: ['first nuclei', 'nuclei', 'nucleus'],
      def: 'The tiny, heavy centre of an atom, made of protons and neutrons. The first nuclei formed in the first few minutes, before there were any whole atoms.' },
    { key: 'hydrogen', name: 'Hydrogen', match: ['hydrogen'],
      def: 'The simplest and most common element: one proton and one electron. About three quarters of all ordinary matter is hydrogen, and it is the main fuel of stars.' },
    { key: 'helium', name: 'Helium', match: ['helium'],
      def: 'The second simplest element. The Big Bang made about one quarter of all ordinary matter into helium; stars make more of it by fusing hydrogen.' },
    { key: 'cosmic-web', name: 'Cosmic web', match: ['cosmic web'],
      def: 'The vast pattern of thin threads (filaments) of gas and dark matter that gravity builds across the universe. Galaxies form where the threads meet.' },
    { key: 'dark-energy', name: 'Dark energy', match: ['dark energy'],
      def: 'An unknown form of energy that makes the expansion of our universe speed up. It makes up about two thirds of everything, and nobody yet knows what it is.' },
    { key: 'red-dwarf', name: 'Red dwarf', match: ['red dwarfs', 'red dwarf'],
      def: 'A small, cool, dim star. Red dwarfs are the most common stars and burn their fuel so slowly they can shine for trillions of years.' },
    { key: 'positron', name: 'Positron', match: ['positron'],
      def: 'The antimatter twin of the electron: the same mass, but a positive electric charge. It was the first antimatter particle ever found.' },
    { key: 'nebula', name: 'Nebula', match: ['Crab Nebula', 'nebula'],
      def: 'A cloud of gas and dust in space. Some are where new stars are born; others, like the Crab Nebula, are the glowing remains of exploded stars.' },
    { key: 'jwst', name: 'James Webb Space Telescope', match: ['James Webb Space Telescope'],
      def: 'A large infrared space telescope launched on 25 December 2021. It can see the faint light of some of the very first galaxies.' },
    { key: 'collider', name: 'Particle collider', match: ['Large Hadron Collider', 'collider'],
      def: 'A giant machine that smashes particles together at nearly the speed of light, briefly recreating conditions from just after the Big Bang.' },
    { key: 'light-speed', name: 'Faster than light', match: ['faster than light'],
      def: 'Nothing can move through space faster than light, but space itself can stretch faster than that, which is what happened during inflation.' },
  ];

  const byKey = {};
  const alias = {};
  for (const t of TERMS) {
    byKey[t.key] = t;
    for (const m of t.match) alias[m.toLowerCase()] = t.key;
  }
  const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const pattern = new RegExp(`(?<![\\p{L}-])(${Object.keys(alias).sort((a, b) => b.length - a.length).map(escape).join('|')})(?![\\p{L}-])`, 'giu');

  /** Split text into plain strings and {text, key} term hits. Each term links once per text. */
  function tokenize(text) {
    const out = [], seen = new Set();
    let last = 0;
    pattern.lastIndex = 0;
    let m;
    while ((m = pattern.exec(text))) {
      const key = alias[m[0].toLowerCase()];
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
