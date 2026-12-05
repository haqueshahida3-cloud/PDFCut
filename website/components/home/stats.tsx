import { Reveal } from "@/components/reveal";
import { stats } from "@/lib/site";

export function Stats() {
  return (
    <section className="border-y border-line bg-paper py-14">
      <div className="wrap">
        <dl className="grid grid-cols-2 gap-x-6 gap-y-10 lg:grid-cols-4">
          {stats.map((stat, index) => (
            <Reveal key={stat.label} delay={index * 60} className="text-center lg:text-start">
              <dt className="text-[0.92rem] font-semibold text-ink-800">{stat.label}</dt>
              <dd className="font-display mt-2 text-[2.6rem] font-extrabold leading-none tracking-tight text-ink-950">
                {stat.value}
                <span className="mt-1 block font-sans text-[0.8rem] font-normal tracking-normal text-ink-400">{stat.detail}</span>
              </dd>
            </Reveal>
          ))}
        </dl>
      </div>
    </section>
  );
}
