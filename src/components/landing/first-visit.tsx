const STEPS = [
  { number: 1, text: "แจ้งชื่อหรือเบอร์โทรที่เคาน์เตอร์" },
  { number: 2, text: "พบสัตวแพทย์ในห้องตรวจ" },
  { number: 3, text: "ชำระครั้งเดียวรวมทุกรายการ เงินสด บัตร หรือพร้อมเพย์" },
] as const;

export function FirstVisitSection() {
  return (
    <section
      aria-labelledby="first-visit-heading"
      className="mx-auto max-w-6xl border-t border-stone-900/12 px-5 py-12 sm:px-8 sm:py-16"
    >
      <h2
        id="first-visit-heading"
        className="font-[family-name:var(--font-display)] text-2xl font-bold tracking-tight text-teal-deep sm:text-3xl"
      >
        มาครั้งแรก
      </h2>

      <ol className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-3 md:gap-0">
        {STEPS.map((step, index) => (
          <li key={step.number} className="relative flex items-start gap-4 md:flex-col md:pr-8">
            <div className="flex items-center md:w-full">
              <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-md border border-teal-deep bg-white font-[family-name:var(--font-display)] text-xl font-bold text-teal-deep tabular-nums">
                {step.number}
              </span>
              {index < STEPS.length - 1 ? (
                <span
                  aria-hidden
                  className="hidden h-px flex-1 bg-stone-900/15 md:ml-4 md:block"
                />
              ) : null}
            </div>
            <p className="pt-1.5 text-base leading-relaxed font-medium text-ink md:pt-4">
              {step.text}
            </p>
          </li>
        ))}
      </ol>
    </section>
  );
}
