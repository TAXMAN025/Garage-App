import { type Equipment, rupees, type Service, type Skill } from '@garage/shared-types';

export const services: Service[] = [
  {
    id: 'svc-tyre',
    code: 'tyre_puncture',
    name: 'Tyre puncture',
    description: 'Puncture repair or spare wheel change on the spot.',
    fromPrice: rupees(199),
    needsDropLocation: false,
    issueQuestions: [
      { id: 'q-tyre-which', label: 'Which tyre?', options: ['Front', 'Rear', 'Not sure'] },
      { id: 'q-tyre-spare', label: 'Do you have a spare?', options: ['Yes', 'No'] },
    ],
  },
  {
    id: 'svc-battery',
    code: 'battery_jumpstart',
    name: 'Battery jumpstart',
    description: 'Jumpstart a dead battery, or replace it if needed.',
    fromPrice: rupees(249),
    needsDropLocation: false,
    issueQuestions: [
      {
        id: 'q-battery-sound',
        label: 'What happens when you start?',
        options: ['Clicking sound', 'Nothing at all', 'Starts then dies'],
      },
    ],
  },
  {
    id: 'svc-towing',
    code: 'towing',
    name: 'Towing',
    description: 'Flatbed or tow truck to a garage of your choice.',
    fromPrice: rupees(799),
    needsDropLocation: true,
    issueQuestions: [
      { id: 'q-tow-wheels', label: 'Can the wheels turn?', options: ['Yes', 'No', 'Not sure'] },
    ],
  },
  {
    id: 'svc-fuel',
    code: 'fuel_delivery',
    name: 'Fuel delivery',
    description: 'Up to 5 litres of petrol or diesel delivered to you.',
    fromPrice: rupees(149),
    needsDropLocation: false,
    issueQuestions: [{ id: 'q-fuel-type', label: 'Fuel type', options: ['Petrol', 'Diesel'] }],
  },
  {
    id: 'svc-breakdown',
    code: 'general_breakdown',
    name: 'General breakdown',
    description: "Engine won't start, overheating, strange noises and more.",
    fromPrice: rupees(299),
    needsDropLocation: false,
    issueQuestions: [
      {
        id: 'q-bd-symptom',
        label: 'Main symptom',
        options: ['Won’t start', 'Overheating', 'Smoke', 'Noise', 'Other'],
      },
    ],
  },
];

export const skills: Skill[] = [
  { id: 'sk-tyre', code: 'tyre_repair', name: 'Tyre repair' },
  { id: 'sk-battery', code: 'battery', name: 'Battery' },
  { id: 'sk-engine', code: 'engine_diag', name: 'Engine diagnosis' },
  { id: 'sk-towing', code: 'towing', name: 'Towing' },
  { id: 'sk-fuel', code: 'fuel_delivery', name: 'Fuel delivery' },
];

export const equipment: Equipment[] = [
  { id: 'eq-tow', code: 'tow_truck', name: 'Tow truck' },
  { id: 'eq-flatbed', code: 'flatbed', name: 'Flatbed' },
  { id: 'eq-jump', code: 'jumpstarter', name: 'Jumpstarter' },
  { id: 'eq-air', code: 'air_compressor', name: 'Air compressor' },
  { id: 'eq-fuel', code: 'fuel_can', name: 'Fuel can' },
];
