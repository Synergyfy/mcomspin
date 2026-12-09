import Link from 'next/link';

export default function AcquirePage() {
  return (
    <main className="min-h-screen bg-surface px-6 py-16 text-on-surface">
      <section className="mx-auto max-w-2xl space-y-8 rounded-3xl border border-outline-variant/50 bg-surface-container-lowest p-8 shadow-sm md:p-12">
        <div className="space-y-3">
          <p className="text-label-sm font-bold uppercase tracking-widest text-primary">MComSpin for businesses</p>
          <h1 className="text-headline-lg-mobile font-display font-bold tracking-tight md:text-headline-lg">
            Set up your business account
          </h1>
          <p className="text-body-md text-on-surface-variant">
            Business accounts are verified through Central Hub Solution. Sign in there to create or manage your account and continue to MComSpin.
          </p>
        </div>

        <div className="rounded-2xl border border-outline-variant/50 bg-surface-container-low p-5">
          <h2 className="font-bold">Subscription checkout is unavailable</h2>
          <p className="mt-2 text-sm text-on-surface-variant">
            MComSpin does not currently have a connected plan catalogue or payment provider. No plan, price, or payment method can be selected on this page.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <Link
            href="/auth"
            className="rounded-xl bg-primary px-6 py-3 text-sm font-bold text-on-primary transition-colors hover:opacity-90"
          >
            Continue with Central Hub Solution
          </Link>
          <Link href="/" className="text-sm font-bold text-on-surface-variant hover:text-primary">
            Back to MComSpin
          </Link>
        </div>
      </section>
    </main>
  );
}
