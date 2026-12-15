import { isRouteErrorResponse, useRouteError } from 'react-router';
import { ButtonLink } from '@/components/actions';
import { Candle } from '@/components/illustrations';
import { PageHeader } from '@/components/themed';

export function NotFound() {
  return (
    <>
      <Candle className="mb-4" />
      <PageHeader latin="Liber deest" title="Page Not Found" />
      <p className="prose-body mb-6">
        This shelf is empty. The page may have moved, or the link may be mistyped.
      </p>
      <ButtonLink to="/">Back to the Library</ButtonLink>
    </>
  );
}

/** Shown when a page crashes; a reload usually fixes it, so that is the first suggestion. */
export function RouteError() {
  const error = useRouteError();
  if (isRouteErrorResponse(error) && error.status === 404) return <NotFound />;
  return (
    <main id="main" className="mx-auto max-w-xl px-4 py-16">
      <PageHeader title="Something Went Wrong" />
      <p className="prose-body mb-6">
        This page hit an error. Reloading usually fixes it. If it keeps happening, go back to the
        start.
      </p>
      <div className="flex gap-3">
        <button type="button" className="underline" onClick={() => window.location.reload()}>
          Reload the page
        </button>
        <a href="/">Back to the start</a>
      </div>
    </main>
  );
}
