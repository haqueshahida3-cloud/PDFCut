import { Reveal } from "@/components/reveal";
import { stats } from "@/lib/site";

export function Stats() {
  return (
    <section className="border-y border-line bg-paper py-14">
      <div className="wrap">
        <dl className="grid grid-cols-2 gap-x-6 gap-y-10 lg:grid-cols-4">
          {stats.map((stat, index) => (
            <Reveal key={stat.label} delay={index * 60} className="text-center lg:text-start">
              <dd className="font-display text-[2.6rem] font-extrabold leading-none tracking-tight text-ink-950">
                {stat.value}
              </dd>
              <dt className="mt-2 text-[0.92rem] font-semibold text-ink-800">{stat.label}</dt>
              <p className="mt-1 text-[0.8rem] text-ink-400">{stat.detail}</p>
            </Reveal>
          ))}
        </dl>
      </div>
    </section>
  );
}
