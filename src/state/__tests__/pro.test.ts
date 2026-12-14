/** Pro state: the launch check against purchases made while it is in flight. The store is mocked here. */
import { usePro } from '../pro';

const mockIsPro = jest.fn();
jest.mock('../../entitlements/purchases', () => ({
  purchases: {
    configure: async () => {},
    isPro: () => mockIsPro(),
    getOffers: async () => [],
    purchase: async () => false,
    restore: async () => false,
  },
}));

describe('Pro state', () => {
  beforeEach(() => {
    usePro.setState({ isPro: false });
    mockIsPro.mockReset();
  });

  it('a purchase made while the launch check is in flight is not overwritten by that check', async () => {
    let resolveCheck: (v: boolean) => void = () => {};
    mockIsPro.mockImplementationOnce(() => new Promise<boolean>((r) => { resolveCheck = r; }));
    const refreshing = usePro.getState().refresh();
    usePro.getState().setPro(true);
    resolveCheck(false); // the pre-purchase answer arrives late
    await refreshing;
    expect(usePro.getState().isPro).toBe(true);
  });

  it('a normal check sets the answer', async () => {
    mockIsPro.mockResolvedValueOnce(true);
    await usePro.getState().refresh();
    expect(usePro.getState().isPro).toBe(true);
  });

  it('a failed check keeps the last known state', async () => {
    usePro.setState({ isPro: true });
    mockIsPro.mockRejectedValueOnce(new Error('offline'));
    await usePro.getState().refresh();
    expect(usePro.getState().isPro).toBe(true);
  });
});
