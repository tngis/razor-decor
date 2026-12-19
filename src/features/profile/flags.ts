import "server-only";
import { getFlags } from "@/lib/flags";

/**
 * Flags this area reads that may not be in FlagKey yet (rows are created by migrations).
 * A missing row counts as off, except where a default is given.
 */
export async function getAccountFlags() {
  const flags = (await getFlags()) as Record<string, boolean | undefined>;
  return {
    profileExtended: flags.profile_extended ?? true,
    notifications: flags.notifications === true,
    loyaltyPoints: flags.loyalty_points !== false,
    cncOrders: flags.cnc_orders !== false,
  };
}
