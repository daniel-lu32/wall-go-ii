import { IdCard } from "./IdCard";

export default function ChangingHandsArt() {
  return (
    <div className="flex h-full w-full items-center justify-center">
      <div className="-rotate-12 translate-x-6">
        <IdCard kind="commoner" size="sm" />
      </div>
      <div className="z-10 scale-125">
        <IdCard kind="convict" size="sm" />
      </div>
      <div className="rotate-12 -translate-x-6">
        <IdCard kind="noble" size="sm" />
      </div>
    </div>
  );
}
