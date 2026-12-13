// Design-preview records. x/y are screen percentages, never geographic coordinates.
export const severity = {
  High: {
    label: 'High priority',
    color: '#ad573d',
    fill: '#faeae2',
    ink: '#803922'
  },
  Scheduled: {
    label: 'Scheduled',
    color: '#c79843',
    fill: '#f8efda',
    ink: '#705018'
  },
  Routine: {
    label: 'Routine',
    color: '#85728c',
    fill: '#eee8f0',
    ink: '#5c4564'
  }
};
export type Level = keyof typeof severity;
export const categories = {
  Pothole: 'Pothole detection',
  Crack: 'Pavement crack',
  Wear: 'Structural wear'
};
export type Category = keyof typeof categories;
export type Issue = {
  id: string;
  title: string;
  level: Level;
  type: Category;
  road: string;
  area: string;
  score: number;
  x: number;
  y: number;
  days: number;
  status: string;
};
export const issues: Issue[] = [{
  id: 'MQ-0241',
  title: 'Pothole on University Avenue',
  level: 'High',
  type: 'Pothole',
  road: 'University Avenue',
  area: 'Central Campus',
  score: 92,
  x: 49,
  y: 48,
  days: 1,
  status: 'Open'
}, {
  id: 'MQ-0242',
  title: 'Cracked sidewalk near the library',
  level: 'Scheduled',
  type: 'Crack',
  road: 'Library Walk',
  area: 'Central Campus',
  score: 66,
  x: 42,
  y: 26,
  days: 3,
  status: 'In progress'
}, {
  id: 'MQ-0243',
  title: 'Surface wear at the sports complex',
  level: 'Routine',
  type: 'Wear',
  road: 'Sports Complex Road',
  area: 'North Campus',
  score: 36,
  x: 75,
  y: 25,
  days: 8,
  status: 'Open'
}, {
  id: 'MQ-0244',
  title: 'Pavement cracking at the east gate',
  level: 'High',
  type: 'Crack',
  road: 'East Gate Road',
  area: 'East District',
  score: 85,
  x: 80,
  y: 57,
  days: 2,
  status: 'Open'
}, {
  id: 'MQ-0245',
  title: 'Road wear near the research park',
  level: 'Scheduled',
  type: 'Wear',
  road: 'Research Park Drive',
  area: 'East District',
  score: 62,
  x: 66,
  y: 71,
  days: 5,
  status: 'Open'
}, {
  id: 'MQ-0246',
  title: 'Worn surface on West Loop',
  level: 'Routine',
  type: 'Wear',
  road: 'West Loop',
  area: 'West District',
  score: 28,
  x: 22,
  y: 66,
  days: 11,
  status: 'Resolved'
}, {
  id: 'MQ-0247',
  title: 'Pothole near the north entrance',
  level: 'High',
  type: 'Pothole',
  road: 'North Ring Road',
  area: 'North Campus',
  score: 88,
  x: 23,
  y: 23,
  days: 3,
  status: 'Open'
}, {
  id: 'MQ-0248',
  title: 'Sidewalk crack on Garden Walk',
  level: 'Scheduled',
  type: 'Crack',
  road: 'Garden Walk',
  area: 'West District',
  score: 54,
  x: 31,
  y: 52,
  days: 7,
  status: 'In progress'
}, {
  id: 'MQ-0249',
  title: 'Minor cracking on College Road',
  level: 'Routine',
  type: 'Crack',
  road: 'College Road',
  area: 'Central Campus',
  score: 31,
  x: 46,
  y: 78,
  days: 14,
  status: 'Resolved'
}, {
  id: 'MQ-0250',
  title: 'Surface wear near the service gate',
  level: 'Routine',
  type: 'Wear',
  road: 'South Service Road',
  area: 'East District',
  score: 24,
  x: 88,
  y: 77,
  days: 13,
  status: 'Open'
}, {
  id: 'MQ-0251',
  title: 'Pothole at the visitor entrance',
  level: 'Scheduled',
  type: 'Pothole',
  road: 'Visitor Center Road',
  area: 'North Campus',
  score: 59,
  x: 57,
  y: 23,
  days: 6,
  status: 'Open'
}, {
  id: 'MQ-0252',
  title: 'Repaired pothole by the west parking lot',
  level: 'Routine',
  type: 'Pothole',
  road: 'West Parking Road',
  area: 'West District',
  score: 19,
  x: 14,
  y: 43,
  days: 17,
  status: 'Resolved'
}];
export const dateLabel = (d: number) => d === 0 ? 'Preview session' : `${d} sample day${d === 1 ? '' : 's'} ago`;
export const actions: Record<Category, string> = {
  Pothole: 'Patch the damaged asphalt and inspect the surrounding pavement for base failure.',
  Crack: 'Seal the cracks and inspect adjacent pavement for trip hazards.',
  Wear: 'Inspect the affected section and schedule resurfacing where needed.'
};
export const description: Record<Category, string> = {
  Pothole: 'A localized pothole in the travel lane is affecting ride quality and may pose a risk to vehicles and cyclists.',
  Crack: 'Visible cracking has been observed along the pavement. Inspect the affected area for further deterioration.',
  Wear: 'Surface deterioration is visible along this segment. Monitor the affected section and check for underlying wear.'
};

export function filterIssues(items: Issue[], filters: Record<string,string>, query: string, translate: (value:string)=>string) {
  return items.filter(i => Object.entries(filters).every(([key,value]) => !value || (key === 'date' ? i.days <= Number(value.split(' ')[1]) : i[key as keyof Issue] === value)) && `${i.id} ${i.title} ${i.road} ${i.area} ${categories[i.type]} ${translate(i.title)} ${translate(i.road)} ${translate(i.area)} ${translate(categories[i.type])}`.toLowerCase().includes(query.trim().toLowerCase()));
}
