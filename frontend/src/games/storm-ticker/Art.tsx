import { COLOUR, Spark } from "./Spark";

export default function StormTickerArt() {
  const series = [
    [5, 6, 4, 8, 9],
    [6, 3, 4, 2, 5],
    [4, 5, 7, 6, 3],
  ];
  return (
    <div className="flex h-full w-full flex-col justify-center gap-1 px-6">
      {series.map((s, i) => (
        <Spark key={i} values={s} colour={COLOUR[i]} days={4} />
      ))}
    </div>
  );
}
