import { type SavedAddress, type UserSummary, type Vehicle } from '@garage/shared-types';

export const customerUser: UserSummary = {
  id: 'mock-customer-1',
  role: 'customer',
  name: 'Riya Patel',
  phone: '+919876543210',
  email: 'riya@example.com',
  avatarUrl: null,
  phoneVerified: true,
  emailVerified: true,
};

export const vehicles: Vehicle[] = [
  {
    id: 'veh-activa',
    type: '2W',
    brand: 'Honda',
    model: 'Activa 6G',
    fuel: 'petrol',
    year: 2022,
    plateNumber: 'GJ05AB1234',
    isDefault: true,
  },
  {
    id: 'veh-swift',
    type: '4W',
    brand: 'Maruti Suzuki',
    model: 'Swift',
    fuel: 'petrol',
    year: 2020,
    plateNumber: 'GJ05CD5678',
    isDefault: false,
  },
  {
    id: 'veh-tata',
    type: 'commercial',
    brand: 'Tata',
    model: 'Ace Gold',
    fuel: 'diesel',
    year: 2019,
    plateNumber: 'GJ05TT9012',
    isDefault: false,
  },
];

/** Surat locations. */
export const addresses: SavedAddress[] = [
  {
    id: 'addr-home',
    label: 'Home',
    addressLine: '12, Shanti Nagar, Adajan, Surat 395009',
    location: { lat: 21.1959, lng: 72.7933 },
  },
  {
    id: 'addr-work',
    label: 'Work',
    addressLine: 'Diamond Bourse, Khajod, Surat 394210',
    location: { lat: 21.1185, lng: 72.7566 },
  },
  {
    id: 'addr-parents',
    label: "Parents' place",
    addressLine: 'Ghod Dod Road, Athwa, Surat 395007',
    location: { lat: 21.1777, lng: 72.8061 },
  },
];
