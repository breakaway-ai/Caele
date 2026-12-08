import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto grid min-h-dvh max-w-lg place-content-center gap-3 px-4 text-center">
      <p className="stamp mx-auto">Ups</p>
      <h1 className="display text-4xl">Esa página no está</h1>
      <Link className="btn btn-primary" href="/">
        Volver al inicio
      </Link>
    </div>
  );
}
