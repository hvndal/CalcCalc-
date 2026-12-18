/**
 * What the paywall says about an offer, from the loaded offer only (nothing hard-coded: the price and period come from
 * the store string, the trial from the store's eligibility). Pure, so it can be tested.
 */
import type { PlanOffer } from '../entitlements/types';

export type TrialCopy =
  | { key: 'paywall.trial'; trial: null }
  | { key: 'paywall.trialFor'; trial: string };

/**
 * The trial line for a button: only a renewing plan the store says this person is eligible an introductory offer for.
 * A one-time purchase never has one. When the store gave a description ("7 days free") it is used word for word;
 * otherwise the line says "trial" without inventing a length. Null means no trial wording at all.
 */
export function trialCopy(offer: PlanOffer | undefined): TrialCopy | null {
  if (!offer || offer.id === 'lifetime' || !offer.trialEligible) return null;
  const d = offer.trialDescription?.trim();
  return d ? { key: 'paywall.trialFor', trial: d } : { key: 'paywall.trial', trial: null };
}

/** The "renews" line of the receipt: a subscription renews until cancelled, a one-time purchase does not. */
export function renews(id: PlanOffer['id']): boolean {
  return id !== 'lifetime';
}
