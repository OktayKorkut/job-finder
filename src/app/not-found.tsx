import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto flex max-w-md flex-col items-start gap-4 px-5 py-20">
      <h1 className="text-2xl font-semibold">Bu sayfa yok</h1>
      <Link href="/" className="font-medium text-accent underline underline-offset-4">
        Kaldığın yere dön
      </Link>
    </main>
  );
}
