export interface CountryEntry {
  code: string;
  name: string;
  cities: { name: string; region?: string; pop: number }[];
}

export const WORLD_PLACES: CountryEntry[] = [
  {
    code: 'GB',
    name: 'United Kingdom',
    cities: [
      { name: 'London', region: 'England', pop: 9000000 },
      { name: 'Birmingham', region: 'West Midlands', pop: 1150000 },
      { name: 'Manchester', region: 'Greater Manchester', pop: 560000 },
      { name: 'Leeds', region: 'West Yorkshire', pop: 520000 },
      { name: 'Glasgow', region: 'Scotland', pop: 635000 },
      { name: 'Edinburgh', region: 'Scotland', pop: 525000 },
      { name: 'Bristol', region: 'England', pop: 472000 },
      { name: 'Liverpool', region: 'Merseyside', pop: 496000 },
      { name: 'Sheffield', region: 'South Yorkshire', pop: 556000 },
      { name: 'Newcastle', region: 'Tyne and Wear', pop: 302000 },
      { name: 'Nottingham', region: 'East Midlands', pop: 325000 },
      { name: 'Cardiff', region: 'Wales', pop: 365000 },
      { name: 'Belfast', region: 'Northern Ireland', pop: 345000 },
      { name: 'Brighton', region: 'East Sussex', pop: 277000 },
      { name: 'Bath', region: 'Somerset', pop: 101000 },
      { name: 'Oxford', region: 'Oxfordshire', pop: 162000 },
      { name: 'Cambridge', region: 'Cambridgeshire', pop: 145000 },
      { name: 'York', region: 'North Yorkshire', pop: 211000 },
    ],
  },
  {
    code: 'US',
    name: 'United States',
    cities: [
      { name: 'New York', region: 'NY', pop: 8336000 },
      { name: 'Los Angeles', region: 'CA', pop: 3822000 },
      { name: 'Chicago', region: 'IL', pop: 2665000 },
      { name: 'Houston', region: 'TX', pop: 2302000 },
      { name: 'Phoenix', region: 'AZ', pop: 1644000 },
      { name: 'Philadelphia', region: 'PA', pop: 1567000 },
      { name: 'San Antonio', region: 'TX', pop: 1472000 },
      { name: 'San Diego', region: 'CA', pop: 1381000 },
      { name: 'Dallas', region: 'TX', pop: 1299000 },
      { name: 'Austin', region: 'TX', pop: 975000 },
      { name: 'San Francisco', region: 'CA', pop: 808000 },
      { name: 'Seattle', region: 'WA', pop: 749000 },
      { name: 'Denver', region: 'CO', pop: 713000 },
      { name: 'Boston', region: 'MA', pop: 650000 },
      { name: 'Nashville', region: 'TN', pop: 683000 },
      { name: 'Portland', region: 'OR', pop: 635000 },
      { name: 'Miami', region: 'FL', pop: 449000 },
      { name: 'Atlanta', region: 'GA', pop: 499000 },
      { name: 'Brooklyn', region: 'NY', pop: 2600000 },
      { name: 'Minneapolis', region: 'MN', pop: 425000 },
    ],
  },
  {
    code: 'CA',
    name: 'Canada',
    cities: [
      { name: 'Toronto', region: 'ON', pop: 2794000 },
      { name: 'Montreal', region: 'QC', pop: 1762000 },
      { name: 'Vancouver', region: 'BC', pop: 662000 },
      { name: 'Calgary', region: 'AB', pop: 1306000 },
      { name: 'Edmonton', region: 'AB', pop: 1010000 },
      { name: 'Ottawa', region: 'ON', pop: 1017000 },
      { name: 'Winnipeg', region: 'MB', pop: 749000 },
      { name: 'Halifax', region: 'NS', pop: 440000 },
      { name: 'Victoria', region: 'BC', pop: 91000 },
    ],
  },
  {
    code: 'AU',
    name: 'Australia',
    cities: [
      { name: 'Sydney', region: 'NSW', pop: 5312000 },
      { name: 'Melbourne', region: 'VIC', pop: 5078000 },
      { name: 'Brisbane', region: 'QLD', pop: 2560000 },
      { name: 'Perth', region: 'WA', pop: 2125000 },
      { name: 'Adelaide', region: 'SA', pop: 1376000 },
      { name: 'Gold Coast', region: 'QLD', pop: 679000 },
      { name: 'Canberra', region: 'ACT', pop: 453000 },
      { name: 'Hobart', region: 'TAS', pop: 247000 },
    ],
  },
  {
    code: 'FR',
    name: 'France',
    cities: [
      { name: 'Paris', region: 'Île-de-France', pop: 2161000 },
      { name: 'Marseille', region: 'Provence', pop: 873000 },
      { name: 'Lyon', region: 'Auvergne-Rhône-Alpes', pop: 522000 },
      { name: 'Toulouse', region: 'Occitanie', pop: 498000 },
      { name: 'Nice', region: 'Côte d’Azur', pop: 343000 },
      { name: 'Bordeaux', region: 'Nouvelle-Aquitaine', pop: 260000 },
      { name: 'Nantes', region: 'Pays de la Loire', pop: 320000 },
      { name: 'Lille', region: 'Hauts-de-France', pop: 236000 },
    ],
  },
  {
    code: 'DE',
    name: 'Germany',
    cities: [
      { name: 'Berlin', pop: 3669000 },
      { name: 'Hamburg', pop: 1852000 },
      { name: 'Munich', pop: 1488000 },
      { name: 'Cologne', pop: 1083000 },
      { name: 'Frankfurt', pop: 764000 },
      { name: 'Stuttgart', pop: 630000 },
      { name: 'Düsseldorf', pop: 620000 },
      { name: 'Leipzig', pop: 597000 },
    ],
  },
  {
    code: 'ES',
    name: 'Spain',
    cities: [
      { name: 'Madrid', pop: 3223000 },
      { name: 'Barcelona', pop: 1620000 },
      { name: 'Valencia', pop: 792000 },
      { name: 'Seville', pop: 688000 },
      { name: 'Málaga', pop: 578000 },
      { name: 'Bilbao', pop: 346000 },
      { name: 'Palma', pop: 416000 },
    ],
  },
  {
    code: 'IT',
    name: 'Italy',
    cities: [
      { name: 'Rome', pop: 2873000 },
      { name: 'Milan', pop: 1396000 },
      { name: 'Naples', pop: 962000 },
      { name: 'Turin', pop: 870000 },
      { name: 'Florence', pop: 367000 },
      { name: 'Bologna', pop: 391000 },
      { name: 'Venice', pop: 258000 },
    ],
  },
  {
    code: 'PT',
    name: 'Portugal',
    cities: [
      { name: 'Lisbon', pop: 544000 },
      { name: 'Porto', pop: 231000 },
      { name: 'Braga', pop: 193000 },
      { name: 'Coimbra', pop: 140000 },
      { name: 'Faro', pop: 67000 },
    ],
  },
  {
    code: 'NL',
    name: 'Netherlands',
    cities: [
      { name: 'Amsterdam', pop: 872000 },
      { name: 'Rotterdam', pop: 651000 },
      { name: 'The Hague', pop: 548000 },
      { name: 'Utrecht', pop: 361000 },
      { name: 'Eindhoven', pop: 238000 },
    ],
  },
  {
    code: 'IE',
    name: 'Ireland',
    cities: [
      { name: 'Dublin', pop: 592000 },
      { name: 'Cork', pop: 224000 },
      { name: 'Galway', pop: 84000 },
      { name: 'Limerick', pop: 102000 },
    ],
  },
  {
    code: 'NZ',
    name: 'New Zealand',
    cities: [
      { name: 'Auckland', pop: 1657000 },
      { name: 'Wellington', pop: 418000 },
      { name: 'Christchurch', pop: 389000 },
      { name: 'Queenstown', pop: 28000 },
    ],
  },
  {
    code: 'CH',
    name: 'Switzerland',
    cities: [
      { name: 'Zurich', pop: 421000 },
      { name: 'Geneva', pop: 203000 },
      { name: 'Basel', pop: 173000 },
      { name: 'Bern', pop: 134000 },
    ],
  },
  {
    code: 'SE',
    name: 'Sweden',
    cities: [
      { name: 'Stockholm', pop: 975000 },
      { name: 'Gothenburg', pop: 583000 },
      { name: 'Malmö', pop: 347000 },
    ],
  },
  {
    code: 'NO',
    name: 'Norway',
    cities: [
      { name: 'Oslo', pop: 709000 },
      { name: 'Bergen', pop: 286000 },
      { name: 'Trondheim', pop: 210000 },
    ],
  },
  {
    code: 'DK',
    name: 'Denmark',
    cities: [
      { name: 'Copenhagen', pop: 638000 },
      { name: 'Aarhus', pop: 285000 },
      { name: 'Odense', pop: 180000 },
    ],
  },
  {
    code: 'BE',
    name: 'Belgium',
    cities: [
      { name: 'Brussels', pop: 1222000 },
      { name: 'Antwerp', pop: 529000 },
      { name: 'Ghent', pop: 263000 },
    ],
  },
  {
    code: 'AT',
    name: 'Austria',
    cities: [
      { name: 'Vienna', pop: 1931000 },
      { name: 'Graz', pop: 291000 },
      { name: 'Salzburg', pop: 155000 },
    ],
  },
  {
    code: 'JP',
    name: 'Japan',
    cities: [
      { name: 'Tokyo', pop: 13960000 },
      { name: 'Osaka', pop: 2752000 },
      { name: 'Kyoto', pop: 1465000 },
      { name: 'Fukuoka', pop: 1612000 },
    ],
  },
  {
    code: 'SG',
    name: 'Singapore',
    cities: [{ name: 'Singapore', pop: 5686000 }],
  },
  {
    code: 'AE',
    name: 'United Arab Emirates',
    cities: [
      { name: 'Dubai', pop: 3331000 },
      { name: 'Abu Dhabi', pop: 1483000 },
      { name: 'Sharjah', pop: 1405000 },
    ],
  },
  {
    code: 'EG',
    name: 'Egypt',
    cities: [
      { name: 'Cairo', region: 'Cairo', pop: 9900000 },
      { name: 'Alexandria', region: 'Alexandria', pop: 5200000 },
      { name: 'Giza', region: 'Giza', pop: 4200000 },
      { name: 'Shubra El Kheima', region: 'Qalyubia', pop: 1200000 },
      { name: 'Port Said', region: 'Port Said', pop: 780000 },
      { name: 'Suez', region: 'Suez', pop: 740000 },
      { name: 'Mansoura', region: 'Dakahlia', pop: 630000 },
      { name: 'Tanta', region: 'Gharbia', pop: 570000 },
      { name: 'El-Mahalla El-Kubra', region: 'Gharbia', pop: 540000 },
      { name: 'Asyut', region: 'Asyut', pop: 520000 },
      { name: 'Faiyum', region: 'Faiyum', pop: 470000 },
      { name: 'Ismailia', region: 'Ismailia', pop: 430000 },
      { name: 'Zagazig', region: 'Sharqia', pop: 420000 },
      { name: 'Damietta', region: 'Damietta', pop: 350000 },
      { name: 'Aswan', region: 'Aswan', pop: 350000 },
      { name: 'New Cairo', region: 'Cairo', pop: 300000 },
      { name: '6th of October City', region: 'Giza', pop: 350000 },
      { name: '10th of Ramadan City', region: 'Sharqia', pop: 280000 },
      { name: 'Sadat City', region: 'Monufia', pop: 220000 },
      { name: 'Luxor', region: 'Luxor', pop: 260000 },
      { name: 'Hurghada', region: 'Red Sea', pop: 210000 },
      { name: 'Sharm El Sheikh', region: 'South Sinai', pop: 120000 },
    ],
  },
  {
    code: 'ZA',
    name: 'South Africa',
    cities: [
      { name: 'Cape Town', pop: 4618000 },
      { name: 'Johannesburg', pop: 5635000 },
      { name: 'Durban', pop: 3442000 },
    ],
  },
  {
    code: 'BR',
    name: 'Brazil',
    cities: [
      { name: 'São Paulo', pop: 12325000 },
      { name: 'Rio de Janeiro', pop: 6748000 },
      { name: 'Curitiba', pop: 1948000 },
      { name: 'Belo Horizonte', pop: 2521000 },
    ],
  },
  {
    code: 'MX',
    name: 'Mexico',
    cities: [
      { name: 'Mexico City', pop: 9209000 },
      { name: 'Guadalajara', pop: 1385000 },
      { name: 'Monterrey', pop: 1142000 },
    ],
  },
];

