import type { SocialNetwork } from "./socialNetworks";

export default function SocialIcon({ network, size = 18 }: { network: SocialNetwork; size?: number }) {
  return (
    <svg width={size} height={size} viewBox={network.viewBox ?? "0 0 24 24"} fill="currentColor" aria-hidden="true" className="shrink-0">
      <path d={network.path} />
    </svg>
  );
}
