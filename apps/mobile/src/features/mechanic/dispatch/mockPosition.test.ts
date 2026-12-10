import { MOCK_MECHANIC_POINT, MOCK_TRIP_MS, mockPosition } from './DispatchController';

describe('mockPosition (dev stand-in GPS)', () => {
  const trip = {
    jobId: 'j1',
    from: { lat: 21.2, lng: 72.79 },
    to: { lat: 21.19, lng: 72.8 },
    startedAt: 1_000,
  };

  it('parks at the stand-in point with no trip', () => {
    expect(mockPosition(null)).toEqual(MOCK_MECHANIC_POINT);
  });

  it('drives from start to the customer and stays there', () => {
    expect(mockPosition(trip, 1_000)).toEqual(trip.from);
    const half = mockPosition(trip, 1_000 + MOCK_TRIP_MS / 2);
    expect(half.lat).toBeCloseTo(21.195, 6);
    expect(half.lng).toBeCloseTo(72.795, 6);
    expect(mockPosition(trip, 1_000 + MOCK_TRIP_MS * 3)).toEqual(trip.to);
  });
});