export function listCountries(): { code: string; name: string }[] {
  return WORLD_PLACES.map((c) => ({ code: c.code, name: c.name })).sort((a, b) =>
    a.name.localeCompare(b.name)
  );
}

export function searchTowns(countryNameOrCode: string, query: string, limit = 12) {
  const cQuery = (countryNameOrCode || '').trim().toLowerCase();
  const country = WORLD_PLACES.find(
    (c) => c.name.toLowerCase() === cQuery || c.code.toLowerCase() === cQuery
  );
  const pool = country ? country.cities : WORLD_PLACES.flatMap((c) => c.cities.map((city) => ({ ...city, country: c.name })));
  const q = (query || '').trim().toLowerCase();
  const matches = pool.filter((city) => !q || city.name.toLowerCase().includes(q));
  matches.sort((a, b) => {
    if (q) {
      const aStarts = a.name.toLowerCase().startsWith(q) ? 0 : 1;
      const bStarts = b.name.toLowerCase().startsWith(q) ? 0 : 1;
      if (aStarts !== bStarts) return aStarts - bStarts;
    }
    return b.pop - a.pop;
  });
  return matches.slice(0, Math.min(Math.max(limit, 1), 40)).map((m) => ({
    name: m.name,
    region: m.region || '',
    pop: m.pop,
  }));
}
