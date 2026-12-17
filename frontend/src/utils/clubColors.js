// Every club has one colour. The shop uses it for the club's filter button,
// the panel behind its product photos and its product pictures in /public/products.
// The colours follow the palette Le Corbusier used for Chandigarh's buildings.
const COLOURS = {
  ultramarine: { ink: '#2D47A6', tint: '#E4E9F7' },
  ochre: { ink: '#B4761A', tint: '#F6EAD2' },
  green: { ink: '#2E7553', tint: '#DDEEE4' },
  crimson: { ink: '#A3323F', tint: '#F5E0E3' },
  cerulean: { ink: '#2B7AA3', tint: '#DCECF5' },
  plum: { ink: '#683E78', tint: '#ECE2F1' },
  graphite: { ink: '#3A3F47', tint: '#E5E7EA' },
  sun: { ink: '#B98E0C', tint: '#F8EFC9' },
};

const COLOUR_OF_CLUB = {
  PECFEST: 'crimson',
  'ACM-CSS': 'ultramarine',
  'Entrepreneurship Cell': 'ochre',
  'IEEE Student Branch': 'cerulean',
  'Robotics Society': 'graphite',
  'Dramatics Club': 'plum',
  'Music Club': 'sun',
  'Art and Photography Club': 'crimson',
  'Speakers Association and Study Circle': 'green',
  'English Editorial Board': 'ultramarine',
  'SAE PEC': 'ochre',
  'ASME PEC': 'graphite',
  'NSS PEC': 'cerulean',
  'Rotaract Club': 'plum',
  'Energy and Environment Society': 'green',
  'Aeromodelling Club': 'sun',
  'ASCE PEC Chapter': 'ultramarine',
  'Astronomy and Space Physics Society': 'plum',
  'Career Development and Guidance Centre': 'cerulean',
  'PEC Gaming Community': 'crimson',
};

// Returns { ink, tint } for a club name.
export function clubColor(clubName) {
  const colourName = COLOUR_OF_CLUB[clubName];
  if (colourName) {
    return COLOURS[colourName];
  }
  // A club added later by an admin: pick a colour from its name length, so it is always the same one.
  const names = Object.keys(COLOURS);
  const length = (clubName || '').length;
  return COLOURS[names[length % names.length]];
}
