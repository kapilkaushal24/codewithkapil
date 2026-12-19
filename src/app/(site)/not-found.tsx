import Link from "next/link";

export default function NotFound() {
  return (
    <section className="container narrow page-head center">
      <div className="big-emoji">404</div>
      <h1>This page took a wrong turn</h1>
      <p className="lead">It may have moved, or never existed. Try the search (Ctrl K) or head back home.</p>
      <div className="row-gap center"><Link className="btn btn-primary" href="/">Home</Link><Link className="btn btn-ghost" href="/blog">Blog</Link></div>
    </section>
  );
}
