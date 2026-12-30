import { Bean, Jar } from "./Bean";

export default function BeanJarArt() {
  return (
    <div className="flex h-full w-full items-end justify-center gap-8 pb-5">
      <div className="animate-bob">
        <Jar team={0} fill={0.65} size={78} />
      </div>
      <div className="flex flex-col items-center gap-1 pb-6">
        {[0, 1, 0, 1].map((t, i) => (
          <Bean key={i} team={t} size={22} />
        ))}
      </div>
      <div className="animate-bob" style={{ animationDelay: "-2s" }}>
        <Jar team={1} fill={0.4} size={78} />
      </div>
    </div>
  );
}
