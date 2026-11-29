import { Seo } from '../../components/Seo';
import { ButtonLink } from '../../components/ui/Button';

export default function NotFound() {
  return (
    <section className="bg-hero flex min-h-[80vh] items-center pt-20 text-white">
      <Seo title="Page not found" noindex />
      <div className="container-fw text-center">
        <p className="font-display text-7xl font-semibold text-brand">404</p>
        <h1 className="mt-4 text-3xl font-semibold">This page has lost its signal</h1>
        <p className="mt-3 text-slate-300">The page you are looking for does not exist or has moved.</p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <ButtonLink to="/home">Go home</ButtonLink>
          <ButtonLink to="/check-availability" variant="outline-light">Check Availability</ButtonLink>
        </div>
      </div>
    </section>
  );
}
