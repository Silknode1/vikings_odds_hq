import Link from "next/link";

export default function NotFound() {
  return (
    <div className="glass p-8">
      <p className="text-xs uppercase tracking-[0.18em] text-gold">404</p>
      <h1 className="display mt-2 text-4xl">That page is not on the board.</h1>
      <Link href="/" className="mt-4 inline-block text-gold">Back to the desk</Link>
    </div>
  );
}
