import Link from "next/link";

export default function Brand() {
  return (
    <Link href="/" className="brand">
      <span className="mark" aria-hidden="true">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
          <circle cx="12" cy="12" r="9" />
          <path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" />
        </svg>
      </span>
      <div>
        Geoporte <small>INTERNATIONAL CONNECT</small>
      </div>
    </Link>
  );
}
