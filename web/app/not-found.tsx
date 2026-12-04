import Link from "next/link";

export default function NotFound() {
  return (
    <div className="card blank">
      <span>There is no page here.</span>
      <Link href="/">Back to the overview</Link>
    </div>
  );
}
